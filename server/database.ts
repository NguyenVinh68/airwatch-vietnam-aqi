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
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE INDEX IF NOT EXISTS sessions_user_id ON sessions(user_id);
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
        .get(station.name, station.city, id) as { id: number } | undefined;
      if (duplicate) {
        // A manually added station already represents this exact place; retain it and remove the old sample row.
        db.prepare("DELETE FROM air_stations WHERE id = ?").run(id);
        continue;
      }
      update.run(station.name, station.city, station.latitude, station.longitude, id);
    }
    const insertMissing = db.prepare(
      "INSERT OR IGNORE INTO air_stations (name, city, latitude, longitude, active) VALUES (?, ?, ?, ?, 1)"
    );
    for (const station of sampleStations) {
      insertMissing.run(station.name, station.city, station.latitude, station.longitude);
    }
    db.prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)").run(
      "station_catalog_version",
      version
    );
  });
}

migrateVietnamStationCatalog();

export function getUserById(id: number): AirwatchUser | undefined {
  const row = db.prepare("SELECT id, name, email, role FROM users WHERE id = ?").get(id) as
    | AirwatchUser
    | undefined;
  return row ? { ...row, id: Number(row.id) } : undefined;
}

export function getStoredUserByEmail(email: string): StoredUser | undefined {
  const row = db
    .prepare(
      "SELECT id, name, email, role, password_salt AS passwordSalt, password_hash AS passwordHash FROM users WHERE email = ? COLLATE NOCASE"
    )
    .get(email) as StoredUser | undefined;
  return row ? { ...row, id: Number(row.id) } : undefined;
}

export function createUser(input: {
  name: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
}): { user: AirwatchUser; firstUser: boolean } {
  let userId = 0;
  let firstUser = false;
  transaction(() => {
    firstUser = Number(
      (db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number }).count
    ) === 0;
    const result = db
      .prepare(
        "INSERT INTO users (name, email, password_salt, password_hash, role) VALUES (?, ?, ?, ?, ?)"
      )
      .run(input.name, input.email, input.passwordSalt, input.passwordHash, firstUser ? "admin" : "user");
    userId = Number(result.lastInsertRowid);
  });
  const user = getUserById(userId);
  if (!user) throw new Error("Không thể tải tài khoản vừa tạo.");
  return { user, firstUser };
}

export function listStations(activeOnly = true): Station[] {
  const rows = db
    .prepare(
      `SELECT id, name, city, latitude, longitude, active FROM air_stations ${activeOnly ? "WHERE active = 1" : ""} ORDER BY city, name`
    )
    .all() as StationRow[];
  return rows.map(stationFromRow);
}

function findDuplicate(name: string, city: string, exceptId?: number): Station | undefined {
  const wantedName = normalizeSearchText(name);
  const wantedCity = normalizeSearchText(city);
  return listStations(false).find(
    station =>
      station.id !== exceptId &&
      normalizeSearchText(station.name) === wantedName &&
      normalizeSearchText(station.city) === wantedCity
  );
}

export function createStation(input: Omit<Station, "id">): Station {
  const duplicate = findDuplicate(input.name, input.city);
  if (duplicate) throw new Error("DUPLICATE_STATION");
  const result = db
    .prepare(
      "INSERT INTO air_stations (name, city, latitude, longitude, active) VALUES (?, ?, ?, ?, ?)"
    )
    .run(input.name, input.city, input.latitude, input.longitude, input.active ? 1 : 0);
  const station = db
    .prepare("SELECT id, name, city, latitude, longitude, active FROM air_stations WHERE id = ?")
    .get(Number(result.lastInsertRowid)) as StationRow;
  return stationFromRow(station);
}

export function updateStation(id: number, input: Omit<Station, "id">): boolean {
  const duplicate = findDuplicate(input.name, input.city, id);
  if (duplicate) throw new Error("DUPLICATE_STATION");
  const result = db
    .prepare(
      "UPDATE air_stations SET name = ?, city = ?, latitude = ?, longitude = ?, active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?"
    )
    .run(input.name, input.city, input.latitude, input.longitude, input.active ? 1 : 0, id);
  return result.changes > 0;
}

export function setStationActive(id: number, active: boolean): boolean {
  const result = db
    .prepare("UPDATE air_stations SET active = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
    .run(active ? 1 : 0, id);
  return result.changes > 0;
}

export function deleteStation(id: number): boolean {
  const result = db.prepare("DELETE FROM air_stations WHERE id = ?").run(id);
  return result.changes > 0;
}

export function seedMissingStations(): number {
  const current = listStations(false);
  const keys = new Set(current.map(station => `${normalizeSearchText(station.name)}::${normalizeSearchText(station.city)}`));
  const missing = sampleStations.filter(
    station => !keys.has(`${normalizeSearchText(station.name)}::${normalizeSearchText(station.city)}`)
  );
  const insert = db.prepare(
    "INSERT INTO air_stations (name, city, latitude, longitude, active) VALUES (?, ?, ?, ?, 1)"
  );
  transaction(() => {
    for (const station of missing) {
      insert.run(station.name, station.city, station.latitude, station.longitude);
    }
  });
  return missing.length;
}

export function getOrCreateSetting(key: string, factory: () => string): string {
  const existing = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  if (existing) return existing.value;
  const value = factory();
  db.prepare("INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)").run(key, value);
  const stored = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return stored?.value ?? value;
}

/** Server-side session records let logout revoke a cookie before it expires. */
export function createSessionRecord(id: string, userId: number, expiresAt: number) {
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
  db.prepare("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)").run(id, userId, expiresAt);
}

export function findActiveSession(id: string): { userId: number; expiresAt: number } | undefined {
  const row = db
    .prepare("SELECT user_id AS userId, expires_at AS expiresAt FROM sessions WHERE id = ? AND expires_at > ?")
    .get(id, Date.now()) as { userId: number; expiresAt: number } | undefined;
  return row ? { userId: Number(row.userId), expiresAt: Number(row.expiresAt) } : undefined;
}

export function deleteSessionRecord(id: string): boolean {
  return db.prepare("DELETE FROM sessions WHERE id = ?").run(id).changes > 0;
}
