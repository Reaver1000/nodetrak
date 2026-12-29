import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import Database from 'better-sqlite3';
import crypto from 'crypto';

// Self-contained test app - uses in-memory SQLite, no Vite, no file I/O.
function buildTestApp() {
  const db = new Database(':memory:');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE users (email TEXT PRIMARY KEY, role TEXT NOT NULL DEFAULT 'employee', name TEXT);
    CREATE TABLE sessions (id TEXT PRIMARY KEY, email TEXT NOT NULL, expires_at INTEGER NOT NULL);
    CREATE TABLE factories (id TEXT PRIMARY KEY, name TEXT NOT NULL);
    CREATE TABLE areas (id TEXT PRIMARY KEY, name TEXT NOT NULL, factory_id TEXT NOT NULL, FOREIGN KEY (factory_id) REFERENCES factories(id));
    CREATE TABLE machines (id TEXT PRIMARY KEY, name TEXT NOT NULL, area_id TEXT NOT NULL, retired INTEGER NOT NULL DEFAULT 0, FOREIGN KEY (area_id) REFERENCES areas(id));
    CREATE TABLE parts (id TEXT PRIMARY KEY, name TEXT NOT NULL, machine_id TEXT NOT NULL);
    CREATE TABLE logs (id INTEGER PRIMARY KEY AUTOINCREMENT, log_type TEXT NOT NULL DEFAULT 'failure', factory_id TEXT NOT NULL, area_id TEXT NOT NULL, machine_id TEXT NOT NULL, part_id TEXT, issue_type TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', timestamp INTEGER NOT NULL);
  `);

  db.prepare("INSERT INTO users (email, role, name) VALUES ('manager@test.com', 'manager', 'Test Manager')").run();
  db.prepare("INSERT INTO users (email, role, name) VALUES ('employee@test.com', 'employee', 'Test Employee')").run();
  db.prepare("INSERT INTO factories (id, name) VALUES ('F-01', 'Test Factory')").run();
  db.prepare("INSERT INTO areas (id, name, factory_id) VALUES ('A-01', 'Line 1', 'F-01')").run();
  db.prepare("INSERT INTO machines (id, name, area_id) VALUES ('M-01', 'Conveyor', 'A-01')").run();

  const SESSION_TTL = 8 * 60 * 60 * 1000;

  function genId() {
    const b = new Uint8Array(32);
    crypto.getRandomValues(b);
    return Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
  }

  function createSession(email: string) {
    const id = genId();
    db.prepare('INSERT INTO sessions (id, email, expires_at) VALUES (?, ?, ?)').run(id, email, Date.now() + SESSION_TTL);
    return id;
  }

  function getSession(id: string) {
    return db.prepare(`
      SELECT u.email, u.name, u.role FROM sessions s
      JOIN users u ON s.email = u.email
      WHERE s.id = ? AND s.expires_at > ?
    `).get(id, Date.now()) as any;
  }

  // Mirrors pruneExpiredSessions in src/auth.ts
  function pruneExpiredSessions(now: number = Date.now()) {
    return db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now).changes;
  }

  const app = express();
  app.use(express.json());
  app.use(cookieParser());

  // Dev login (mirrors auth.ts handleDevLogin - no CLIENT_ID check needed in test)
  app.post('/api/auth/dev-login', (req, res) => {
    const { role } = req.body;
    const email = role === 'manager' ? 'manager@test.com' : 'employee@test.com';
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
    if (!user) return res.status(403).json({ error: 'User not found' });
    const sessionId = createSession(email);
    res.cookie('session', sessionId, { httpOnly: true, sameSite: 'lax', maxAge: SESSION_TTL });
    res.json({ email: user.email, name: user.name, role: user.role });
  });

  app.post('/api/auth/logout', (req, res) => {
    const sid = req.cookies?.session;
    if (sid) db.prepare('DELETE FROM sessions WHERE id = ?').run(sid);
    res.clearCookie('session');
    res.json({ status: 'ok' });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = getSession(req.cookies?.session);
    if (!user) return res.status(401).json({ error: 'Not authenticated' });
    res.json({ email: user.email, name: user.name, role: user.role });
  });

  function requireAuth(req: any, res: any, next: any) {
    const user = getSession(req.cookies?.session);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    req.user = user;
    next();
  }

  app.post('/api/logs/sync', requireAuth, (req, res) => {
    const incoming = req.body;
    if (!Array.isArray(incoming)) return res.status(400).json({ error: 'Expected array' });
    const insert = db.prepare(`INSERT INTO logs (log_type, factory_id, area_id, machine_id, part_id, issue_type, description, timestamp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    const insertAll = db.transaction((entries: any[]) => {
      for (const e of entries) insert.run(e.logType ?? 'failure', e.factoryId, e.areaId, e.machineId, e.partId ?? null, e.issueType, e.description ?? '', e.timestamp);
    });
    insertAll(incoming);
    res.status(201).json({ status: 'ok', count: incoming.length });
  });

  app.get('/api/logs', requireAuth, (_req, res) => {
    const rows = db.prepare('SELECT * FROM logs ORDER BY timestamp DESC').all() as any[];
    res.json(rows.map(r => ({ logType: r.log_type, factoryId: r.factory_id, areaId: r.area_id, machineId: r.machine_id, issueType: r.issue_type, description: r.description, timestamp: r.timestamp })));
  });

  return { app, db, createSession, pruneExpiredSessions };
}

