import { createRemoteJWKSet, jwtVerify } from 'jose';
import { Request, Response, NextFunction } from 'express';
import db from './db.js';

// Google's public key endpoint for verifying ID tokens
const GOOGLE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/oauth2/v3/certs')
);

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

// Fail fast rather than serving an open API. Without this guard, a production
// deploy with a missing or misspelled GOOGLE_CLIENT_ID would silently bypass
// requireAuth/requireManager on every route.
if (IS_PRODUCTION && !CLIENT_ID) {
  throw new Error(
    'GOOGLE_CLIENT_ID must be set when NODE_ENV=production. Refusing to start: ' +
    'without it the authentication middleware would be bypassed on every route.'
  );
}

// The development convenience that lets the app run without Google credentials.
// Gated on the environment as well as the absence of a client ID, so a deployed
// instance can never reach it.
export const DEV_AUTH_BYPASS = !CLIENT_ID && !IS_PRODUCTION;

// A named identity for bypassed requests. Previously the bypass called next()
// without setting req.user, so downstream handlers fell back to the literal
// string 'dev' - which made the "you cannot remove yourself" guards compare
// against a value no real account could hold, and attributed every audit row to
// the same placeholder.
const DEV_USER: AuthUser = {
  email: 'dev@localhost',
  name: 'Development User',
  role: 'manager',
};

// Users table - stores authorised emails and their role
// This is the ONLY place user identity exists. It is never joined to the logs table.
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    email TEXT PRIMARY KEY,
    role TEXT NOT NULL DEFAULT 'employee',
    name TEXT
  );

  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    FOREIGN KEY (email) REFERENCES users(email) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS user_audit (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    target_email TEXT NOT NULL,
    performed_by TEXT NOT NULL,
    timestamp INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pending_removals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    target_email TEXT NOT NULL,
    requested_by TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    requested_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending'
  );
