import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';

interface UserRow {
  id: number;
  name: string;
  role: 'admin' | 'cashier';
  pin: string;
  active: number;
}

export function authRoutes(db: DatabaseSync) {
  const router = Router();

  router.get('/users', (_req, res) => {
    const users = db
      .prepare('SELECT id, name, role, active FROM users WHERE active = 1 ORDER BY id ASC')
      .all();
    res.json(users);
  });

  router.post('/verify', (req, res) => {
    const { pin, requiredRole } = req.body as { pin?: string; requiredRole?: 'admin' | 'cashier' };
    if (!pin) {
      res.status(400).json({ error: 'PIN requerido' });
      return;
    }

    const user = db
      .prepare('SELECT id, name, role, active FROM users WHERE pin = ? AND active = 1 LIMIT 1')
      .get(String(pin)) as Omit<UserRow, 'pin'> | undefined;

    if (!user) {
      res.status(401).json({ error: 'PIN incorrecto' });
      return;
    }

    if (requiredRole === 'admin' && user.role !== 'admin') {
      res.status(403).json({ error: 'Se requiere PIN de Administrador' });
      return;
    }

    res.json(user);
  });

  router.put('/users/:id/pin', (req, res) => {
    const id = Number(req.params.id);
    const { adminPin, newPin } = req.body as { adminPin?: string; newPin?: string };

    const admin = db
      .prepare(`SELECT id FROM users WHERE pin = ? AND role = 'admin' AND active = 1`)
      .get(String(adminPin || ''));

    if (!admin) {
      res.status(403).json({ error: 'PIN de Administrador actual incorrecto' });
      return;
    }

    if (!newPin || String(newPin).length < 4) {
      res.status(400).json({ error: 'El nuevo PIN debe tener al menos 4 dígitos' });
      return;
    }

    db.prepare('UPDATE users SET pin = ? WHERE id = ?').run(String(newPin), id);
    res.json({ updated: true, id });
  });

  return router;
}
