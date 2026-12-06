import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const mode = process.argv[2];
const portValue = Number(process.env.PORT || 3000);

if (!Number.isInteger(portValue) || portValue < 1 || portValue > 65535) {
  throw new Error("PORT must be a whole number from 1 to 65535.");
}

const tsxCli = resolve(projectRoot, "node_modules/tsx/dist/cli.mjs");
const viteCli = resolve(projectRoot, "node_modules/vite/bin/vite.js");
const serverFile = resolve(projectRoot, "dist/index.js");

let entry;
let args;
let nodeEnv;

switch (mode) {
  case "dev":
    entry = tsxCli;
    args = ["watch", "server/index.ts"];
    nodeEnv = "development";
    break;
  case "start":
    entry = serverFile;
    args = [];
    nodeEnv = "production";
    break;
  case "static":
    entry = viteCli;
    args = ["--host", "127.0.0.1", "--port", String(portValue), "--strictPort"];
    nodeEnv = "development";
    break;
  default:
    throw new Error("Choose one of: dev, start, static.");
}

if (!existsSync(entry)) {
  throw new Error(`Required local file is missing: ${entry}. Run pnpm install first.`);
}

const child = spawn(process.execPath, [entry, ...args], {
  cwd: projectRoot,
  env: { ...process.env, NODE_ENV: nodeEnv, PORT: String(portValue) },
  stdio: "inherit",
  windowsHide: true,
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("error", error => {
  console.error("AirWatch could not start:", error.message);
  process.exitCode = 1;
});

child.on("exit", (code, signal) => {
  process.exitCode = code ?? (signal ? 1 : 0);
});