describe('Auth endpoints', () => {
  const { app } = buildTestApp();

  it('POST /api/auth/dev-login returns user data and HTTP-only session cookie', async () => {
    const res = await request(app)
      .post('/api/auth/dev-login')
      .send({ role: 'manager' });

    expect(res.status).toBe(200);
    expect(res.body.role).toBe('manager');
    expect(res.body.email).toBe('manager@test.com');

    const cookie = res.headers['set-cookie']?.[0] ?? '';
    expect(cookie).toMatch(/session=/);
    expect(cookie).toMatch(/HttpOnly/i);
  });

  it('GET /api/auth/me returns 401 with no session', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('GET /api/auth/me returns user data with valid session', async () => {
    const login = await request(app)
      .post('/api/auth/dev-login')
      .send({ role: 'employee' });

    const cookie = login.headers['set-cookie'][0];

    const me = await request(app)
      .get('/api/auth/me')
      .set('Cookie', cookie);

    expect(me.status).toBe(200);
    expect(me.body.role).toBe('employee');
  });

  it('POST /api/auth/logout clears the cookie', async () => {
    const login = await request(app)
      .post('/api/auth/dev-login')
      .send({ role: 'employee' });
    const cookie = login.headers['set-cookie'][0];

    await request(app).post('/api/auth/logout').set('Cookie', cookie);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Cookie', cookie);
    expect(me.status).toBe(401);
  });
});

describe('Session expiry and housekeeping', () => {
  const { app, db, pruneExpiredSessions } = buildTestApp();

  it('rejects an expired session at lookup', async () => {
    // Insert a session whose expiry is already in the past
    db.prepare('INSERT INTO sessions (id, email, expires_at) VALUES (?, ?, ?)')
      .run('expired-session-id', 'employee@test.com', Date.now() - 1000);

    const me = await request(app)
      .get('/api/auth/me')
      .set('Cookie', 'session=expired-session-id');
    expect(me.status).toBe(401);
  });

  it('prune removes expired session rows and preserves valid ones', async () => {
    const now = Date.now();
    db.prepare('INSERT INTO sessions (id, email, expires_at) VALUES (?, ?, ?)')
      .run('stale-1', 'employee@test.com', now - 60_000);
    db.prepare('INSERT INTO sessions (id, email, expires_at) VALUES (?, ?, ?)')
      .run('valid-1', 'manager@test.com', now + 60_000);

    const removed = pruneExpiredSessions(now);
    expect(removed).toBeGreaterThanOrEqual(1);

    const remaining = db.prepare('SELECT id FROM sessions').all().map((r: any) => r.id);
    expect(remaining).not.toContain('stale-1');
    expect(remaining).toContain('valid-1');
  });
});

describe('Sync endpoint', () => {
  const { app } = buildTestApp();
  let sessionCookie: string;

  beforeAll(async () => {
    const res = await request(app).post('/api/auth/dev-login').send({ role: 'employee' });
    sessionCookie = res.headers['set-cookie'][0];
  });

  it('POST /api/logs/sync rejects unauthenticated requests', async () => {
    const res = await request(app).post('/api/logs/sync').send([]);
    expect(res.status).toBe(401);
  });

  it('POST /api/logs/sync rejects non-array body', async () => {
    const res = await request(app)
      .post('/api/logs/sync')
      .set('Cookie', sessionCookie)
      .send({ bad: true });
    expect(res.status).toBe(400);
  });

  it('POST /api/logs/sync accepts an empty array', async () => {
    const res = await request(app)
      .post('/api/logs/sync')
      .set('Cookie', sessionCookie)
      .send([]);
    expect(res.status).toBe(201);
    expect(res.body.count).toBe(0);
  });

  it('POST /api/logs/sync stores logs and GET /api/logs returns them', async () => {
    const payload = [
      { logType: 'failure', factoryId: 'F-01', areaId: 'A-01', machineId: 'M-01', issueType: 'mechanical', description: 'Belt slipping', timestamp: 1000 },
      { logType: 'resolution', factoryId: 'F-01', areaId: 'A-01', machineId: 'M-01', issueType: 'resolution', description: '', timestamp: 2000 },
    ];

    const sync = await request(app)
      .post('/api/logs/sync')
      .set('Cookie', sessionCookie)
      .send(payload);
    expect(sync.status).toBe(201);
    expect(sync.body.count).toBe(2);

    const logs = await request(app)
      .get('/api/logs')
      .set('Cookie', sessionCookie);
    expect(logs.status).toBe(200);
    expect(logs.body.length).toBeGreaterThanOrEqual(2);
  });
});
