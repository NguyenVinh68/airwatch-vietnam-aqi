import { resolve } from "node:path";
import { createApp } from "./app";
import { serveClient } from "./static";

const app = createApp();
serveClient(app, resolve(process.cwd(), "public"));

export default app;
