import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openDatabase } from "./index";
import { backupDatabase } from "./backup";

describe("backupDatabase", () => {
  it("writes a readable copy and keeps only the newest few", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hl-backup-"));
    const db = openDatabase(path.join(dir, "live.db"));
    db.prepare("INSERT INTO users (id, email, name, password_hash) VALUES ('u1','a@b.co','A','x')").run();

    const out = path.join(dir, "backups");
    for (let i = 1; i <= 4; i++) backupDatabase(db, out, 2, new Date(`2026-12-0${i}T03:30:00Z`));
    const files = fs.readdirSync(out).sort();
    expect(files).toEqual(["hostledger-20261203-033000.db", "hostledger-20261204-033000.db"]);

    const copy = openDatabase(path.join(out, files[1]));
    expect(copy.prepare("SELECT email FROM users").all()).toEqual([{ email: "a@b.co" }]);
    copy.close();
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
