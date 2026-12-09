import "dotenv/config";
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { z } from "zod";
import { appRouter } from "./routers";
import { createContext } from "./context";
import { createAirWatchWorkbook } from "./export-excel";

const finiteNumber = z.number().finite();
const stationSchema = z.object({
  id: z.number().int(),
  name: z.string().max(100),
  city: z.string().max(100),
  latitude: finiteNumber.min(-90).max(90),
  longitude: finiteNumber.min(-180).max(180),
  active: z.boolean(),
});
const hourlyReadingSchema = z.object({
  time: z.string().max(40),
  aqi: finiteNumber,
  pm25: finiteNumber,
  pm10: finiteNumber.optional(),
  no2: finiteNumber.optional(),
  o3: finiteNumber.optional(),
  so2: finiteNumber.optional(),
  co: finiteNumber.optional(),
  uvIndex: finiteNumber.optional(),
});
const pollutantsSchema = z.object({
  pm10: finiteNumber.optional(),
  no2: finiteNumber.optional(),
  o3: finiteNumber.optional(),
  so2: finiteNumber.optional(),
  co: finiteNumber.optional(),
  uvIndex: finiteNumber.optional(),
}).transform(value => ({
  pm10: value.pm10,
  no2: value.no2,
  o3: value.o3,
  so2: value.so2,
  co: value.co,
  uvIndex: value.uvIndex,
}));
const stationAirSchema = z.object({
  stationId: z.number().int(),
  aqi: finiteNumber,
  pm25: finiteNumber,
  updatedAt: z.string().max(40),
  hourly: z.array(hourlyReadingSchema).max(200),
  pollutants: pollutantsSchema,
  source: z.enum(["live", "stale", "sample"]),
});
const excelExportSchema = z.object({
  stations: z.array(stationSchema).max(100),
  readings: z.record(z.string(), stationAirSchema),
  selectedStation: stationSchema,
  selectedReading: stationAirSchema,
  hourly: z.array(hourlyReadingSchema).max(200),
});

export function createApp() {
  const app = express();
  app.set("trust proxy", process.env.VERCEL === "1" || process.env.TRUST_PROXY === "true");
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ limit: "1mb", extended: false }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.post("/api/export/excel", async (req, res) => {
    const parsed = excelExportSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ message: "Dữ liệu xuất Excel không hợp lệ." });
      return;
    }

    try {
      const workbook = await createAirWatchWorkbook(parsed.data);
      res.type("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", 'attachment; filename="airwatch.xlsx"');
      res.send(workbook);
    } catch (error) {
      console.error("Excel export failed", error);
      res.status(500).json({ message: "Không thể tạo tệp Excel." });
    }
  });
  app.use("/api/trpc", createExpressMiddleware({ router: appRouter, createContext }));
  return app;
}

