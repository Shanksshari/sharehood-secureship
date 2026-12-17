const path = require('path');
const express = require('express');
const client = require('prom-client');
const { DatabaseSync } = require('node:sqlite'); // built-in SQLite, no native build needed

const SEED = [
  ['Atomic Habits + Deep Work (Hardcover)', 'Books', 'Aarav Sharma', 'Block A', 'Free Lend'],
  ['Arduino & Raspberry Pi 4 Starter Kit', 'Electronics', 'Rohan Kulkarni', 'Block C', 'Free Lend'],
  ['Philips Air Fryer (4.1L)', 'Household Appliances', 'Aarav Sharma', 'Block A', 'Free Lend'],
  ['Bosch Cordless Drill', 'Tools', 'Meera Rao', 'Block B', 'Rent'],
  ['Badminton Racket Set', 'Sports Equipment', 'Kiran Patil', 'Block D', 'Free Lend'],
];

function createApp(dbFile = process.env.DB_FILE || ':memory:') {
  const db = new DatabaseSync(dbFile);
  db.exec(`CREATE TABLE IF NOT EXISTS items(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL,
    category TEXT NOT NULL, owner TEXT NOT NULL, block TEXT, type TEXT DEFAULT 'Free Lend', status TEXT DEFAULT 'Available');
    CREATE TABLE IF NOT EXISTS loans(id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER, borrower TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP);`);
  if (db.prepare('SELECT COUNT(*) AS c FROM items').get().c === 0) {
    const ins = db.prepare('INSERT INTO items(title,category,owner,block,type) VALUES (?,?,?,?,?)');
    SEED.forEach((row) => ins.run(...row));
  }

  const register = new client.Registry();
  client.collectDefaultMetrics({ register });
  const reqs = new client.Counter({ name: 'http_requests_total', help: 'HTTP requests', labelNames: ['method', 'route', 'status'], registers: [register] });
  const lat = new client.Histogram({ name: 'http_request_duration_seconds', help: 'Request latency', labelNames: ['route'], buckets: [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2], registers: [register] });
  const borrows = new client.Counter({ name: 'sharehood_borrow_requests_total', help: 'Borrow requests made by neighbours', registers: [register] });

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json());
  app.use((req, res, next) => {
    const end = lat.startTimer();
    res.on('finish', () => {
      const route = req.route ? req.baseUrl + req.route.path : 'other';
      reqs.inc({ method: req.method, route, status: res.statusCode });
      end({ route });
    });
    next();
  });

  app.get('/api/health', (req, res) => {
    try {
      db.prepare('SELECT 1').get();
      res.json({ status: 'ok', service: 'smart-neighbourhood-sharing', database: 'connected', uptimeSeconds: Math.round(process.uptime()), timestamp: new Date().toISOString() });
    } catch {
      res.status(503).json({ status: 'error', database: 'disconnected' });
    }
  });

  app.get('/metrics', async (req, res) => {
    res.set('Content-Type', register.contentType);
    res.send(await register.metrics());
  });

  app.get('/api/items', (req, res) => {
    // BUG_MODE simulates a bad release so monitoring can catch it
    if (process.env.BUG_MODE === 'true' && Math.random() < 0.6) {
      return res.status(500).json({ error: 'Simulated failure (BUG_MODE)' });
    }
    const { category, q } = req.query;
    let sql = 'SELECT * FROM items WHERE 1=1';
    const args = [];
    if (category && category !== 'All') { sql += ' AND category = ?'; args.push(category); }
    if (q) { sql += ' AND (title LIKE ? OR owner LIKE ?)'; args.push(`%${q}%`, `%${q}%`); }
    res.json(db.prepare(sql + ' ORDER BY id DESC').all(...args));
  });

  app.post('/api/items', (req, res) => {
    const { title, category, owner = 'Aarav Sharma', block = 'Block A', type = 'Free Lend' } = req.body || {};
    if (!title || !category) return res.status(400).json({ error: 'title and category are required' });
    const r = db.prepare('INSERT INTO items(title,category,owner,block,type) VALUES (?,?,?,?,?)').run(title, category, owner, block, type);
    res.status(201).json({ id: Number(r.lastInsertRowid), title, category, owner, block, type, status: 'Available' });
  });

  app.post('/api/items/:id/borrow', (req, res) => {
    const item = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found' });
    if (item.status !== 'Available') return res.status(409).json({ error: 'Item is already borrowed' });
    db.prepare("UPDATE items SET status='Borrowed' WHERE id = ?").run(item.id);
    db.prepare('INSERT INTO loans(item_id,borrower) VALUES (?,?)').run(item.id, (req.body && req.body.borrower) || 'Neighbour');
    borrows.inc();
    res.json({ ...item, status: 'Borrowed' });
  });

  app.post('/api/items/:id/return', (req, res) => {
    const item = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
    if (!item) return res.status(404).json({ error: 'Item not found' });
    db.prepare("UPDATE items SET status='Available' WHERE id = ?").run(item.id);
    res.json({ ...item, status: 'Available' });
  });

  const pub = path.join(__dirname, 'public');
  app.use(express.static(pub));
  app.get('*', (req, res) => res.sendFile(path.join(pub, 'index.html'), (err) => err && res.status(404).end()));
  return app;
}

module.exports = { createApp };
