import type { DatabaseSync } from 'node:sqlite';

export interface AuditEntryInput {
  userId?: number | null;
  userName?: string;
  userRole?: string;
  action: string;
  details?: string;
  ip?: string;
}

export function logAudit(db: DatabaseSync, entry: AuditEntryInput): void {
  try {
    db.prepare(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, details, ip)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      entry.userId ?? null,
      entry.userName || 'Sistema',
      entry.userRole || 'system',
      entry.action,
      entry.details || '',
      entry.ip || ''
    );
  } catch (err) {
    console.error('Error registrando auditoría:', err);
  }
}
