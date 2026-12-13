import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { normalizeSearchText, sampleStations, type Station } from "../client/src/lib/air-quality";

/**
 * Persistence on TiDB (MySQL wire protocol) through mysql2.
 *
 * Configure with DATABASE_URL, e.g. TiDB Cloud Serverless:
 *   mysql://<user>:<password>@gateway01.<region>.prod.aws.tidbcloud.com:4000/airwatch
 * TLS is on automatically for TiDB Cloud hosts; set DATABASE_SSL=true|false to override.
 * Any MySQL 8 compatible server also works (the tests use a local MySQL).
 */

export type UserRole = "admin" | "user";
export type AirwatchUser = {
  id: number;
  name: string;
  email: string;
  role: UserRole;
};
export type StoredUser = AirwatchUser & { passwordSalt: string; passwordHash: string };

type Executor = Pool | PoolConnection;

let pool: Pool | null = null;
let ready: Promise<void> | null = null;

function databaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL chưa được cấu hình. Đặt chuỗi kết nối TiDB (mysql://user:pass@host:4000/db) trong biến môi trường."
    );
  }
  return url;
}

function useTls(url: string): boolean {
  const flag = process.env.DATABASE_SSL?.trim().toLowerCase();
  if (flag === "true" || flag === "1") return true;
  if (flag === "false" || flag === "0") return false;
  return /\.tidbcloud\.com(?::|\/|$)/i.test(new URL(url).host);
}

