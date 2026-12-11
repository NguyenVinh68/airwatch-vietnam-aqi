import "dotenv/config";
import { pingDatabase } from "./database";
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { z } from "zod";
import { appRouter } from "./routers";
import { createContext } from "./context";
import { createAirWatchWorkbook } from "./export-excel";
import { createRateLimiter } from "./rate-limit";

// Workbook generation is CPU-heavy and public, so cap it per client IP.
export const excelExportLimiter = createRateLimiter({ limit: 20, windowMs: 10 * 60 * 1000 });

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
  app.get("/api/health", async (_req, res) => {
    try {
      await pingDatabase();
      res.json({ status: "ok", database: "ok" });
    } catch (error) {
      console.error("[health] database unreachable", error);
      res.status(503).json({ status: "degraded", database: "unreachable" });
    }
  });
  app.post("/api/export/excel", async (req, res) => {
    if (!excelExportLimiter.allow(req.ip ?? "unknown")) {
      res.setHeader("Retry-After", "600");
      res.status(429).json({ message: "Bạn đã xuất Excel nhiều lần liên tiếp. Hãy thử lại sau ít phút." });
      return;
    }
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
  // Malformed or oversized JSON bodies: answer in JSON rather than Express's HTML error page.
  app.use((error: { type?: string; status?: number }, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!req.path.startsWith("/api/") || (error.type !== "entity.parse.failed" && error.type !== "entity.too.large")) {
      next(error);
      return;
    }
    res.status(error.status ?? 400).json({
      message: error.type === "entity.too.large" ? "Dữ liệu gửi lên quá lớn." : "Dữ liệu gửi lên không đúng định dạng JSON.",
    });
  });
  return app;
}

