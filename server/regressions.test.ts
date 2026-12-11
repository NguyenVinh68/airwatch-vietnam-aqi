import type { AddressInfo } from "node:net";
import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { buildSampleAir, findBestOutdoorWindow, sampleStations } from "../client/src/lib/air-quality";
import { createRateLimiter } from "./rate-limit";

const sampleRow = buildSampleAir(sampleStations[0]).hourly[0];
import { createApp } from "./app";
import { createAirWatchWorkbook } from "./export-excel";

describe("regressions fixed in the 2026-12 review", () => {
  it("writes hourly timestamps in Vietnam local time (UTC+7) to match the column header", async () => {
    const station = sampleStations[0];
    const reading = buildSampleAir(station, Date.parse("2026-12-06T00:00:00Z"));
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(
      await createAirWatchWorkbook({
        stations: [station],
        readings: { [station.id]: reading },
        selectedStation: station,
        selectedReading: reading,
        hourly: reading.hourly,
      })
    );
    const cell = workbook.getWorksheet("Theo giờ")!.getRow(6).getCell(1).value as Date;
    // First sample hour is 2026-12-05T00:00Z, i.e. 07:00 in Hà Nội.
    expect(reading.hourly[0].time).toBe("2026-12-05T00:00:00.000Z");
    expect(cell.getUTCHours()).toBe(7);
  });

  it("returns readable Vietnamese validation messages instead of raw Zod JSON", async () => {
    const server = createApp().listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    try {
      const { port } = server.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${port}/api/trpc/auth.register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ json: { name: "   ", email: "a@b", password: "12345678" } }),
      });
      const body = (await response.json()) as { error: { json: { message: string } } };
      expect(response.status).toBe(400);
      expect(body.error.json.message).toBe("Tên cần ít nhất 2 ký tự. Email chưa đúng định dạng.");
      expect(body.error.json.message).not.toContain("[");
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  });
});

describe("hardening added after the 2026-12 review", () => {
  it.skipIf(!process.env.DATABASE_URL)("revokes the server-side session on logout, so a copied cookie stops working", async () => {
    const server = createApp().listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    try {
      const { port } = server.address() as AddressInfo;
      const call = (path: string, body: unknown, cookie = "") =>
        fetch(`http://127.0.0.1:${port}/api/trpc/${path}`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(cookie ? { cookie } : {}) },
          body: JSON.stringify({ json: body }),
        });
      const email = `revoke-${Date.now()}@airwatch.test`;
      const registered = await call("auth.register", { name: "Revoke Test", email, password: "TestPass123" });
      const cookie = (registered.headers.get("set-cookie") ?? "").split(";")[0];
      expect(cookie).toMatch(/^airwatch_session=/);

      const me = async () =>
        ((await (await fetch(`http://127.0.0.1:${port}/api/trpc/auth.me`, { headers: { cookie } })).json()) as {
          result: { data: { json: unknown } };
        }).result.data.json;
      await expect(me()).resolves.toMatchObject({ email });
      await call("auth.logout", null, cookie);
      // Same cookie, still signed and unexpired, but the server record is gone.
      expect(await me()).toBeNull();
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  });

  it("rate-limits per key within the window and recovers after it", () => {
    const limiter = createRateLimiter({ limit: 2, windowMs: 1000 });
    expect(limiter.allow("a", 0)).toBe(true);
    expect(limiter.allow("a", 10)).toBe(true);
    expect(limiter.allow("a", 20)).toBe(false);
    expect(limiter.allow("b", 20)).toBe(true);
    expect(limiter.allow("a", 1001)).toBe(true);
  });

  it("finds the cleanest window and prefers the earliest one on ties", () => {
    const rows = [80, 60, 40, 40, 60, 40, 40, 90].map((aqi, i) => ({ ...sampleRow, time: `t${i}`, aqi }));
    expect(findBestOutdoorWindow(rows, 2)).toEqual({ startIndex: 2, endIndex: 3, avgAqi: 40 });
    // [60,40,40] at 1 and [60,40,40] at 4 both sum to 140: the earlier one wins.
    expect(findBestOutdoorWindow(rows, 3)).toEqual({ startIndex: 1, endIndex: 3, avgAqi: 47 });
    expect(findBestOutdoorWindow(rows.slice(0, 2), 3)).toBeNull();
    expect(findBestOutdoorWindow(rows, 0)).toBeNull();
  });
});

describe("serving the built client", () => {
  it("never lets a stale index.html survive a deploy, and 404s missing assets", async () => {
    const { mkdtempSync, mkdirSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const express = (await import("express")).default;
    const { serveClient } = await import("./static");

    const dir = mkdtempSync(join(tmpdir(), "airwatch-static-"));
    mkdirSync(join(dir, "assets"));
    writeFileSync(join(dir, "index.html"), '<script type="module" src="/assets/index-new.js"></script>');
    writeFileSync(join(dir, "assets", "index-new.js"), "export {};");

    const app = express();
    serveClient(app, dir);
    const server = app.listen(0);
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const shell = await fetch(`${base}/admin`);
      expect(shell.status).toBe(200);
      expect(shell.headers.get("etag")).toBeNull();
      expect(shell.headers.get("last-modified")).toBeNull();
      expect(shell.headers.get("cache-control")).toBe("no-cache");

      const asset = await fetch(`${base}/assets/index-new.js`);
      expect(asset.headers.get("content-type")).toMatch(/javascript/);
      expect(asset.headers.get("cache-control")).toContain("immutable");

      // An old bundle name requested by a cached page must not come back as HTML.
      const stale = await fetch(`${base}/assets/index-old.js`);
      expect(stale.status).toBe(404);
      expect(stale.headers.get("content-type") ?? "").not.toMatch(/html/);
      expect((await fetch(`${base}/favicon.ico`)).status).toBe(404);
    } finally {
      server.close();
    }
  });
});
