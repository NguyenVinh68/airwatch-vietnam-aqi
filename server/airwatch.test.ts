import type { Request, Response } from "express";
import ExcelJS from "exceljs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  aqiLabel,
  averageHourlyPollutant,
  buildSampleAir,
  calculateDistanceKm,
  clearAirCache,
  fetchStationsAir,
  findNearestStation,
  normalizeSearchText,
  sampleStations,
  summarizeHourly,
} from "../client/src/lib/air-quality";
import { createAirWatchWorkbook } from "./export-excel";
import { clearSession, getSessionUser, issueSession, loginAccount, registerAccount } from "./auth";
import { createStation, deleteStation, listStations, setStationActive, updateStation } from "./database";
import { appRouter } from "./routers";

afterEach(() => {
  clearAirCache();
  vi.unstubAllGlobals();
});

describe("Vietnam area catalogue and air-quality summaries", () => {
  it("contains 34 distinct Vietnamese provinces and cities as model reference locations", () => {
    expect(sampleStations).toHaveLength(34);
    expect(new Set(sampleStations.map(station => station.id)).size).toBe(34);
    expect(new Set(sampleStations.map(station => `${station.name}|${station.city}`)).size).toBe(34);
    expect(sampleStations.every(station => station.name === station.city)).toBe(true);
    for (const station of sampleStations) {
      expect(station.latitude).toBeGreaterThan(8);
      expect(station.latitude).toBeLessThan(24);
      expect(station.longitude).toBeGreaterThan(102);
      expect(station.longitude).toBeLessThan(111);
    }
  });

  it("normalizes Vietnamese search and reports nearest area and hourly averages", () => {
    expect(normalizeSearchText("  Đà Nẵng ")).toBe("da nang");
    expect(findNearestStation(21.0285, 105.8542, sampleStations)?.station.id).toBe(1);
    expect(calculateDistanceKm(21, 105, 21, 105)).toBe(0);
    expect(aqiLabel(50).shortLabel).toBe("Tốt");

    const reading = buildSampleAir(sampleStations[0], Date.parse("2026-12-06T00:00:00Z"));
    expect(reading.hourly).toHaveLength(48);
    expect(summarizeHourly(reading.hourly).maxAqi).toBeGreaterThanOrEqual(
      summarizeHourly(reading.hourly).minAqi
    );
    expect(averageHourlyPollutant(reading.hourly, "pm25", reading.updatedAt, 24)).not.toBeNull();
  });

  it("fetches live hourly values for all 34 areas in one batched request", async () => {
    const time = "2026-12-06T10:00";
    const payload = () => ({
      current: { time, us_aqi: 42, pm2_5: 7.5, pm10: 11, nitrogen_dioxide: 8, ozone: 45 },
      hourly: {
        time: ["2026-12-06T09:00", time],
        us_aqi: [46, 42],
        pm2_5: [8.1, 7.5],
        pm10: [12, 11],
        nitrogen_dioxide: [9, 8],
        ozone: [43, 45],
      },
    });
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(sampleStations.map(() => payload())), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const readings = await fetchStationsAir(sampleStations, undefined, { forceRefresh: true });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestUrl = new URL(String(fetchMock.mock.calls[0][0]));
    expect(requestUrl.searchParams.get("latitude")?.split(",")).toHaveLength(34);
    expect(readings).toHaveLength(34);
    expect(readings.every(item => item.source === "live" && item.hourly.length === 2)).toBe(true);
    expect(readings[0].aqi).toBe(42);
  });
});

describe.skipIf(!process.env.DATABASE_URL)("local accounts and station management (database)", () => {
  it("registers and authenticates local accounts and signs a browser session", async () => {
    const suffix = `${Date.now()}@airwatch.test`;
    const first = await registerAccount({ name: "AirWatch Admin", email: `admin-${suffix}`, password: "StrongPass123" });
    const second = await registerAccount({ name: "AirWatch User", email: `user-${suffix}`, password: "StrongPass456" });

    expect(first.firstUser).toBe(true);
    expect(first.user.role).toBe("admin");
    expect(second.firstUser).toBe(false);
    expect(second.user.role).toBe("user");
    expect(await loginAccount(first.user.email, "StrongPass123")).toMatchObject({ id: first.user.id });
    expect(await loginAccount(first.user.email, "incorrect password")).toBeNull();

    let cookie = "";
    const req = { secure: false, headers: {} } as unknown as Request;
    const res = {
      cookie: (_name: string, value: string) => { cookie = value; },
      clearCookie: () => { cookie = ""; },
    } as unknown as Response;
    await issueSession(req, res, first.user.id);
    expect(await getSessionUser({ headers: { cookie: `airwatch_session=${cookie}` } } as Request)).toMatchObject({
      id: first.user.id,
      role: "admin",
    });
    await clearSession(req, res);
    expect(cookie).toBe("");

    const caller = appRouter.createCaller({ req, res, user: second.user });
    await expect(caller.airwatch.admin.stations()).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(await listStations()).toHaveLength(34);
  });

  it("creates, edits, hides, and deletes a managed area", async () => {
    const created = await createStation({
      name: "Điểm kiểm tra AirWatch",
      city: "Đà Nẵng",
      latitude: 16.1,
      longitude: 108.2,
      active: true,
    });
    expect(created.id).toBeGreaterThan(0);
    await expect(createStation({
      name: "Điểm kiểm tra AirWatch",
      city: "Đà Nẵng",
      latitude: 16.1,
      longitude: 108.2,
      active: true,
    })).rejects.toThrow("DUPLICATE_STATION");

    expect(await updateStation(created.id, { ...created, name: "Khu vực đã cập nhật" })).toBe(true);
    // Saving identical values must still count as success (MySQL reports 0 affected rows).
    expect(await updateStation(created.id, { ...created, name: "Khu vực đã cập nhật" })).toBe(true);
    expect(await setStationActive(created.id, false)).toBe(true);
    expect((await listStations()).some(station => station.id === created.id)).toBe(false);
    expect(await deleteStation(created.id)).toBe(true);
    expect(await updateStation(created.id, { ...created })).toBe(false);
  });
});

describe("Excel export", () => {
  it("creates a styled workbook with area overview and hourly sheets", async () => {
    const selected = sampleStations[0];
    const selectedReading = buildSampleAir(selected, Date.parse("2026-12-06T00:00:00Z"));
    const bytes = await createAirWatchWorkbook({
      stations: sampleStations,
      readings: { [selected.id]: selectedReading },
      selectedStation: selected,
      selectedReading,
      hourly: selectedReading.hourly,
    });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(bytes);

    expect(workbook.worksheets.map(sheet => sheet.name)).toEqual(["Tổng quan", "Theo giờ"]);
    expect(workbook.getWorksheet("Tổng quan")?.rowCount).toBeGreaterThanOrEqual(36);
    expect(workbook.getWorksheet("Theo giờ")?.getRow(5).getCell(1).value).toBe("Thời điểm (giờ VN)");
  });
});
