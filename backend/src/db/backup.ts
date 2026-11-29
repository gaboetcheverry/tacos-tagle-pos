import type { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export interface BackupResult {
  ok: boolean;
  filePath?: string;
  fileName?: string;
  message: string;
}

export function runDatabaseBackup(db: DatabaseSync): BackupResult {
  try {
    const dbPath = process.env.DB_PATH || path.join(process.cwd(), 'tacos-tagle.db');
    const backupDir = path.join(path.dirname(dbPath), 'backups');
    fs.mkdirSync(backupDir, { recursive: true });

    const now = new Date();
    const datePart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
    const timePart = `${String(now.getHours()).padStart(2, '0')}${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const fileName = `tacos-tagle-${datePart}-${timePart}.db`;
    const filePath = path.join(backupDir, fileName);

    // Escaping single quotes for SQLite VACUUM INTO
    const escapedPath = filePath.replace(/'/g, "''");
    db.exec(`VACUUM INTO '${escapedPath}'`);

    // Retain only the latest 30 backups
    const files = fs
      .readdirSync(backupDir)
      .filter((f) => f.startsWith('tacos-tagle-') && f.endsWith('.db'))
      .sort()
      .reverse();

    for (const oldFile of files.slice(30)) {
      fs.unlinkSync(path.join(backupDir, oldFile));
    }

    return {
      ok: true,
      filePath,
      fileName,
      message: `Respaldo creado: ${fileName}`,
    };
  } catch (err) {
    return {
      ok: false,
      message: `Error al respaldar BD: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export function startDailyBackupSchedule(db: DatabaseSync): void {
  // Run initial backup 10 seconds after boot
  setTimeout(() => {
    const res = runDatabaseBackup(db);
    console.log(`💾 ${res.message}`);
  }, 10_000);

  // Schedule every 24 hours
  setInterval(() => {
    const res = runDatabaseBackup(db);
    console.log(`💾 ${res.message}`);
  }, 24 * 60 * 60 * 1000);
}