function getPool(): Pool {
  if (pool) return pool;
  const uri = databaseUrl();
  pool = mysql.createPool({
    uri,
    // Serverless functions each hold their own pool: keep it small so many warm instances
    // don't exhaust the cluster's connection limit.
    connectionLimit: Number(process.env.DATABASE_POOL_SIZE || 5),
    maxIdle: 2,
    idleTimeout: 60_000,
    enableKeepAlive: true,
    waitForConnections: true,
    charset: "utf8mb4",
    timezone: "Z",
    ssl: useTls(uri) ? { minVersion: "TLSv1.2", rejectUnauthorized: true } : undefined,
  });
  return pool;
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(80) NOT NULL,
    email VARCHAR(254) NOT NULL,
    password_salt VARCHAR(64) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(10) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY users_email (email),
    CONSTRAINT users_role CHECK (role IN ('admin', 'user'))
  ) DEFAULT CHARSET = utf8mb4`,
  `CREATE TABLE IF NOT EXISTS air_stations (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    city VARCHAR(100) NOT NULL,
    latitude DOUBLE NOT NULL,
    longitude DOUBLE NOT NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY air_stations_place (name, city)
  ) DEFAULT CHARSET = utf8mb4`,
  `CREATE TABLE IF NOT EXISTS app_settings (
    \`key\` VARCHAR(100) NOT NULL PRIMARY KEY,
    value TEXT NOT NULL
  ) DEFAULT CHARSET = utf8mb4`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id VARCHAR(64) NOT NULL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    expires_at BIGINT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY sessions_user_id (user_id),
    KEY sessions_expires_at (expires_at),
    CONSTRAINT sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  ) DEFAULT CHARSET = utf8mb4`,
];

const CATALOG_VERSION = "vn-provincial-catalog-2025-34-v2";

/** Creates tables and the 34-province catalog once per process; every query awaits it. */
function ensureReady(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      const db = getPool();
      for (const statement of SCHEMA) await db.query(statement);
      await seedCatalogIfEmpty();
    })().catch(error => {
      ready = null; // let the next request retry instead of caching a failed start-up
      throw error;
    });
  }
  return ready;
}

async function rows<T>(sql: string, params: unknown[] = [], executor?: Executor): Promise<T[]> {
  if (!executor) await ensureReady();
  const [result] = await (executor ?? getPool()).query<RowDataPacket[]>(sql, params);
  return result as T[];
}

async function run(sql: string, params: unknown[] = [], executor?: Executor): Promise<ResultSetHeader> {
  if (!executor) await ensureReady();
  const [result] = await (executor ?? getPool()).execute<ResultSetHeader>(sql, params as never[]);
  return result;
}

async function transaction<T>(work: (connection: PoolConnection) => Promise<T>): Promise<T> {
  const connection = await getPool().getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => undefined);
    throw error;
  } finally {
    connection.release();
  }
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: string }).code === "ER_DUP_ENTRY";
}

/**
 * A new database gets the catalog with the same ids as the client's sample stations, so a
 * reading cached in the browser before the API answers still points at the right province.
 */
async function seedCatalogIfEmpty() {
  await transaction(async connection => {
    const [[{ count }]] = await connection.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM air_stations");
    if (Number(count) === 0) {
      for (const station of sampleStations) {
        await run(
          "INSERT INTO air_stations (id, name, city, latitude, longitude, active) VALUES (?, ?, ?, ?, ?, 1)",
          [station.id, station.name, station.city, station.latitude, station.longitude],
          connection
        );
      }
    }
    await run(
      "INSERT IGNORE INTO app_settings (`key`, value) VALUES ('station_catalog_version', ?)",
      [CATALOG_VERSION],
      connection
    );
  }).catch(error => {
    // Two cold starts can seed at once; the loser hits the unique keys and simply moves on.
    if (!isDuplicateKey(error)) throw error;
  });
}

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
    active: Boolean(Number(row.active)),
  };
}

export async function getUserById(id: number): Promise<AirwatchUser | undefined> {
  const [row] = await rows<AirwatchUser>("SELECT id, name, email, role FROM users WHERE id = ?", [id]);
  return row ? { ...row, id: Number(row.id) } : undefined;
}

/** Emails are stored lowercased (TiDB's default utf8mb4_bin collation is case-sensitive). */
export async function getStoredUserByEmail(email: string): Promise<StoredUser | undefined> {
  const [row] = await rows<StoredUser>(
    "SELECT id, name, email, role, password_salt AS passwordSalt, password_hash AS passwordHash FROM users WHERE email = ?",
    [email.trim().toLowerCase()]
  );
  return row ? { ...row, id: Number(row.id) } : undefined;
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
}): Promise<{ user: AirwatchUser; firstUser: boolean }> {
  await ensureReady();
  try {
    return await transaction(async connection => {
      // Claim the admin seat atomically: the primary key lets exactly one registration win,
      // even when two sign-ups race on an empty database. A rollback gives the seat back.
      const claim = await run(
        "INSERT IGNORE INTO app_settings (`key`, value) VALUES ('first_admin_email', ?)",
        [input.email.toLowerCase()],
        connection
      );
      const firstUser = claim.affectedRows === 1;
      const result = await run(
        "INSERT INTO users (name, email, password_salt, password_hash, role) VALUES (?, ?, ?, ?, ?)",
        [input.name, input.email.toLowerCase(), input.passwordSalt, input.passwordHash, firstUser ? "admin" : "user"],
        connection
      );
      const user: AirwatchUser = {
        id: Number(result.insertId),
        name: input.name,
        email: input.email.toLowerCase(),
        role: firstUser ? "admin" : "user",
      };
      return { user, firstUser };
    });
  } catch (error) {
    if (isDuplicateKey(error)) throw new Error("EMAIL_TAKEN");
    throw error;
  }
}

export async function listStations(activeOnly = true): Promise<Station[]> {
  const result = await rows<StationRow>(
    `SELECT id, name, city, latitude, longitude, active FROM air_stations ${activeOnly ? "WHERE active = 1" : ""} ORDER BY city, name`
  );
  return result.map(stationFromRow);
}

async function findDuplicate(name: string, city: string, exceptId?: number): Promise<Station | undefined> {
  const wantedName = normalizeSearchText(name);
  const wantedCity = normalizeSearchText(city);
  return (await listStations(false)).find(
    station =>
      station.id !== exceptId &&
      normalizeSearchText(station.name) === wantedName &&
      normalizeSearchText(station.city) === wantedCity
  );
}

export async function createStation(input: Omit<Station, "id">): Promise<Station> {
  if (await findDuplicate(input.name, input.city)) throw new Error("DUPLICATE_STATION");
  try {
    const result = await run(
      "INSERT INTO air_stations (name, city, latitude, longitude, active) VALUES (?, ?, ?, ?, ?)",
      [input.name, input.city, input.latitude, input.longitude, input.active ? 1 : 0]
    );
    const [row] = await rows<StationRow>(
      "SELECT id, name, city, latitude, longitude, active FROM air_stations WHERE id = ?",
      [Number(result.insertId)]
    );
    return stationFromRow(row);
  } catch (error) {
    if (isDuplicateKey(error)) throw new Error("DUPLICATE_STATION");
    throw error;
  }
}

export async function updateStation(id: number, input: Omit<Station, "id">): Promise<boolean> {
  if (await findDuplicate(input.name, input.city, id)) throw new Error("DUPLICATE_STATION");
  try {
    // MySQL reports affectedRows = 0 when nothing changed, so match on the id instead.
    const result = await run(
      "UPDATE air_stations SET name = ?, city = ?, latitude = ?, longitude = ?, active = ? WHERE id = ?",
      [input.name, input.city, input.latitude, input.longitude, input.active ? 1 : 0, id]
    );
    return result.affectedRows > 0 || (await stationExists(id));
  } catch (error) {
    if (isDuplicateKey(error)) throw new Error("DUPLICATE_STATION");
    throw error;
  }
}

async function stationExists(id: number): Promise<boolean> {
  return (await rows("SELECT id FROM air_stations WHERE id = ?", [id])).length > 0;
}

export async function setStationActive(id: number, active: boolean): Promise<boolean> {
  const result = await run("UPDATE air_stations SET active = ? WHERE id = ?", [active ? 1 : 0, id]);
  return result.affectedRows > 0 || (await stationExists(id));
}

export async function deleteStation(id: number): Promise<boolean> {
  return (await run("DELETE FROM air_stations WHERE id = ?", [id])).affectedRows > 0;
}

export async function seedMissingStations(): Promise<number> {
  const current = await listStations(false);
  const keys = new Set(current.map(station => `${normalizeSearchText(station.name)}::${normalizeSearchText(station.city)}`));
  const missing = sampleStations.filter(
    station => !keys.has(`${normalizeSearchText(station.name)}::${normalizeSearchText(station.city)}`)
  );
  await transaction(async connection => {
    for (const station of missing) {
      await run(
        "INSERT IGNORE INTO air_stations (name, city, latitude, longitude, active) VALUES (?, ?, ?, ?, 1)",
        [station.name, station.city, station.latitude, station.longitude],
        connection
      );
    }
  });
  return missing.length;
}

export async function getOrCreateSetting(key: string, factory: () => string): Promise<string> {
  const [existing] = await rows<{ value: string }>("SELECT value FROM app_settings WHERE `key` = ?", [key]);
  if (existing) return existing.value;
  await run("INSERT IGNORE INTO app_settings (`key`, value) VALUES (?, ?)", [key, factory()]);
  // Re-read: if another instance won the insert, everyone must use its value.
  const [stored] = await rows<{ value: string }>("SELECT value FROM app_settings WHERE `key` = ?", [key]);
  return stored.value;
}

/** Server-side session records let logout revoke a cookie before it expires. */
export async function createSessionRecord(id: string, userId: number, expiresAt: number): Promise<void> {
  await run("DELETE FROM sessions WHERE expires_at <= ?", [Date.now()]);
  await run("INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)", [id, userId, expiresAt]);
}

export async function findActiveSession(id: string): Promise<{ userId: number; expiresAt: number } | undefined> {
  const [row] = await rows<{ userId: number; expiresAt: number }>(
    "SELECT user_id AS userId, expires_at AS expiresAt FROM sessions WHERE id = ? AND expires_at > ?",
    [id, Date.now()]
  );
  return row ? { userId: Number(row.userId), expiresAt: Number(row.expiresAt) } : undefined;
}

export async function deleteSessionRecord(id: string): Promise<boolean> {
  return (await run("DELETE FROM sessions WHERE id = ?", [id])).affectedRows > 0;
}

/** Health probe used by /api/health. */
export async function pingDatabase(): Promise<boolean> {
  await ensureReady();
  await getPool().query("SELECT 1");
  return true;
}

/** Closes the pool (tests, graceful shutdown). */
export async function closeDatabase(): Promise<void> {
  const current = pool;
  pool = null;
  ready = null;
  await current?.end();
}
