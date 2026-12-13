import { afterAll } from "vitest";

/**
 * Database tests need a MySQL-compatible server (local MySQL 8 or a TiDB dev cluster):
 *   TEST_DATABASE_URL=mysql://root@127.0.0.1:3306 pnpm test
 * Each test file gets its own throwaway database, dropped afterwards, so tests never touch real data.
 * Without TEST_DATABASE_URL the database suites are skipped.
 */
const base = process.env.TEST_DATABASE_URL?.trim();

if (base) {
  const mysql = await import("mysql2/promise");
  const name = `airwatch_test_${process.pid}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const admin = await mysql.createConnection(base);
  await admin.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4`);
  const url = new URL(base);
  url.pathname = `/${name}`;
  process.env.DATABASE_URL = url.toString();

  afterAll(async () => {
    const { closeDatabase } = await import("./server/database");
    await closeDatabase();
    await admin.query(`DROP DATABASE IF EXISTS \`${name}\``);
    await admin.end();
  });
} else {
  delete process.env.DATABASE_URL;
}
