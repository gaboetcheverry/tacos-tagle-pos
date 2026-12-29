import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { hashPin } from '../middleware/auth.js';

const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'tacos-tagle.db');

export function initDatabase(): DatabaseSync {
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  const schemaPath = path.join(process.cwd(), 'src', 'db', 'schema.sql');
  if (fs.existsSync(schemaPath)) {
    const schema = fs.readFileSync(schemaPath, 'utf-8');
    db.exec(schema);
  }

  migrateSchema(db);
  seedProducts(db);
  seedSettings(db);
  seedUsers(db);

  return db;
}

function migrateSchema(db: DatabaseSync) {
  const cols = db.prepare('PRAGMA table_info(products)').all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === 'cost')) {
    db.exec('ALTER TABLE products ADD COLUMN cost REAL NOT NULL DEFAULT 0;');
  }
  const orderCols = db.prepare('PRAGMA table_info(orders)').all() as Array<{ name: string }>;
  if (!orderCols.some((c) => c.name === 'payment_status')) {
    db.exec(`ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'paid';`);
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      user_name TEXT NOT NULL DEFAULT 'Sistema',
      user_role TEXT NOT NULL DEFAULT 'system',
      action TEXT NOT NULL,
      details TEXT DEFAULT '',
      ip TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

function seedProducts(db: DatabaseSync) {
  const row = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (row.count > 0) {
    // Backfill default estimated costs if all products currently have cost = 0
    const withCost = db.prepare('SELECT COUNT(*) as count FROM products WHERE cost > 0').get() as { count: number };
    if (withCost.count === 0) {
      const defaultCosts: Record<string, number> = {
        'Taco de Pastor': 8.5,
        'Taco de Arrachera': 17,
        'Taco de Bistec': 11,
        'Taco de Chorizo Español': 11.5,
        'Taco de Suadero': 9,
        'Taco Campechano': 12.5,
        'Gringa de Pastor': 22,
        'Volcán de Arrachera': 20,
        'Alambre Tagle': 62,
        'Orden 5 Tacos Pastor': 41,
        'Parrillada Tagle (2 pers)': 115,
        'Quesadilla Sencilla': 10,
        'Quesadilla con Carne': 19,
        'Mulita de Arrachera': 23,
        'Cebollitas Asadas': 9,
        'Guacamole con Totopos': 16,
        'Frijoles Charros': 12,
        'Agua de Horchata (500ml)': 6,
        'Agua de Jamaica (500ml)': 5.5,
        'Refresco de Vidrio': 13,
        'Cerveza Nacional': 20,
      };
      const upd = db.prepare('UPDATE products SET cost = ? WHERE name = ?');
      for (const [name, cost] of Object.entries(defaultCosts)) {
        upd.run(cost, name);
      }
    }
    // Backfill default product thumbnails when missing
    const defaultImages: Record<string, string> = {
      'Quesadilla Sencilla': '/images/quesadilla.jpg',
      'Cebollitas Asadas': '/images/cebollitas.jpg',
      'Guacamole con Totopos': '/images/guacamole.jpg',
      'Agua de Horchata (500ml)': '/images/horchata.jpg',
      'Agua de Jamaica (500ml)': '/images/jamaica.jpg',
      'Refresco de Vidrio': '/images/refresco.jpg',
      'Cerveza Nacional': '/images/cerveza.jpg',
    };
    const updImg = db.prepare(
      "UPDATE products SET image_url = ? WHERE name = ? AND (image_url IS NULL OR image_url = '')"
    );
    for (const [name, img] of Object.entries(defaultImages)) {
      updImg.run(img, name);
    }
    return;
  }

  const insert = db.prepare(`
    INSERT INTO products (name, price, cost, category, description, available, image_url, sort_order)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `);

  const seed: Array<[string, number, number, string, string, string, number]> = [
    ['Taco de Pastor', 22, 8.5, 'Tacos al Carbón', 'Carne al pastor marinada al carbón con piña, cebolla y cilantro', '/images/pastor.jpg', 1],
    ['Taco de Arrachera', 38, 17, 'Tacos al Carbón', 'Corte de arrachera jugosa asada al carbón en tortilla taquera', '/images/arrachera.jpg', 2],
    ['Taco de Bistec', 26, 11, 'Tacos al Carbón', 'Bistec de res suave a la parrilla al carbón', '/images/bistec.jpg', 3],
    ['Taco de Chorizo Español', 28, 11.5, 'Tacos al Carbón', 'Chorizo español dorado al carbón con toque ahumado', '/images/chorizo.jpg', 4],
    ['Taco de Suadero', 22, 9, 'Tacos al Carbón', 'Suadero confitado y sellado en comal', '/images/bistec.jpg', 5],
    ['Taco Campechano', 30, 12.5, 'Tacos al Carbón', 'Mezcla perfecta de bistec y chorizo español al carbón', '/images/chorizo.jpg', 6],

    ['Gringa de Pastor', 58, 22, 'Especialidades', 'Tortilla de harina grande con queso fundido, pastor y piña', '/images/pastor.jpg', 10],
    ['Volcán de Arrachera', 48, 20, 'Especialidades', 'Tostada crujiente con queso gratinado y arrachera al carbón', '/images/arrachera.jpg', 11],
    ['Alambre Tagle', 145, 62, 'Especialidades', 'Arrachera, pastor, chorizo, morrón, cebolla y queso fundido (c/ tortillas)', '/images/arrachera.jpg', 12],
    ['Orden 5 Tacos Pastor', 100, 41, 'Especialidades', 'Promoción de 5 tacos de pastor con cebollitas asadas', '/images/pastor.jpg', 13],
    ['Parrillada Tagle (2 pers)', 260, 115, 'Especialidades', 'Arrachera, bistec, chorizo español, nopales, cebollitas y guacamole', '/images/bistec.jpg', 14],

    ['Quesadilla Sencilla', 30, 10, 'Antojitos', 'Tortilla hecha a mano con queso Oaxaca fundido', '/images/quesadilla.jpg', 20],
    ['Quesadilla con Carne', 48, 19, 'Antojitos', 'Queso Oaxaca fundido con pastor, bistec o chorizo', '/images/pastor.jpg', 21],
    ['Mulita de Arrachera', 55, 23, 'Antojitos', 'Doble tortilla con queso fundido y arrachera al carbón', '/images/arrachera.jpg', 22],
    ['Cebollitas Asadas', 28, 9, 'Extras', 'Orden de cebollitas cambray asadas al carbón con limón', '/images/cebollitas.jpg', 30],
    ['Guacamole con Totopos', 45, 16, 'Extras', 'Guacamole fresco preparado al momento', '/images/guacamole.jpg', 31],
    ['Frijoles Charros', 35, 12, 'Extras', 'Con chorizo español, tocino y cilantro', '/images/chorizo.jpg', 32],

    ['Agua de Horchata (500ml)', 25, 6, 'Bebidas', 'Agua fresca artesanal de horchata con canela', '/images/horchata.jpg', 40],
    ['Agua de Jamaica (500ml)', 25, 5.5, 'Bebidas', 'Agua fresca natural de flor de jamaica', '/images/jamaica.jpg', 41],
    ['Refresco de Vidrio', 28, 13, 'Bebidas', 'Coca-Cola, Sprite, Fanta o Mundet bien frío', '/images/refresco.jpg', 42],
    ['Cerveza Nacional', 42, 20, 'Bebidas', 'Corona, Victoria o Modelo 355ml', '/images/cerveza.jpg', 43],
  ];

  db.exec('BEGIN');
  try {
    for (const item of seed) {
      insert.run(...item);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seedSettings(db: DatabaseSync) {
  const defaults: Array<[string, string]> = [
    ['business_name', process.env.BUSINESS_NAME || 'Tacos Tagle Al Carbón'],
    ['tagline', process.env.BUSINESS_TAGLINE || 'Encendiendo el Antojo'],
    ['address', process.env.BUSINESS_ADDRESS || 'Corregidora, Querétaro'],
    ['phone', process.env.BUSINESS_PHONE || '5623831166'],
    ['printer_enabled', process.env.PRINTER_ENABLED || 'false'],
    ['printer_ip', process.env.PRINTER_IP || '192.168.1.100'],
    ['printer_port', process.env.PRINTER_PORT || '9100'],
    [
      'ticket_footer',
      process.env.TICKET_FOOTER || '¡Tu antojo merece estar aquí! Gracias por su preferencia.',
    ],
    ['daily_fixed_expenses', process.env.DAILY_FIXED_EXPENSES || '0'],
  ];

  const insert = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [key, value] of defaults) {
    insert.run(key, value);
  }
}

function seedUsers(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('admin', 'cashier')),
      pin TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const row = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (row.count > 0) {
    // Migrate any legacy plaintext PINs to scrypt hashes
    const existingUsers = db
      .prepare('SELECT id, pin FROM users')
      .all() as Array<{ id: number; pin: string }>;
    const updatePin = db.prepare('UPDATE users SET pin = ? WHERE id = ?');
    for (const u of existingUsers) {
      if (!u.pin.startsWith('scrypt$')) {
        updatePin.run(hashPin(u.pin), u.id);
      }
    }
    return;
  }

  const insert = db.prepare('INSERT INTO users (name, role, pin) VALUES (?, ?, ?)');
  const adminPin = process.env.INITIAL_ADMIN_PIN || '1234';
  const cashierPin = process.env.INITIAL_CASHIER_PIN || '0000';
  insert.run('Administrador', 'admin', hashPin(adminPin));
  insert.run('Cajero 1', 'cashier', hashPin(cashierPin));
}

export function getSettingsMap(db: DatabaseSync): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}
