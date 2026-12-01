import fs from "node:fs";
import path from "node:path";
import type { DB } from "./index";

/**
 * Writes a consistent copy of the live database (safe while the app is running)
 * and deletes all but the newest `keep` backups in the folder.
 */
export function backupDatabase(db: DB, dir: string, keep = 14, now = new Date()): string {
  fs.mkdirSync(dir, { recursive: true });
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\..+/, "").replace("T", "-"); // 20261201-120000
  const file = path.join(dir, `hostledger-${stamp}.db`);
  if (fs.existsSync(file)) fs.rmSync(file);
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  const all = fs
    .readdirSync(dir)
    .filter((f) => /^hostledger-\d{8}-\d{6}\.db$/.test(f))
    .sort();
  for (const old of all.slice(0, Math.max(0, all.length - keep))) fs.rmSync(path.join(dir, old));
  return file;
}
