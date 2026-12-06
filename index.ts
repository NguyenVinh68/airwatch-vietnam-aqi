import express from "express";
import { resolve } from "node:path";
import serverApp from "./dist/index.js";

// The server bundle keeps Node ESM from resolving extensionless TypeScript imports at runtime.
const app = express();
app.use(serverApp);
const indexFile = resolve(process.cwd(), "public", "index.html");

app.get("*", (req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
  res.sendFile(indexFile);
});

export default app;
