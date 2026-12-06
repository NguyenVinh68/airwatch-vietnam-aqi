import "dotenv/config";
import express from "express";
import { createServer as createHttpServer } from "node:http";
import { resolve } from "node:path";
import { createServer as createViteServer } from "vite";
import { createApp } from "./app";

const app = createApp();
const server = createHttpServer(app);

export default app;

async function startServer() {
  if (process.env.NODE_ENV === "development") {
    const vite = await createViteServer({
      configFile: resolve(process.cwd(), "vite.config.ts"),
      server: { middlewareMode: true, hmr: { server } },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const publicDir = resolve(process.cwd(), process.env.VERCEL === "1" ? "public" : "dist/public");
    app.use(express.static(publicDir, { index: false, maxAge: "1h" }));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
      res.sendFile(resolve(publicDir, "index.html"));
    });
  }

  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || "127.0.0.1";
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a whole number from 1 to 65535.");
  }
  server.on("error", error => {
    console.error("AirWatch server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, host, () => console.log(`AirWatch is running at http://${host}:${port}`));
}

if (process.env.VERCEL !== "1") {
  startServer().catch(error => {
    console.error("AirWatch could not start:", error);
    process.exit(1);
  });
}
