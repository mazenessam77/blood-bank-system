import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { pool, STATUS_SQL } from './db.js';

const app = express();
app.use(cors());
app.use(express.json());

// Behind the Cloudflare tunnel every request arrives from localhost, so the real
// visitor IP and country come from Cloudflare's headers.
app.use((req, res, next) => {
  if (req.path.startsWith('/assets/') || req.path === '/favicon.ico') return next();
  const start = Date.now();
  res.on('finish', () => {
    const entry = {
      t: new Date().toISOString(),
      ip: req.get('cf-connecting-ip') || req.ip,
      country: req.get('cf-ipcountry') || null,
      method: req.method,
      path: req.originalUrl,
      status: res.statusCode,
      ms: Date.now() - start,
      user: req.user?.email || res.locals.email || null,
      ua: req.get('user-agent') || '',
    };
    console.log('ACCESS ' + JSON.stringify(entry));
  });
  next();
});

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const STATUSES = ['Available', 'Expiring soon', 'Expired', 'Issued'];
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);

function auth(req, res, next) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    res.status(401).json({ error: 'Unauthorized' });
  }
}

// Every request reaches the app through Cloudflare -> Traefik -> nginx, so req.ip is the
// nginx pod for everyone. Cloudflare's header carries the real visitor; port 4000 is not
// reachable from the internet, so it can't be forged around the tunnel.
const clientIp = (req) => ipKeyGenerator(req.get('cf-connecting-ip') || req.ip);

// Only failed attempts count, so staff who sign in correctly are never locked out.
const loginLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: clientIp,
  validate: { xForwardedForHeader: false },
  message: { error: 'Too many failed login attempts. Try again in a minute.' },
});

const UNIT_SELECT = `
  SELECT u.id, u.unit_code, u.blood_type, u.received_date, u.expiration_date, u.issued_at,
         (u.expiration_date - CURRENT_DATE) AS days_left,
         ${STATUS_SQL} AS status
  FROM blood_units u`;

app.post('/api/auth/login', loginLimiter, wrap(async (req, res) => {
  const { email, password } = req.body ?? {};
  const { rows } = await pool.query('SELECT * FROM staff WHERE email = $1', [String(email || '').toLowerCase()]);
  const user = rows[0];
  res.locals.email = String(email || '').toLowerCase();
  if (!user || !(await bcrypt.compare(String(password || ''), user.password_hash))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const payload = { id: user.id, name: user.name, email: user.email };
  res.json({ token: jwt.sign(payload, JWT_SECRET, { expiresIn: '8h' }), user: payload });
}));

app.get('/api/auth/me', auth, (req, res) => res.json({ user: req.user }));

app.get('/api/dashboard', auth, wrap(async (_req, res) => {
  const { rows: units } = await pool.query(`${UNIT_SELECT} ORDER BY u.expiration_date`);
  const usable = (u) => u.status === 'Available' || u.status === 'Expiring soon';

  const byType = BLOOD_TYPES.map((type) => {
    const ofType = units.filter((u) => u.blood_type === type);
    return { type, total: ofType.length, available: ofType.filter(usable).length };
  });

  res.json({
    total: units.length,
    issued: units.filter((u) => u.status === 'Issued').length,
    available: units.filter(usable).length,
    expiringSoon: units.filter((u) => u.status === 'Expiring soon').length,
    expired: units.filter((u) => u.status === 'Expired').length,
    byType,
    alerts: units.filter((u) => u.status === 'Expired' || u.status === 'Expiring soon'),
  });
}));

app.get('/api/units', auth, wrap(async (req, res) => {
  const { type, status, q } = req.query;
  const where = [];
  const params = [];
  if (type && BLOOD_TYPES.includes(type)) {
    params.push(type);
    where.push(`u.blood_type = $${params.length}`);
  }
  if (status && STATUSES.includes(status)) {
    params.push(status);
    where.push(`(${STATUS_SQL}) = $${params.length}`);
  }
  if (q) {
    params.push(`%${q}%`);
    where.push(`u.unit_code ILIKE $${params.length}`);
  }
  const sql = `${UNIT_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY (u.issued_at IS NOT NULL), u.expiration_date`;
  const { rows } = await pool.query(sql, params);
  res.json(rows);
}));

app.post('/api/units', auth, wrap(async (req, res) => {
  const { blood_type, received_date, expiration_date } = req.body ?? {};
  if (!BLOOD_TYPES.includes(blood_type)) return res.status(400).json({ error: 'Invalid blood type' });
  if (!received_date || !expiration_date) return res.status(400).json({ error: 'Dates are required' });
  if (expiration_date <= received_date) {
    return res.status(400).json({ error: 'Expiration date must be after received date' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `WITH n AS (SELECT nextval('blood_units_id_seq') AS id)
       INSERT INTO blood_units (id, unit_code, blood_type, received_date, expiration_date)
       SELECT id, 'BU-' || lpad(id::text, 5, '0'), $1, $2, $3 FROM n
       RETURNING id`,
      [blood_type, received_date, expiration_date]
    );
    await client.query(
      `INSERT INTO transactions (unit_id, action, staff_id) VALUES ($1, 'Received', $2)`,
      [rows[0].id, req.user.id]
    );
    await client.query('COMMIT');
    const { rows: unit } = await pool.query(`${UNIT_SELECT} WHERE u.id = $1`, [rows[0].id]);
    res.status(201).json(unit[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

app.post('/api/units/:id/issue', auth, wrap(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT u.*, ${STATUS_SQL} AS status FROM blood_units u WHERE u.id = $1 FOR UPDATE`,
      [req.params.id]
    );
    const unit = rows[0];
    if (!unit) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Unit not found' });
    }
    if (unit.status === 'Issued' || unit.status === 'Expired') {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: `Unit is ${unit.status.toLowerCase()} and cannot be issued` });
    }
    await client.query('UPDATE blood_units SET issued_at = now() WHERE id = $1', [unit.id]);
    await client.query(
      `INSERT INTO transactions (unit_id, action, staff_id) VALUES ($1, 'Issued', $2)`,
      [unit.id, req.user.id]
    );
    await client.query('COMMIT');
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

app.get('/api/transactions', auth, wrap(async (_req, res) => {
  const { rows } = await pool.query(`
    SELECT t.id, t.action, t.created_at, u.unit_code, u.blood_type, s.name AS staff_name
    FROM transactions t
    JOIN blood_units u ON u.id = t.unit_id
    LEFT JOIN staff s ON s.id = t.staff_id
    ORDER BY t.created_at DESC, t.id DESC`);
  res.json(rows);
}));

const clientDist = process.env.CLIENT_DIST || fileURLToPath(new URL('../../client/dist', import.meta.url));
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: 'Server error' });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log(`API running on http://localhost:${port}`));
