import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { logAudit } from '../db/audit.js';
import {
  getAuthSecret,
  hashPin,
  requireAdmin,
  signToken,
  verifyPinHash,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

interface UserRow {
  id: number;
  name: string;
  role: 'admin' | 'cashier';
  pin: string;
  active: number;
}

const failedAttempts = new Map<string, { count: number; lockedUntil: number }>();
const MAX_ATTEMPTS = 5;
const LOCK_MS = 5 * 60 * 1000;

export function authRoutes(db: DatabaseSync) {
  const router = Router();

  router.get('/users', requireAdmin(db), (_req, res) => {
    const users = db
      .prepare('SELECT id, name, role, active FROM users WHERE active = 1 ORDER BY id ASC')
      .all();
    res.json(users);
  });

  router.post('/verify', (req, res) => {
    const ip = req.ip || 'local';
    const record = failedAttempts.get(ip);
    if (record && record.lockedUntil > Date.now()) {
      const mins = Math.ceil((record.lockedUntil - Date.now()) / 60000);
      res.status(429).json({
        error: `Demasiados intentos fallidos. Intenta de nuevo en ${mins} min.`,
      });
      return;
    }

    const { pin, requiredRole } = req.body as { pin?: string; requiredRole?: 'admin' | 'cashier' };
    if (!pin) {
      res.status(400).json({ error: 'PIN requerido' });
      return;
    }

    const users = db
      .prepare('SELECT id, name, role, pin, active FROM users WHERE active = 1')
      .all() as unknown as UserRow[];

    const matched = users.find((u) => verifyPinHash(String(pin), u.pin));

    if (!matched) {
      const nextCount = (record?.count || 0) + 1;
      const locked = nextCount >= MAX_ATTEMPTS;
      failedAttempts.set(ip, {
        count: nextCount,
        lockedUntil: locked ? Date.now() + LOCK_MS : 0,
      });
      logAudit(db, {
        action: locked ? 'AUTH_LOCKOUT' : 'AUTH_FAILED',
        details: `Intento fallido #${nextCount}`,
        ip,
      });
      res.status(401).json({ error: 'PIN incorrecto' });
      return;
    }

    failedAttempts.delete(ip);

    if (requiredRole === 'admin' && matched.role !== 'admin') {
      res.status(403).json({ error: 'Se requiere PIN de Administrador' });
      return;
    }

    const secret = getAuthSecret(db);
    const user = { id: matched.id, name: matched.name, role: matched.role };
    const token = signToken(user, secret);

    logAudit(db, {
      userId: matched.id,
      userName: matched.name,
      userRole: matched.role,
      action: 'AUTH_LOGIN',
      details: `Inicio de sesión (${matched.role})`,
      ip,
    });

    res.json({ ...user, token });
  });

  router.put('/users/:id/pin', requireAdmin(db), (req: AuthenticatedRequest, res) => {
    const id = Number(req.params.id);
    const { adminPin, newPin } = req.body as { adminPin?: string; newPin?: string };

    const admins = db
      .prepare(`SELECT id, pin FROM users WHERE role = 'admin' AND active = 1`)
      .all() as Array<{ id: number; pin: string }>;

    const validAdmin = admins.some((a) => verifyPinHash(String(adminPin || ''), a.pin));
    if (!validAdmin) {
      res.status(403).json({ error: 'PIN de Administrador actual incorrecto' });
      return;
    }

    if (!newPin || String(newPin).length < 4) {
      res.status(400).json({ error: 'El nuevo PIN debe tener al menos 4 dígitos' });
      return;
    }

    db.prepare('UPDATE users SET pin = ? WHERE id = ?').run(hashPin(String(newPin)), id);
    logAudit(db, {
      userId: req.user?.id,
      userName: req.user?.name,
      userRole: req.user?.role,
      action: 'PIN_CHANGED',
      details: `PIN actualizado para usuario ID ${id}`,
      ip: req.ip,
    });
    res.json({ updated: true, id });
  });

  return router;
}
