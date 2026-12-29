import { describe, it, expect, afterAll, vi } from 'vitest';
import request from 'supertest';
import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * These tests exercise the REAL requireAuth / requireManager middleware by
 * importing src/auth.ts, rather than a re-implementation of it.
 *
 * tests/integration/server.test.ts builds its own Express app with its own copy
 * of the middleware, so it cannot detect a regression in the shipped code. This
 * file closes that gap for the authentication boundary specifically - the part
 * where a defect is most costly.
 *
 * Because the bypass decision is made once at module load from the environment,
 * each case resets the module registry and re-imports under a different
 * environment. DB_PATH is redirected to a throwaway file so importing the module
 * (which runs its DDL on import) never touches the real nodetrak.db.
 */

const TMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'nodetrak-authtest-'));
const ORIGINAL_ENV = { ...process.env };
let dbCounter = 0;

async function loadAuth(opts: { clientId?: string; nodeEnv?: string }) {
  vi.resetModules();
  process.env.DB_PATH = path.join(TMP_DIR, `auth-${dbCounter++}.db`);

  if (opts.clientId === undefined) {
    delete process.env.GOOGLE_CLIENT_ID;
  } else {
    process.env.GOOGLE_CLIENT_ID = opts.clientId;
  }
  process.env.NODE_ENV = opts.nodeEnv ?? 'test';

  return import('../../src/auth');
}

/**
 * sessions.email is a foreign key onto users(email), so a session cannot exist
 * for an account that is not on the allow-list. Seed the row first.
 * Must be called after loadAuth so it resolves the same module instance.
 */
async function seedUser(email: string, role: string, name: string) {
  const { default: db } = await import('../../src/db');
  db.prepare('INSERT OR IGNORE INTO users (email, role, name) VALUES (?, ?, ?)').run(email, role, name);
}

/** Minimal app that reports which identity the middleware attached, if any. */
function buildProbeApp(middleware: express.RequestHandler) {
  const app = express();
  app.use(cookieParser());
  app.get('/probe', middleware, (req, res) => {
    res.json({ actor: (req as any).user?.email ?? null });
  });
  return app;
}

afterAll(() => {
  process.env = { ...ORIGINAL_ENV };
  try {
    fs.rmSync(TMP_DIR, { recursive: true, force: true });
  } catch {
    // SQLite may still hold handles on Windows; the OS will reclaim the temp dir.
  }
});

describe('production safety', () => {
  it('refuses to load in production when GOOGLE_CLIENT_ID is not set', async () => {
    await expect(loadAuth({ clientId: undefined, nodeEnv: 'production' })).rejects.toThrow(
      /GOOGLE_CLIENT_ID must be set when NODE_ENV=production/,
    );
  });

  it('does not enable the dev bypass in production even with a client ID absent from requests', async () => {
    const auth = await loadAuth({ clientId: 'real-client-id.apps.googleusercontent.com', nodeEnv: 'production' });
    expect(auth.DEV_AUTH_BYPASS).toBe(false);
  });

  it('rejects an unauthenticated request when OAuth is configured', async () => {
    const auth = await loadAuth({ clientId: 'real-client-id.apps.googleusercontent.com', nodeEnv: 'production' });
    const res = await request(buildProbeApp(auth.requireAuth)).get('/probe');
    expect(res.status).toBe(401);
  });

  it('rejects an unauthenticated manager request when OAuth is configured', async () => {
    const auth = await loadAuth({ clientId: 'real-client-id.apps.googleusercontent.com', nodeEnv: 'production' });
    const res = await request(buildProbeApp(auth.requireManager)).get('/probe');
    expect(res.status).toBe(401);
  });
});

describe('development bypass', () => {
  it('is enabled only when there is no client ID and the environment is not production', async () => {
    const auth = await loadAuth({ clientId: undefined, nodeEnv: 'development' });
    expect(auth.DEV_AUTH_BYPASS).toBe(true);
  });

  it('attaches a named identity rather than leaving req.user undefined', async () => {
    // Regression test. The bypass previously called next() without setting
    // req.user, so route handlers fell back to the literal string 'dev'. That
    // made the "you cannot remove your own account" guards compare against a
    // value no real account could hold, and attributed every audit row to the
    // same placeholder.
    const auth = await loadAuth({ clientId: undefined, nodeEnv: 'development' });
    const res = await request(buildProbeApp(auth.requireAuth)).get('/probe');
    expect(res.status).toBe(200);
    expect(res.body.actor).toBe('dev@localhost');
  });

  it('refuses dev login when the bypass is disabled', async () => {
    const auth = await loadAuth({ clientId: 'real-client-id.apps.googleusercontent.com', nodeEnv: 'production' });
    const app = express();
    app.use(express.json());
    app.use(cookieParser());
    app.post('/dev-login', auth.handleDevLogin);

    const res = await request(app).post('/dev-login').send({ role: 'manager' });
    expect(res.status).toBe(403);
  });
});

describe('role enforcement against real sessions', () => {
  it('grants a manager session access to a manager-only route', async () => {
    const auth = await loadAuth({ clientId: 'real-client-id.apps.googleusercontent.com', nodeEnv: 'test' });
    await seedUser('boss@example.com', 'manager', 'Boss');
    const sessionId = auth.createSession(
      { email: 'boss@example.com', name: 'Boss', role: 'manager' },
      false,
    );

    const res = await request(buildProbeApp(auth.requireManager))
      .get('/probe')
      .set('Cookie', `session=${sessionId}`);

    expect(res.status).toBe(200);
    expect(res.body.actor).toBe('boss@example.com');
  });

  it('denies an employee session access to a manager-only route', async () => {
    const auth = await loadAuth({ clientId: 'real-client-id.apps.googleusercontent.com', nodeEnv: 'test' });
    await seedUser('worker@example.com', 'employee', 'Worker');
    const sessionId = auth.createSession(
      { email: 'worker@example.com', name: 'Worker', role: 'employee' },
      false,
    );

    const res = await request(buildProbeApp(auth.requireManager))
      .get('/probe')
      .set('Cookie', `session=${sessionId}`);

    expect(res.status).toBe(403);
  });

  it('grants an employee session access to a general authenticated route', async () => {
    const auth = await loadAuth({ clientId: 'real-client-id.apps.googleusercontent.com', nodeEnv: 'test' });
    await seedUser('worker@example.com', 'employee', 'Worker');
    const sessionId = auth.createSession(
      { email: 'worker@example.com', name: 'Worker', role: 'employee' },
      false,
    );

    const res = await request(buildProbeApp(auth.requireAuth))
      .get('/probe')
      .set('Cookie', `session=${sessionId}`);

    expect(res.status).toBe(200);
    expect(res.body.actor).toBe('worker@example.com');
  });

  it('rejects a session cookie that does not correspond to a stored session', async () => {
    const auth = await loadAuth({ clientId: 'real-client-id.apps.googleusercontent.com', nodeEnv: 'test' });
    const res = await request(buildProbeApp(auth.requireAuth))
      .get('/probe')
      .set('Cookie', 'session=not-a-real-session-id');
    expect(res.status).toBe(401);
  });
});
