import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DatabaseSync } from 'node:sqlite';

export interface AuthPayload {
  id: number;
  name: string;
  role: 'admin' | 'cashier';
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthPayload;
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPinHash(pin: string, stored: string): boolean {
  if (!stored.startsWith('scrypt$')) {
    const a = Buffer.from(pin);
    const b = Buffer.from(stored);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }

  const parts = stored.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hashHex] = parts;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(hashHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

export function getAuthSecret(db: DatabaseSync): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;

  const row = db
    .prepare(`SELECT value FROM settings WHERE key = 'auth_secret'`)
    .get() as { value: string } | undefined;

  if (row?.value) return row.value;

  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES ('auth_secret', ?)`).run(
    generated
  );
  return generated;
}

export function signToken(user: Omit<AuthPayload, 'exp'>, secret: string): string {
  const payload: AuthPayload = {
    ...user,
    exp: Date.now() + 12 * 60 * 60 * 1000, // 12 hours
  };
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token: string, secret: string): AuthPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf-8')) as AuthPayload;
    if (!payload.exp || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

export function requireAuth(db: DatabaseSync) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) {
      res.status(401).json({ error: 'Sesión requerida. Ingresa tu PIN.' });
      return;
    }

    const secret = getAuthSecret(db);
    const payload = verifyToken(token, secret);
    if (!payload) {
      res.status(401).json({ error: 'Sesión expirada o inválida. Vuelve a ingresar tu PIN.' });
      return;
    }

    req.user = payload;
    next();
  };
}

export function requireAdmin(db: DatabaseSync) {
  const auth = requireAuth(db);
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    auth(req, res, () => {
      if (req.user?.role !== 'admin') {
        res.status(403).json({ error: 'Acceso denegado: se requiere rol de Administrador' });
        return;
      }
      next();
    });
  };
}
