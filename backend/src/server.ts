import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { initDatabase } from './db/database.js';
import { startDailyBackupSchedule } from './db/backup.js';
import { productRoutes } from './routes/products.js';
import { orderRoutes } from './routes/orders.js';
import { cashRegisterRoutes } from './routes/cashRegister.js';
import { settingsRoutes } from './routes/settings.js';
import { authRoutes } from './routes/auth.js';

const PORT = Number(process.env.PORT || 4000);
const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

const db = initDatabase();
startDailyBackupSchedule(db);

const BUSINESS_NAME = process.env.BUSINESS_NAME || 'Tacos Tagle Al Carbón';

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: `${BUSINESS_NAME} POS`,
    mode: process.env.NODE_ENV || 'production',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes(db));
app.use('/api/products', productRoutes(db));
app.use('/api/orders', orderRoutes(db));
app.use('/api/cash-register', cashRegisterRoutes(db));
app.use('/api/settings', settingsRoutes(db));

// Serve compiled frontend build in production
const frontendDist = path.resolve(process.cwd(), '..', 'frontend', 'dist');
if (fs.existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(frontendDist, 'index.html'));
  });
}

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Error en servidor POS:', err);
  res.status(500).json({ error: err.message || 'Error interno del servidor' });
});

app.listen(PORT, () => {
  console.log(`🔥 POS ${BUSINESS_NAME} corriendo en http://localhost:${PORT}`);
});