`);

export interface AuthUser {
  email: string;
  name: string;
  role: 'employee' | 'manager' | 'owner';
}

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;        // 8 hours (default)
const SESSION_TTL_LONG_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (remember me)

function generateSessionId(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

// Exported so the authentication boundary can be tested against the real
// implementation rather than a re-implementation of it.
export function createSession(user: AuthUser, rememberMe = false): string {
  const id = generateSessionId();
  const ttl = rememberMe ? SESSION_TTL_LONG_MS : SESSION_TTL_MS;
  db.prepare('INSERT INTO sessions (id, email, expires_at) VALUES (?, ?, ?)').run(
    id, user.email, Date.now() + ttl
  );
  return id;
}

export function logUserAction(action: string, targetEmail: string, performedBy: string) {
  db.prepare('INSERT INTO user_audit (action, target_email, performed_by, timestamp) VALUES (?, ?, ?, ?)').run(
    action, targetEmail, performedBy, Date.now()
  );
}

export function getSession(id: string): AuthUser | null {
  const row = db.prepare(`
    SELECT u.email, u.name, u.role
    FROM sessions s JOIN users u ON s.email = u.email
    WHERE s.id = ? AND s.expires_at > ?
  `).get(id, Date.now()) as any;
  if (!row) return null;
  return { email: row.email, name: row.name, role: row.role };
}

function deleteSession(id: string): void {
  db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
}

// Housekeeping: remove expired session rows so the table does not grow unbounded.
// Expired sessions are already rejected at lookup (getSession checks expires_at);
// this prune is hygiene, not a security control.
export function pruneExpiredSessions(now: number = Date.now()): number {
  const result = db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
  return result.changes;
}

// Run the cleanup once at startup, then hourly. unref() so the timer never
// keeps the process alive on its own (e.g. during tests).
const SESSION_PRUNE_INTERVAL_MS = 60 * 60 * 1000;
pruneExpiredSessions();
const pruneTimer = setInterval(() => {
  const removed = pruneExpiredSessions();
  if (removed > 0) {
    console.log(`Session cleanup: removed ${removed} expired session(s).`);
  }
}, SESSION_PRUNE_INTERVAL_MS);
pruneTimer.unref?.();

// Google treats @gmail.com and @googlemail.com as the same account but reports
// whichever is the account's primary address in the ID token. Normalising here
// makes the allow-list lookup and the bootstrap comparison robust to that, and
// to case differences, so a participant added as "Name@Gmail.com" still matches.
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase().replace(/@googlemail\.com$/, '@gmail.com');
}

// Verify a Google ID token and return the user's email and name
async function verifyGoogleToken(idToken: string): Promise<{ email: string; name: string }> {
  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience: CLIENT_ID,
  });

  const email = payload.email as string;
  const name = (payload.name as string) || email;

  if (!payload.email_verified) {
    throw new Error('Email not verified by Google');
  }

  return { email: normalizeEmail(email), name };
}

// POST /api/auth/google - exchange a Google ID token for a session
export async function handleGoogleLogin(req: Request, res: Response) {
  const { idToken, rememberMe = false } = req.body;

  if (!idToken) {
    return res.status(400).json({ error: 'Missing idToken' });
  }

  if (!CLIENT_ID) {
    return res.status(500).json({ error: 'Google OAuth not configured on server' });
  }

  try {
    const { email, name } = await verifyGoogleToken(idToken);

    // Bootstrap the first manager into an empty allow-list.
    //
    // Unconditionally promoting whoever signs in first is safe on a laptop and
    // unsafe on a public URL, where it hands the manager role to whoever finds
    // the instance first. In production the account must therefore be named in
    // advance via BOOTSTRAP_MANAGER_EMAIL; outside production any first user is
    // accepted, which keeps local development frictionless.
    const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
    if (userCount.count === 0) {
      const nominated = normalizeEmail(process.env.BOOTSTRAP_MANAGER_EMAIL || '');
      const permitted = nominated ? email === nominated : !IS_PRODUCTION;

      if (permitted) {
        db.prepare('INSERT INTO users (email, role, name) VALUES (?, ?, ?)').run(email, 'manager', name);
        logUserAction('bootstrap', email, 'system');
        console.log(`Bootstrap: ${email} registered as first manager.`);
      } else {
        console.warn(
          `Bootstrap refused for ${email}: the allow-list is empty and this ` +
          `account is not the nominated BOOTSTRAP_MANAGER_EMAIL.`,
        );
      }
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;

    if (!user) {
      return res.status(403).json({ error: 'Your account is not authorised to use this application.' });
    }

    const sessionId = createSession({ email, name, role: user.role }, !!rememberMe);
    const ttl = rememberMe ? SESSION_TTL_LONG_MS : SESSION_TTL_MS;

    res.cookie('session', sessionId, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: ttl,
      secure: process.env.NODE_ENV === 'production',
    });

    db.prepare('UPDATE users SET name = ? WHERE email = ?').run(name, email);
    res.json({ email, name, role: user.role });
  } catch (err: any) {
    console.error('Auth failed:', err.message);
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// POST /api/auth/logout
export function handleLogout(req: Request, res: Response) {
  const sessionId = req.cookies?.session;
  if (sessionId) {
    deleteSession(sessionId);
  }
  res.clearCookie('session');
  res.json({ status: 'ok' });
}

// GET /api/auth/me - check current session
export function handleMe(req: Request, res: Response) {
  const sessionId = req.cookies?.session;
  const user = sessionId ? getSession(sessionId) : null;

  if (!user) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  res.json({ email: user.email, name: user.name, role: user.role });
}

// DEV MODE: bypass Google OAuth for local development.
// Gated on the same condition as the middleware bypass, so it is unavailable
// both when Google OAuth is configured and whenever NODE_ENV=production.
export function handleDevLogin(req: Request, res: Response) {
  if (!DEV_AUTH_BYPASS) {
    return res.status(403).json({ error: 'Dev login is not available in this environment' });
  }

  const { role, rememberMe = false } = req.body;
  const email = role === 'manager' ? 'admin@example.com' : 'employee@example.com';
  const name = role === 'manager' ? 'Dev Manager' : 'Dev Employee';

  db.prepare('INSERT OR IGNORE INTO users (email, role, name) VALUES (?, ?, ?)').run(email, role || 'employee', name);

  const sessionId = createSession({ email, name, role: role || 'employee' }, !!rememberMe);
  const ttl = rememberMe ? SESSION_TTL_LONG_MS : SESSION_TTL_MS;

  res.cookie('session', sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge: ttl,
  });

  res.json({ email, name, role: role || 'employee' });
}

// Resolve the session cookie to a user, or null if there is no valid session.
function resolveUser(req: Request): AuthUser | null {
  const sessionId = req.cookies?.session;
  return sessionId ? getSession(sessionId) : null;
}

// Middleware: require authentication (any role)
export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const user = resolveUser(req);

  if (user) {
    (req as any).user = user;
    return next();
  }

  // Development convenience only. DEV_AUTH_BYPASS is false whenever
  // NODE_ENV=production, and the module refuses to load in production without a
  // client ID, so this branch is unreachable from a deployed instance.
  if (DEV_AUTH_BYPASS) {
    (req as any).user = DEV_USER;
    return next();
  }

  return res.status(401).json({ error: 'Authentication required' });
}

// Middleware: require manager role
export function requireManager(req: Request, res: Response, next: NextFunction) {
  const user = resolveUser(req);

  if (user) {
    if (user.role !== 'manager') {
      return res.status(403).json({ error: 'Manager access required' });
    }
    (req as any).user = user;
    return next();
  }

  if (DEV_AUTH_BYPASS) {
    (req as any).user = DEV_USER;
    return next();
  }

  return res.status(401).json({ error: 'Authentication required' });
}
