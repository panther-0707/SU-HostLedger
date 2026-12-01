/**
 * Copies the database to a dated file and keeps the newest 14.
 *
 *   npm run backup
 *
 * BACKUP_DIR sets the folder (default ~/hostledger-backups), BACKUP_KEEP how many to keep.
 * Then copy that folder somewhere that isn't this server, for example with scp or rclone.
 */
import os from "node:os";
import path from "node:path";
import { getDb } from "../src/lib/db";
import { backupDatabase } from "../src/lib/db/backup";

const dir = process.env.BACKUP_DIR || path.join(os.homedir(), "hostledger-backups");
const file = backupDatabase(getDb(), dir, Number(process.env.BACKUP_KEEP) || 14);
console.log(`Backup written: ${file}`);
