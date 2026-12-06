import express from "express";
import { resolve } from "node:path";
import { createApp } from "./app";

const app = createApp();
const publicDir = resolve(process.cwd(), "public");

app.use(express.static(publicDir, { index: false, maxAge: "1h" }));
app.get("*", (req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
  res.sendFile(resolve(publicDir, "index.html"));
});

export default app;

