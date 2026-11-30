import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { getSettingsMap } from '../db/database.js';
import { runDatabaseBackup } from '../db/backup.js';
import { requireAdmin } from '../middleware/auth.js';
import { printTicket } from '../services/printer.js';

export function settingsRoutes(db: DatabaseSync) {
  const router = Router();
  const adminOnly = requireAdmin(db);

  router.get('/', (_req, res) => {
    const map = getSettingsMap(db);
    delete map.auth_secret;
    res.json(map);
  });

  router.put('/', adminOnly, (req, res) => {
    const entries = Object.entries(req.body || {});
    const upsert = db.prepare(
      `INSERT INTO settings (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`
    );

    db.exec('BEGIN');
    try {
      for (const [key, value] of entries) {
        upsert.run(key, String(value));
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    const updated = getSettingsMap(db);
    delete updated.auth_secret;
    res.json(updated);
  });

  router.post('/test-printer', adminOnly, async (_req, res) => {
    const settings = getSettingsMap(db);
    const result = await printTicket(
      {
        ticketNumber: 0,
        orderType: 'Prueba',
        items: [{ name: 'Taco de Pastor (Prueba)', qty: 1, price: 22, subtotal: 22 }],
        subtotal: 22,
        discount: 0,
        total: 22,
        paymentMethod: 'Efectivo',
        cashReceived: 50,
        changeGiven: 28,
        businessName: settings.business_name,
        address: settings.address,
        phone: settings.phone,
        footer: 'Prueba de impresora exitosa',
      },
      {
        enabled: true,
        ip: settings.printer_ip || '192.168.1.100',
        port: Number(settings.printer_port || 9100),
      }
    );
    res.json(result);
  });

  router.post('/backup', adminOnly, (_req, res) => {
    const result = runDatabaseBackup(db);
    res.status(result.ok ? 200 : 500).json(result);
  });

  return router;
}
