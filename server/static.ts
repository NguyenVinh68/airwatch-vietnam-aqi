import express, { type Express } from "express";
import { extname, resolve } from "node:path";

/**
 * Serves the built client for production (local `start` and Vercel).
 *
 * - /assets/* carry a content hash in their name, so they are cached for a year and a
 *   missing one is a real 404. Answering it with index.html would make the browser reject
 *   the "script" (MIME text/html) and render a blank page.
 * - index.html is never revalidated by ETag. Express derives its ETag from size + mtime,
 *   and Vercel stamps every file with the same mtime, so two builds whose index.html has
 *   the same length looked identical: browsers got 304 and kept loading the old bundle.
 */
export function serveClient(app: Express, publicDir: string) {
  const indexFile = resolve(publicDir, "index.html");

  app.use(
    "/assets",
    express.static(resolve(publicDir, "assets"), {
      immutable: true,
      maxAge: "365d",
      index: false,
    })
  );
  app.use("/assets", (_req, res) => {
    res.status(404).type("text/plain").send("Not found");
  });
  app.use(express.static(publicDir, { index: false, maxAge: "1h" }));

  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/")) return next();
    // A missing file (favicon.ico, robots.txt, ...) is a 404, not the app shell.
    if (extname(req.path)) {
      res.status(404).type("text/plain").send("Not found");
      return;
    }
    res.sendFile(indexFile, {
      etag: false,
      lastModified: false,
      headers: { "Cache-Control": "no-cache" },
    });
  });
}
