/** Deletes the local database. It is recreated empty on the next start. */
import fs from "node:fs";
import path from "node:path";

const file = path.resolve(process.env.DATABASE_PATH || path.join(process.cwd(), "data", "hostledger.db"));
for (const f of [file, `${file}-wal`, `${file}-shm`]) {
  if (fs.existsSync(f)) fs.rmSync(f);
}
console.log(`Removed ${file}`);
