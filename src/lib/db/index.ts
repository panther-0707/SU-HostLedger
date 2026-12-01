import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { MIGRATIONS } from "./migrations";

export type DB = Database.Database;

function resolvePath(): string {
  // The database lives outside the bundle, so tell Turbopack not to trace this path.
  const p = process.env.DATABASE_PATH || path.join(/*turbopackIgnore: true*/ process.cwd(), "data", "hostledger.db");
  return p === ":memory:" ? p : path.resolve(/*turbopackIgnore: true*/ p);
}

export function migrate(db: DB): void {
  db.exec(`CREATE TABLE IF NOT EXISTS _migrations (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL DEFAULT (datetime('now'))
  )`);
  const applied = new Set(
    (db.prepare("SELECT id FROM _migrations").all() as { id: number }[]).map((r) => r.id),
  );
  for (const m of MIGRATIONS) {
    if (applied.has(m.id)) continue;
    db.transaction(() => {
      db.exec(m.sql);
      db.prepare("INSERT INTO _migrations (id, name) VALUES (?, ?)").run(m.id, m.name);
    })();
  }
}

export function openDatabase(file = resolvePath()): DB {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(/*turbopackIgnore: true*/ file), { recursive: true });
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  migrate(db);
  return db;
}

// Reuse one connection across hot reloads in development.
const globalForDb = globalThis as unknown as { __hostledgerDb?: DB };

export function getDb(): DB {
  if (!globalForDb.__hostledgerDb) globalForDb.__hostledgerDb = openDatabase();
  return globalForDb.__hostledgerDb;
}

/** Swap the shared connection (used by tests). */
export function setDb(db: DB): void {
  globalForDb.__hostledgerDb = db;
}

export function newId(): string {
  return randomUUID();
}
