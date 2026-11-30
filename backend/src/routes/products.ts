import { Router } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { requireAdmin } from '../middleware/auth.js';

export function productRoutes(db: DatabaseSync) {
  const router = Router();
  const adminOnly = requireAdmin(db);

  router.get('/', (_req, res) => {
    const rows = db
      .prepare('SELECT * FROM products ORDER BY sort_order ASC, id ASC')
      .all();
    res.json(rows);
  });

  router.post('/', adminOnly, (req, res) => {
    const {
      name,
      price,
      cost = 0,
      category = 'Tacos al Carbón',
      description = '',
      available = 1,
      image_url = '',
      track_stock = 0,
      stock = 0,
      sort_order = 50,
    } = req.body;

    if (!name || typeof price !== 'number' || price < 0) {
      res.status(400).json({ error: 'Nombre y precio válido son requeridos' });
      return;
    }

    const result = db
      .prepare(
        `INSERT INTO products (name, price, cost, category, description, available, image_url, track_stock, stock, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name.trim(),
        price,
        Number(cost || 0),
        category,
        description,
        available ? 1 : 0,
        image_url,
        track_stock ? 1 : 0,
        stock,
        sort_order
      );

    const created = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(created);
  });

  router.put('/:id', adminOnly, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }

    const {
      name = existing.name,
      price = existing.price,
      cost = existing.cost ?? 0,
      category = existing.category,
      description = existing.description,
      available = existing.available,
      image_url = existing.image_url,
      track_stock = existing.track_stock,
      stock = existing.stock,
      sort_order = existing.sort_order,
    } = req.body;

    db.prepare(
      `UPDATE products
       SET name = ?, price = ?, cost = ?, category = ?, description = ?, available = ?, image_url = ?, track_stock = ?, stock = ?, sort_order = ?
       WHERE id = ?`
    ).run(
      String(name).trim(),
      Number(price),
      Number(cost || 0),
      String(category),
      String(description),
      available ? 1 : 0,
      String(image_url),
      track_stock ? 1 : 0,
      Number(stock),
      Number(sort_order),
      id
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    res.json(updated);
  });

  router.patch('/:id/toggle', adminOnly, (req, res) => {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT available FROM products WHERE id = ?').get(id) as { available: number } | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Producto no encontrado' });
      return;
    }
    const next = existing.available ? 0 : 1;
    db.prepare('UPDATE products SET available = ? WHERE id = ?').run(next, id);
    res.json({ id, available: next });
  });

  router.delete('/:id', adminOnly, (req, res) => {
    const id = Number(req.params.id);
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ deleted: true, id });
  });

  return router;
}
