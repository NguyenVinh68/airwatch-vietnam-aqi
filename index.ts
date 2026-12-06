import { resolve } from "node:path";
import { createApp } from "./server/app";

const app = createApp();
const indexFile = resolve(process.cwd(), "public", "index.html");

app.get("*", (req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
  res.sendFile(indexFile);
});

export default app;
