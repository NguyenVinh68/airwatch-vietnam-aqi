import express from "express";
import { resolve } from "node:path";
import { createApp } from "./server/app";

// Keep the Express instance in this entry file so Vercel can detect it reliably.
const app = express();
app.use(createApp());
const indexFile = resolve(process.cwd(), "public", "index.html");

app.get("*", (req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
  res.sendFile(indexFile);
});

export default app;
