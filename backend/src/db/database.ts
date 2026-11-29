import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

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

  seedProducts(db);
  seedSettings(db);
  seedUsers(db);

  return db;
}

function seedProducts(db: DatabaseSync) {
  const row = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (row.count > 0) return;

  const insert = db.prepare(`
    INSERT INTO products (name, price, category, description, available, image_url, sort_order)
    VALUES (?, ?, ?, ?, 1, ?, ?)
  `);

  const seed: Array<[string, number, string, string, string, number]> = [
    ['Taco de Pastor', 22, 'Tacos al Carbón', 'Carne al pastor marinada al carbón con piña, cebolla y cilantro', '/images/pastor.jpg', 1],
    ['Taco de Arrachera', 38, 'Tacos al Carbón', 'Corte de arrachera jugosa asada al carbón en tortilla taquera', '/images/arrachera.jpg', 2],
    ['Taco de Bistec', 26, 'Tacos al Carbón', 'Bistec de res suave a la parrilla al carbón', '/images/bistec.jpg', 3],
    ['Taco de Chorizo Español', 28, 'Tacos al Carbón', 'Chorizo español dorado al carbón con toque ahumado', '/images/chorizo.jpg', 4],
    ['Taco de Suadero', 22, 'Tacos al Carbón', 'Suadero confitado y sellado en comal', '/images/bistec.jpg', 5],
    ['Taco Campechano', 30, 'Tacos al Carbón', 'Mezcla perfecta de bistec y chorizo español al carbón', '/images/chorizo.jpg', 6],

    ['Gringa de Pastor', 58, 'Especialidades', 'Tortilla de harina grande con queso fundido, pastor y piña', '/images/pastor.jpg', 10],
    ['Volcán de Arrachera', 48, 'Especialidades', 'Tostada crujiente con queso gratinado y arrachera al carbón', '/images/arrachera.jpg', 11],
    ['Alambre Tagle', 145, 'Especialidades', 'Arrachera, pastor, chorizo, morrón, cebolla y queso fundido (c/ tortillas)', '/images/arrachera.jpg', 12],
    ['Orden 5 Tacos Pastor', 100, 'Especialidades', 'Promoción de 5 tacos de pastor con cebollitas asadas', '/images/pastor.jpg', 13],
    ['Parrillada Tagle (2 pers)', 260, 'Especialidades', 'Arrachera, bistec, chorizo español, nopales, cebollitas y guacamole', '/images/bistec.jpg', 14],

    ['Quesadilla Sencilla', 30, 'Antojitos', 'Tortilla hecha a mano con queso Oaxaca fundido', '', 20],
    ['Quesadilla con Carne', 48, 'Antojitos', 'Queso Oaxaca fundido con pastor, bistec o chorizo', '/images/pastor.jpg', 21],
    ['Mulita de Arrachera', 55, 'Antojitos', 'Doble tortilla con queso fundido y arrachera al carbón', '/images/arrachera.jpg', 22],
    ['Cebollitas Asadas', 28, 'Extras', 'Orden de cebollitas cambray asadas al carbón con limón', '', 30],
    ['Guacamole con Totopos', 45, 'Extras', 'Guacamole fresco preparado al momento', '', 31],
    ['Frijoles Charros', 35, 'Extras', 'Con chorizo español, tocino y cilantro', '/images/chorizo.jpg', 32],

    ['Agua de Horchata (500ml)', 25, 'Bebidas', 'Agua fresca artesanal de horchata con canela', '', 40],
    ['Agua de Jamaica (500ml)', 25, 'Bebidas', 'Agua fresca natural de flor de jamaica', '', 41],
    ['Refresco de Vidrio', 28, 'Bebidas', 'Coca-Cola, Sprite, Fanta o Mundet bien frío', '', 42],
    ['Cerveza Nacional', 42, 'Bebidas', 'Corona, Victoria o Modelo 355ml', '', 43],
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
    ['business_name', 'Tacos Tagle Al Carbón'],
    ['tagline', 'Encendiendo el Antojo'],
    ['address', 'Corregidora, Querétaro'],
    ['phone', '5623831166'],
    ['printer_enabled', 'false'],
    ['printer_ip', '192.168.1.100'],
    ['printer_port', '9100'],
    ['ticket_footer', '¡Tu antojo merece estar aquí! Gracias por su preferencia.'],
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
  if (row.count > 0) return;

  const insert = db.prepare('INSERT INTO users (name, role, pin) VALUES (?, ?, ?)');
  insert.run('Administrador', 'admin', '1234');
  insert.run('Cajero 1', 'cashier', '0000');
}

export function getSettingsMap(db: DatabaseSync): Record<string, string> {
  const rows = db.prepare('SELECT key, value FROM settings').all() as Array<{ key: string; value: string }>;
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}
