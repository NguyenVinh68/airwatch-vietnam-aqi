import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { normalizeSearchText, sampleStations, type Station } from "../client/src/lib/air-quality";

const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");

export type UserRole = "admin" | "user";
export type AirwatchUser = {
  id: number;
  name: string;
  email: string;
  role: UserRole;
};
export type StoredUser = AirwatchUser & { passwordSalt: string; passwordHash: string };

const dataDir = resolve(process.env.AIRWATCH_DATA_DIR || (process.env.VERCEL === "1" ? "/tmp/airwatch" : "data"));
mkdirSync(dataDir, { recursive: true });
export const db = new DatabaseSync(
  resolve(process.env.AIRWATCH_DB_PATH || resolve(dataDir, "airwatch.sqlite"))
);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('admin', 'user')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS air_stations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    city TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(name, city)
  );
  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

type StationRow = {
  id: number;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  active: number;
};

function stationFromRow(row: StationRow): Station {
  return {
    id: Number(row.id),
    name: row.name,
    city: row.city,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
    active: Boolean(row.active),
  };
}

function transaction<T>(work: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function seedInitialStations() {
  const count = db.prepare("SELECT COUNT(*) AS count FROM air_stations").get() as { count: number };
  if (Number(count.count) > 0) return;
  const insert = db.prepare(
    "INSERT INTO air_stations (name, city, latitude, longitude, active) VALUES (?, ?, ?, ?, 1)"
  );
  transaction(() => {
    for (const station of sampleStations) {
      insert.run(station.name, station.city, station.latitude, station.longitude);
    }
  });
}

seedInitialStations();

function migrateVietnamStationCatalog() {
  const version = "vn-provincial-catalog-2025-34-v2";
  const current = db.prepare("SELECT value FROM app_settings WHERE key = ?").get("station_catalog_version") as
    | { value: string }
    | undefined;
  if (current?.value === version) return;

  const update = db.prepare(
    "UPDATE air_stations SET name = ?, city = ?, latitude = ?, longitude = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
  );
  transaction(() => {
    const park = db.prepare("UPDATE air_stations SET name = ?, city = ? WHERE id = ?");
    for (const id of sampleStations.slice(0, 30).map(station => station.id)) {
      const exists = db.prepare("SELECT id FROM air_stations WHERE id = ?").get(id);
      if (exists) park.run(`__airwatch_catalog_${id}__`, "__catalog_migration__", id);
    }

    for (const station of sampleStations.slice(0, 30)) {
      const id = station.id;
      const exists = db.prepare("SELECT id FROM air_stations WHERE id = ?").get(id);
      if (!exists) continue;
      const duplicate = db
        .prepare("SELECT id FROM air_stations WHERE name = ? AND city = ? AND id <> ?")
        .get(station.name, station.cit