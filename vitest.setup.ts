import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.AIRWATCH_DATA_DIR = join(tmpdir(), `airwatch-vitest-${process.pid}-${Date.now()}`);
