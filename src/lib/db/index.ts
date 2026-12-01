import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { MIGRATIONS } from "./migrations";

/*
 * We use the SQLite built into Node.js (node:sqlite, Node 22.13+), so there's
 * no native module to compile on install, on Windows, macOS or Linux.
 * Node marks it "experimental" and prints a warning; we hide only that warning.
 */
const originalEmitWarning = process.emitWarning;
process.emitWarning = ((warning: string | Error, ...rest: unknown[]) => {
  const msg = typeof warning === "string" ? warning : warning?.message;
  if (msg && msg.includes("SQLite is an experimental feature")) return;
  return (originalEmitWarning as (...a: unknown[]) => void).call(process, warning, ...rest);
}) as typeof process.emitWarning;

// Loaded at runtime (not through the bundler), which Turbopack can't handle for node:sqlite.
const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as typeof import("node:sqlite");

// Same loose typing as better-sqlite3: callers cast rows to their own row types.
type Param = unknown;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
type SqlValue = import("node:sqlite").SQLInputValue;

export interface Statement {
  get(...params: Param[]): Row | undefined;
  all(...params: Param[]): Row[];
  run(...params: Param[]): { changes: number };
}

/** The small database API the rest of the app uses. */
export interface DB {
  prepare(sql: string): Statement;
  exec(sql: string): void;
  /** Wrap a function so it runs inside one transaction (rolled back if it throws). */
  transaction<T>(fn: () => T): () => T;
  close(): void;
}

function wrap(raw: InstanceType<typeof DatabaseSync>): DB {
  let depth = 0;
  return {
    prepare(sql) {
      const stmt = raw.prepare(sql);
      return {
        // Rows come back with a null prototype; copy them into plain objects.
        get: (...p) => {
          const r = stmt.get(...(p as SqlValue[]));
          return r ? { ...r } : undefined;
        },
        all: (...p) => stmt.all(...(p as SqlValue[])).map((r) => ({ ...r })),
        run: (...p) => ({ changes: Number(stmt.run(...(p as SqlValue[])).changes) }),
      };
    },
    exec: (sql) => raw.exec(sql),
    transaction(fn) {
      return () => {
        // Nested calls just join the outer transaction.
        if (depth > 0) return fn();
        depth++;
        raw.exec("BEGIN");
        try {
          const result = fn();
          raw.exec("COMMIT");
          return result;
        } catch (e) {
          raw.exec("ROLLBACK");
          throw e;
        } finally {
          depth--;
        }
      };
    },
    close: () => raw.close(),
  };
}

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
  const applied = new Set(db.prepare("SELECT id FROM _migrations").all().map((r) => Number(r.id)));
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
  const db = wrap(new DatabaseSync(file));
  if (file !== ":memory:") {
    // WAL is faster, but unsafe on network drives (NFS). Set DATABASE_JOURNAL=DELETE there.
    const mode = process.env.DATABASE_JOURNAL === "DELETE" ? "DELETE" : "WAL";
    db.exec(`PRAGMA journal_mode = ${mode}`);
  }
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");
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
