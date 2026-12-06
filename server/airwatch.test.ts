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
import { createAirWatchWorkbook } from "../client/src/lib/export-excel";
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

describe("local accounts, station management, and Excel export", () => {
  it("registers and authenticates local accounts and signs a browser session", async () => {
    const suffix = `${Date.now()}@airwatch.test`;
    const first = await registerAccount({ name: "AirWatch Admin", email: `admin-${suffix}`, password: "StrongPass123" });
    const second = await registerAccount({ name: "AirWatch User", email: `user-${suffix}`, password: "StrongPass456" });

    expect(first.firstUser).toBe(true);
    expect(first.user.role).toBe("admin");
    expect(second.firs