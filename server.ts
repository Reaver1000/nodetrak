import express from "express";
import cookieParser from "cookie-parser";
import { createServer as createViteServer } from "vite";
import rateLimit from "express-rate-limit";
import db from "./src/db.js";
import {
  handleGoogleLogin, handleDevLogin, handleLogout, handleMe,
  requireAuth, requireManager, logUserAction, normalizeEmail,
} from "./src/auth.js";
import { openFailures } from "./src/lib/pairLogs.js";
import { cleanStockItemInput, cleanCountInput, cleanWalkRequest, cleanText, parseCsv } from "./src/lib/inventory.js";

const syncLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: 'Too many sync requests, please try again in a minute.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Types for the factory hierarchy (returned as nested JSON to the client)
interface PartRow { id: string; name: string; machine_id: string; }
interface MachineRow { id: string; name: string; area_id: string; retired: number; }
interface AreaRow { id: string; name: string; factory_id: string; }
interface FactoryRow { id: string; name: string; terminology: string | null; issue_types: string | null; }

// Build the nested factory structure from flat tables
function getFactoryHierarchy() {
  const factories = db.prepare('SELECT * FROM factories').all() as FactoryRow[];
  const areas = db.prepare('SELECT * FROM areas').all() as AreaRow[];
  const machines = db.prepare('SELECT * FROM machines').all() as MachineRow[];
  const parts = db.prepare('SELECT * FROM parts').all() as PartRow[];

  return factories.map(f => ({
    id: f.id,
    name: f.name,
    terminology: f.terminology ? JSON.parse(f.terminology) : undefined,
    issueTypes: f.issue_types ? JSON.parse(f.issue_types) : undefined,
    areas: areas
      .filter(a => a.factory_id === f.id)
      .map(a => ({
        id: a.id,
        name: a.name,
        machines: machines
          .filter(m => m.area_id === a.id)
          .map(m => ({
            id: m.id,
            name: m.name,
            retired: m.retired === 1,
            parts: parts.filter(p => p.machine_id === m.id).map(p => ({
              id: p.id,
              name: p.name,
            })),
          })),
      })),
  }));
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Cloud hosts terminate TLS at a proxy and forward over HTTP; trusting the
  // proxy lets Express see the original HTTPS protocol so the `Secure` session
  // cookie is set correctly in production.
  app.set('trust proxy', 1);

  // 6mb allows a 10,000-row stock list to be imported as CSV inside JSON.
  app.use(express.json({ limit: '6mb' }));
  app.use(cookieParser());

  // --- Auth endpoints ---
  app.post("/api/auth/google", handleGoogleLogin);
  app.post("/api/auth/dev-login", handleDevLogin);
  app.post("/api/auth/logout", handleLogout);
  app.get("/api/auth/me", handleMe);

  // --- Log endpoints ---

  // Manager-only. The approved project ethics checklist declares that employees
  // have write-only access and cannot view reports submitted by others. Logs
  // carry machine and timestamp, so an employee who knows the shift rota could
  // otherwise attribute a report to a colleague by inference - the exact
  // re-identification route write-only access was declared to prevent.
  // Submission remains open to any authenticated user via /api/logs/sync below.
  app.get("/api/logs", requireManager, (_req, res) => {
    const rows = db.prepare('SELECT * FROM logs ORDER BY timestamp DESC').all() as any[];
    // Map snake_case DB columns to camelCase for the client
    const logs = rows.map(r => ({
      logType: r.log_type,
      factoryId: r.factory_id,
      areaId: r.area_id,
      machineId: r.machine_id,
      partId: r.part_id,
      issueType: r.issue_type,
      description: r.description,
      timestamp: r.timestamp,
    }));
    res.json(logs);
  });

  // Currently-down machines, for the "Mark as Back Online" and "Report a
  // Problem" flows. Any authenticated user may read this: it exposes which
  // machines have an unresolved failure and the fault's issue type and
  // description (anonymous operational detail, no timestamp and no author), so
  // a worker can see a machine is already being handled rather than filing a
  // duplicate. The raw reports themselves stay manager-only, preserving the
  // write-only access rule. "Down" means the machine's most recent event is a
  // failure.
  app.get("/api/logs/open", requireAuth, (_req, res) => {
    const rows = db.prepare(
      'SELECT log_type, factory_id, area_id, machine_id, issue_type, description, timestamp FROM logs'
    ).all() as any[];
    const logs = rows.map((r) => ({
      logType: r.log_type,
      factoryId: r.factory_id,
      areaId: r.area_id,
      machineId: r.machine_id,
      issueType: r.issue_type,
      description: r.description,
      timestamp: r.timestamp,
    }));
    res.json(openFailures(logs));
  });

  app.post("/api/logs/sync", requireAuth, syncLimiter, (req, res) => {
    const incoming = req.body;

    if (!Array.isArray(incoming)) {
      return res.status(400).json({ error: "Expected an array of log entries" });
    }

    const insert = db.prepare(`
      INSERT INTO logs (log_type, factory_id, area_id, machine_id, part_id, issue_type, description, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertAll = db.transaction((entries: any[]) => {
      for (const entry of entries) {
        insert.run(
          entry.logType || 'failure',
          entry.factoryId,
          entry.areaId,
          entry.machineId,
          entry.partId || null,
          entry.issueType,
          entry.description || '',
          entry.timestamp
        );
      }
    });

    insertAll(incoming);

    const resolutions = incoming.filter((l: any) => (l.logType || 'failure') === 'resolution').length;
    const total = db.prepare('SELECT COUNT(*) as count FROM logs').get() as { count: number };
    console.log(`Synced ${incoming.length} logs (${resolutions} resolutions). Total in DB: ${total.count}`);

    res.status(201).json({ status: "ok", count: incoming.length });
  });

  // --- User management endpoints (manager only) ---

  app.get("/api/users", requireManager, (_req, res) => {
    const users = db.prepare('SELECT email, name, role FROM users ORDER BY role DESC, email ASC').all();
    res.json(users);
  });

  app.post("/api/users", requireManager, (req, res) => {
    const actor = (req as any).user?.email ?? 'dev';
    const { email, role, name } = req.body;
    if (!email || !role) return res.status(400).json({ error: 'email and role are required' });
    if (!['manager', 'employee'].includes(role)) return res.status(400).json({ error: 'role must be manager or employee' });

    const normalizedEmail = normalizeEmail(email);

    const existing = db.prepare('SELECT email FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) return res.status(409).json({ error: 'This email is already registered.' });

    db.prepare('INSERT INTO users (email, role, name) VALUES (?, ?, ?)').run(normalizedEmail, role, name || '');
    logUserAction('add_user', normalizedEmail, actor);
    res.status(201).json({ status: 'ok' });
  });

  app.delete("/api/users/:email", requireManager, (req, res) => {
    const actor = (req as any).user?.email ?? 'dev';
    const target = decodeURIComponent(req.params.email);

    if (target === actor) return res.status(400).json({ error: 'You cannot remove your own account.' });

    const targetUser = db.prepare('SELECT role FROM users WHERE email = ?').get(target) as any;
    if (!targetUser) return res.status(404).json({ error: 'User not found.' });

    if (targetUser.role === 'manager') {
      const managerCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'manager'").get() as { count: number };
      if (managerCount.count <= 1) return res.status(400).json({ error: 'Cannot remove the last manager. Promote another user first.' });
    }

    // Rate limits prevent a disgruntled manager from bulk-removing everyone in one session.
    // The last-manager rule prevents full lockout, but these limits slow down mass removal.
    const since = Date.now() - 24 * 60 * 60 * 1000;
    const { count: removalsToday } = db.prepare(
      "SELECT COUNT(*) as count FROM user_audit WHERE performed_by = ? AND action = 'remove_user' AND timestamp > ?"
    ).get(actor, since) as { count: number };

    if (targetUser.role === 'manager' && removalsToday >= 2) {
      return res.status(429).json({ error: 'Rate limit: you can remove at most 2 managers per 24 hours.' });
    }
    if (removalsToday >= 10) {
      return res.status(429).json({ error: 'Rate limit: you can remove at most 10 users per 24 hours.' });
    }

    db.prepare('DELETE FROM users WHERE email = ?').run(target);
    logUserAction('remove_user', target, actor);
    res.json({ status: 'ok' });
  });

  app.patch("/api/users/:email/role", requireManager, (req, res) => {
    const actor = (req as any).user?.email ?? 'dev';
    const target = decodeURIComponent(req.params.email);
    const { role } = req.body;

    if (!role || !['manager', 'employee'].includes(role)) return res.status(400).json({ error: 'role must be manager or employee' });
    if (target === actor) return res.status(400).json({ error: 'You cannot change your own role.' });

    const targetUser = db.prepare('SELECT role FROM users WHERE email = ?').get(target) as any;
    if (!targetUser) return res.status(404).json({ error: 'User not found.' });

    if (targetUser.role === 'manager' && role === 'employee') {
      const managerCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'manager'").get() as { count: number };
      if (managerCount.count <= 1) return res.status(400).json({ error: 'Cannot demote the last manager.' });
    }

    db.prepare('UPDATE users SET role = ? WHERE email = ?').run(role, target);
    logUserAction(`role_change:${targetUser.role}->${role}`, target, actor);
    res.json({ status: 'ok' });
  });

  app.get("/api/users/audit", requireManager, (_req, res) => {
    const log = db.prepare('SELECT * FROM user_audit ORDER BY timestamp DESC LIMIT 100').all();
    res.json(log);
  });

  // --- Factory hierarchy endpoints ---

  app.get("/api/factory", requireAuth, (_req, res) => {
    res.json(getFactoryHierarchy());
  });

  // Full structure save from the manager registry editor
  // Manager-only: edit factory structure
  app.post("/api/factory/update", requireManager, (req, res) => {
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ error: "Expected an array of factories" });
    }

    // Rebuild all four tables from the nested JSON
    const rebuild = db.transaction((factories: any[]) => {
      // Snapshot retired status before deleting - preserve it across rebuilds
      const retiredMap = new Map(
        (db.prepare('SELECT id, retired FROM machines').all() as any[]).map((m: any) => [m.id, m.retired])
      );

      const newParts: { id: string; name: string; machine_id: string }[] = [];
      const newMachines: { id: string; name: string; area_id: string; retired: number }[] = [];
      const newAreas: { id: string; name: string; factory_id: string }[] = [];

      for (const f of factories) {
        for (const a of f.areas) {
          newAreas.push({ id: a.id, name: a.name, factory_id: f.id });
          for (const m of a.machines) {
            newMachines.push({ id: m.id, name: m.name, area_id: a.id, retired: retiredMap.get(m.id) ?? 0 });
            for (const p of (m.parts || [])) {
              newParts.push({ id: p.id, name: p.name, machine_id: m.id });
            }
          }
        }
      }

      db.prepare('DELETE FROM parts').run();
      db.prepare('DELETE FROM machines').run();
      db.prepare('DELETE FROM areas').run();
      db.prepare('DELETE FROM factories').run();

      const insertF = db.prepare('INSERT INTO factories (id, name, terminology, issue_types) VALUES (?, ?, ?, ?)');
      const insertA = db.prepare('INSERT INTO areas (id, name, factory_id) VALUES (?, ?, ?)');
      const insertM = db.prepare('INSERT INTO machines (id, name, area_id, retired) VALUES (?, ?, ?, ?)');
      const insertP = db.prepare('INSERT INTO parts (id, name, machine_id) VALUES (?, ?, ?)');

      for (const f of factories) {
        insertF.run(
          f.id, f.name,
          f.terminology ? JSON.stringify(f.terminology) : null,
          Array.isArray(f.issueTypes) && f.issueTypes.length ? JSON.stringify(f.issueTypes) : null
        );
      }
      for (const a of newAreas) insertA.run(a.id, a.name, a.factory_id);
      for (const m of newMachines) insertM.run(m.id, m.name, m.area_id, m.retired);
      for (const p of newParts) insertP.run(p.id, p.name, p.machine_id);
    });

    rebuild(req.body);
    res.json({ status: "ok" });
  });

  // Delete an area (manager only, blocked if any child machine has logs)
  app.delete("/api/factory/area/:factoryId/:areaId", requireManager, (req, res) => {
    const { factoryId, areaId } = req.params;

    const area = db.prepare('SELECT * FROM areas WHERE id = ? AND factory_id = ?').get(areaId, factoryId);
    if (!area) return res.status(404).json({ error: "Area not found" });

    // Check if any machine in this area has logs
    const hasLogs = db.prepare(`
      SELECT COUNT(*) as count FROM logs
      WHERE machine_id IN (SELECT id FROM machines WHERE area_id = ?)
    `).get(areaId) as { count: number };

    if (hasLogs.count > 0) {
      return res.status(400).json({
        error: "Cannot delete area: machines in this area have historical logs. Deleting would compromise audit integrity."
      });
    }

    const deleteArea = db.transaction(() => {
      // Delete parts belonging to machines in this area
      db.prepare('DELETE FROM parts WHERE machine_id IN (SELECT id FROM machines WHERE area_id = ?)').run(areaId);
      db.prepare('DELETE FROM machines WHERE area_id = ?').run(areaId);
      db.prepare('DELETE FROM areas WHERE id = ?').run(areaId);
    });

    deleteArea();
    res.json({ status: "ok" });
  });

  // Delete a machine (manager only, blocked if it has logs)
  app.delete("/api/factory/machine/:factoryId/:areaId/:machineId", requireManager, (req, res) => {
    const { machineId } = req.params;

    const hasLogs = db.prepare('SELECT COUNT(*) as count FROM logs WHERE machine_id = ?').get(machineId) as { count: number };
    if (hasLogs.count > 0) {
      return res.status(400).json({
        error: "Cannot delete machine: this machine has historical logs. Deleting would compromise audit integrity."
      });
    }

    const deleteMachine = db.transaction(() => {
      db.prepare('DELETE FROM parts WHERE machine_id = ?').run(machineId);
      db.prepare('DELETE FROM machines WHERE id = ?').run(machineId);
    });

    deleteMachine();
    res.json({ status: "ok" });
  });

  // Retire a machine - keeps all historical logs, hides it from employee view
  app.patch("/api/factory/machine/:machineId/retire", requireManager, (req, res) => {
    const { machineId } = req.params;
    const machine = db.prepare('SELECT id FROM machines WHERE id = ?').get(machineId);
    if (!machine) return res.status(404).json({ error: 'Machine not found' });
    db.prepare('UPDATE machines SET retired = 1 WHERE id = ?').run(machineId);
    res.json({ status: 'ok' });
  });

  // Reactivate a retired machine
  app.patch("/api/factory/machine/:machineId/reactivate", requireManager, (req, res) => {
    const { machineId } = req.params;
    const machine = db.prepare('SELECT id FROM machines WHERE id = ?').get(machineId);
    if (!machine) return res.status(404).json({ error: 'Machine not found' });
    db.prepare('UPDATE machines SET retired = 0 WHERE id = ?').run(machineId);
    res.json({ status: 'ok' });
  });

  // --- Stock endpoints ---
  //
  // Stock is a catalogue of items plus an append-only log of anonymous counts.
  // Pickers, packers and shop staff count what is physically on the shelf, so
  // every row shows the last observed quantity and when someone last looked.
  // Counts carry no author, device or session column, same as fault reports.

  const STALE_HOURS = 24;
  const staleCutoff = () => Date.now() - STALE_HOURS * 60 * 60 * 1000;

  const stockItemRow = (r: any) => ({
    id: r.id,
    factoryId: r.factory_id,
    areaId: r.area_id,
    sku: r.sku,
    name: r.name,
    category: r.category,
    unit: r.unit,
    shelf: r.shelf,
    notes: r.notes,
    reorderLevel: r.reorder_level,
    targetLevel: r.target_level,
    active: r.active === 1,
    lastQuantity: r.last_quantity,
    lastCountedAt: r.last_counted_at,
    lastWalkId: r.last_walk_id,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    ...(r.walk_quantity !== undefined ? { walkQuantity: r.walk_quantity } : {}),
  });

  const WALK_SELECT = `
    SELECT w.*,
      (SELECT COUNT(*) FROM stock_items s
        WHERE s.factory_id = w.factory_id AND s.area_id = w.area_id AND s.active = 1) AS total_items,
      (SELECT COUNT(DISTINCT c.item_id) FROM stock_counts c
        JOIN stock_items s ON s.id = c.item_id
        WHERE c.walk_id = w.id AND s.active = 1) AS counted_items,
      (SELECT MAX(c.counted_at) FROM stock_counts c WHERE c.walk_id = w.id) AS last_count_at
    FROM stock_walks w
  `;
  const mapWalk = (r: any) => ({
    id: r.id,
    factoryId: r.factory_id,
    areaId: r.area_id,
    note: r.note,
    status: r.status,
    createdAt: r.created_at,
    startedAt: r.started_at,
    completedAt: r.completed_at,
    totalItems: r.total_items ?? 0,
    countedItems: r.counted_items ?? 0,
    lastCountAt: r.last_count_at ?? null,
  });
  const getWalk = (id: number) => {
    const row = db.prepare(`${WALK_SELECT} WHERE w.id = ?`).get(id);
    return row ? mapWalk(row) : null;
  };

  const getStockSummary = () => {
    const now = Date.now();
    const stale = now - STALE_HOURS * 60 * 60 * 1000;
    const row = db.prepare(`
      SELECT
        COUNT(*) AS items,
        COALESCE(SUM(CASE WHEN last_quantity = 0 THEN 1 ELSE 0 END), 0) AS out,
        COALESCE(SUM(CASE WHEN last_quantity IS NOT NULL AND
          (last_quantity = 0 OR (reorder_level IS NOT NULL AND last_quantity <= reorder_level))
          THEN 1 ELSE 0 END), 0) AS low,
        COALESCE(SUM(CASE WHEN last_counted_at IS NULL THEN 1 ELSE 0 END), 0) AS never_counted,
        COALESCE(SUM(CASE WHEN last_counted_at IS NOT NULL AND last_counted_at < ? THEN 1 ELSE 0 END), 0) AS stale,
        COALESCE(SUM(CASE WHEN last_counted_at IS NOT NULL AND last_counted_at >= ? THEN 1 ELSE 0 END), 0) AS counted_recent,
        MAX(last_counted_at) AS last_count_at
      FROM stock_items WHERE active = 1
    `).get(stale, stale) as any;
    const openWalks = db.prepare(
      "SELECT COUNT(*) AS n FROM stock_walks WHERE status IN ('requested', 'in_progress')"
    ).get() as any;
    const categories = db.prepare(
      "SELECT DISTINCT category FROM stock_items WHERE active = 1 AND category <> '' ORDER BY category COLLATE NOCASE"
    ).all() as any[];
    const walks = db.prepare(`
      ${WALK_SELECT}
      ORDER BY CASE w.status WHEN 'in_progress' THEN 0 WHEN 'requested' THEN 1 ELSE 2 END,
               CASE WHEN w.status = 'done' THEN w.completed_at ELSE w.created_at END DESC
      LIMIT 20
    `).all() as any[];
    const needsOrder = db.prepare(`
      SELECT * FROM stock_items
      WHERE active = 1 AND last_quantity IS NOT NULL
        AND (last_quantity = 0 OR (reorder_level IS NOT NULL AND last_quantity <= reorder_level))
      ORDER BY CASE WHEN last_quantity = 0 THEN 0 ELSE 1 END, last_quantity ASC, name COLLATE NOCASE
      LIMIT 5
    `).all() as any[];
    const recentRaw = db.prepare(`
      SELECT c.item_id, c.quantity, c.counted_at, c.walk_id, i.name, i.shelf, i.area_id, i.factory_id, i.unit
      FROM stock_counts c JOIN stock_items i ON i.id = c.item_id
      WHERE i.active = 1
      ORDER BY c.counted_at DESC, c.id DESC LIMIT 12
    `).all() as any[];
    const seen = new Set<number>();
    const recentCounts: any[] = [];
    for (const r of recentRaw) {
      if (seen.has(r.item_id)) continue;
      seen.add(r.item_id);
      recentCounts.push({
        itemId: r.item_id,
        name: r.name,
        quantity: r.quantity,
        shelf: r.shelf,
        areaId: r.area_id,
        factoryId: r.factory_id,
        walkId: r.walk_id,
        countedAt: r.counted_at,
      });
      if (recentCounts.length >= 5) break;
    }
    return {
      summary: {
        items: row.items,
        low: row.low,
        out: row.out,
        neverCounted: row.never_counted,
        stale: row.stale,
        countedRecent: row.counted_recent,
        lastCountAt: row.last_count_at ?? null,
        staleHours: STALE_HOURS,
        categories: categories.map((c) => c.category),
        openWalks: openWalks.n,
      },
      walks: walks.map(mapWalk),
      needsOrder: needsOrder.map((r) => stockItemRow(r)),
      recentCounts,
    };
  };

  // One poll-friendly payload for the manager dashboard and the inventory tab.
  // Everything is computed in SQL so even a 10,000 item catalogue stays tiny.
  app.get("/api/stock/overview", requireAuth, (_req, res) => {
    res.json(getStockSummary());
  });

  // Paginated, filtered list. The browser never receives the whole catalogue.
  // q searches name, SKU, shelf and category. areaId / status / category narrow
  // it, walkId adds the latest count made during that walk, and
  // notCountedInWalk=1 hides items already counted in the walk.
  app.get("/api/stock/items", requireAuth, (req, res) => {
    const q = String(req.query.q ?? '').trim().slice(0, 120);
    const areaId = String(req.query.areaId ?? '').trim();
    const status = String(req.query.status ?? 'all');
    const category = String(req.query.category ?? '').trim();
    const sort = String(req.query.sort ?? 'shelf');
    const walkIdRaw = Number(req.query.walkId);
    const walkId = Number.isInteger(walkIdRaw) && walkIdRaw > 0 ? walkIdRaw : null;
    const limitRaw = Number(req.query.limit);
    const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 25;
    const pageRaw = Number(req.query.page);
    const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;

    const where: string[] = ['s.active = 1'];
    const params: any[] = [];
    if (areaId) {
      where.push('s.area_id = ?');
      params.push(areaId);
    }
    if (category) {
      where.push('s.category = ?');
      params.push(category);
    }
    if (q) {
      const like = `%${q.replace(/[\\%_]/g, (m) => '\\' + m)}%`;
      where.push("(s.name LIKE ? ESCAPE '\\' OR s.sku LIKE ? ESCAPE '\\' OR s.shelf LIKE ? ESCAPE '\\' OR s.category LIKE ? ESCAPE '\\')");
      params.push(like, like, like, like);
    }
    const stale = staleCutoff();
    if (status === 'low') {
      where.push('s.last_quantity IS NOT NULL AND (s.last_quantity = 0 OR (s.reorder_level IS NOT NULL AND s.last_quantity <= s.reorder_level))');
    } else if (status === 'out') {
      where.push('s.last_quantity = 0');
    } else if (status === 'uncounted') {
      where.push('s.last_counted_at IS NULL');
    } else if (status === 'stale') {
      where.push('s.last_counted_at IS NOT NULL AND s.last_counted_at < ?');
      params.push(stale);
    } else if (status === 'counted') {
      where.push('s.last_counted_at IS NOT NULL AND s.last_counted_at >= ?');
      params.push(stale);
    }
    let selectExtra = '';
    const selectParams: any[] = [];
    if (walkId) {
      selectExtra = ', (SELECT c.quantity FROM stock_counts c WHERE c.item_id = s.id AND c.walk_id = ? ORDER BY c.counted_at DESC, c.id DESC LIMIT 1) AS walk_quantity';
      selectParams.push(walkId);
      if (String(req.query.notCountedInWalk ?? '') === '1') {
        where.push('NOT EXISTS (SELECT 1 FROM stock_counts c WHERE c.item_id = s.id AND c.walk_id = ?)');
        params.push(walkId);
      }
    }
    const orderBy = sort === 'name'
      ? 's.name COLLATE NOCASE, s.shelf COLLATE NOCASE'
      : sort === 'recent'
        ? 's.last_counted_at IS NULL, s.last_counted_at DESC, s.name COLLATE NOCASE'
        : sort === 'stale'
          ? 's.last_counted_at IS NULL, s.last_counted_at ASC, s.name COLLATE NOCASE'
          : sort === 'qty'
            ? 's.last_quantity IS NULL, s.last_quantity ASC, s.name COLLATE NOCASE'
            : 's.area_id, s.shelf COLLATE NOCASE, s.name COLLATE NOCASE';
    const whereSql = where.join(' AND ');
    const totalRow = db.prepare(`SELECT COUNT(*) AS n FROM stock_items s WHERE ${whereSql}`)
      .get(...params) as any;
    const rows = db.prepare(`
      SELECT s.*${selectExtra} FROM stock_items s
      WHERE ${whereSql}
      ORDER BY ${orderBy}
      LIMIT ? OFFSET ?
    `).all(...selectParams, ...params, limit, (page - 1) * limit) as any[];
    res.json({
      items: rows.map(stockItemRow),
      total: totalRow.n,
      page,
      limit,
      hasMore: page * limit < totalRow.n,
    });
  });

  app.post("/api/stock/items", requireAuth, (req, res) => {
    const parsed = cleanStockItemInput(req.body);
    if (!parsed.ok) return res.status(400).json({ error: 'error' in parsed ? parsed.error : 'Invalid input.' });
    const v = parsed.value;
    const area = db.prepare('SELECT id FROM areas WHERE id = ? AND factory_id = ?').get(v.areaId, v.factoryId);
    if (!area) return res.status(400).json({ error: 'That area does not belong to the selected site.' });

    let walkId: number | null = null;
    const rawWalkId = req.body?.walkId;
    if (rawWalkId !== undefined && rawWalkId !== null && rawWalkId !== '') {
      const parsedWalkId = Number(rawWalkId);
      if (!Number.isInteger(parsedWalkId) || parsedWalkId <= 0) {
        return res.status(400).json({ error: 'Invalid walk-round.' });
      }
      const walk = getWalk(parsedWalkId);
      if (!walk || walk.factoryId !== v.factoryId || walk.areaId !== v.areaId) {
        return res.status(400).json({ error: 'That walk-round is for a different area.' });
      }
      if (walk.status === 'done') {
        return res.status(400).json({ error: 'That walk-round is already finished.' });
      }
      if (walk.status === 'requested') {
        db.prepare("UPDATE stock_walks SET status = 'in_progress', started_at = ? WHERE id = ? AND status = 'requested'")
          .run(Date.now(), parsedWalkId);
      }
      walkId = parsedWalkId;
    }

    const now = Date.now();
    let itemId = 0;
    const create = db.transaction(() => {
      const info = db.prepare(`
        INSERT INTO stock_items
          (factory_id, area_id, sku, name, category, unit, shelf, notes,
           reorder_level, target_level, active, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
      `).run(v.factoryId, v.areaId, v.sku, v.name, v.category, v.unit, v.shelf, v.notes, v.reorderLevel, v.targetLevel, now, now);
      itemId = Number(info.lastInsertRowid);
      if (v.initialQuantity !== null) {
        db.prepare('INSERT INTO stock_counts (item_id, quantity, note, walk_id, counted_at) VALUES (?, ?, ?, ?, ?)')
          .run(itemId, v.initialQuantity, 'Initial count', walkId, now);
        db.prepare('UPDATE stock_items SET last_quantity = ?, last_counted_at = ?, last_walk_id = ?, updated_at = ? WHERE id = ?')
          .run(v.initialQuantity, now, walkId, now, itemId);
      }
    });
    create();
    res.status(201).json(stockItemRow(db.prepare('SELECT * FROM stock_items WHERE id = ?').get(itemId)));
  });

  app.patch("/api/stock/items/:id", requireManager, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid item.' });
    const existing = db.prepare('SELECT * FROM stock_items WHERE id = ?').get(id) as any;
    if (!existing) return res.status(404).json({ error: 'Item not found.' });
    const body = req.body || {};
    const parsed = cleanStockItemInput({
      factoryId: body.factoryId ?? existing.factory_id,
      areaId: body.areaId ?? existing.area_id,
      name: body.name ?? existing.name,
      sku: body.sku ?? existing.sku,
      category: body.category ?? existing.category,
      unit: body.unit ?? existing.unit,
      shelf: body.shelf ?? existing.shelf,
      notes: body.notes ?? existing.notes,
      reorderLevel: body.reorderLevel !== undefined ? body.reorderLevel : existing.reorder_level,
      targetLevel: body.targetLevel !== undefined ? body.targetLevel : existing.target_level,
    });
    if (!parsed.ok) return res.status(400).json({ error: 'error' in parsed ? parsed.error : 'Invalid input.' });
    const v = parsed.value;
    const area = db.prepare('SELECT id FROM areas WHERE id = ? AND factory_id = ?').get(v.areaId, v.factoryId);
    if (!area) return res.status(400).json({ error: 'That area does not belong to the selected site.' });
    const active = body.active === undefined ? existing.active : (body.active ? 1 : 0);
    db.prepare(`
      UPDATE stock_items
      SET factory_id = ?, area_id = ?, sku = ?, name = ?, category = ?, unit = ?, shelf = ?, notes = ?,
          reorder_level = ?, target_level = ?, active = ?, updated_at = ?
      WHERE id = ?
    `).run(v.factoryId, v.areaId, v.sku, v.name, v.category, v.unit, v.shelf, v.notes, v.reorderLevel, v.targetLevel, active, Date.now(), id);
    res.json(stockItemRow(db.prepare('SELECT * FROM stock_items WHERE id = ?').get(id)));
  });

  app.delete("/api/stock/items/:id", requireManager, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Invalid item.' });
    const existing = db.prepare('SELECT id FROM stock_items WHERE id = ?').get(id);
    if (!existing) return res.status(404).json({ error: 'Item not found.' });
    const remove = db.transaction(() => {
      db.prepare('DELETE FROM stock_counts WHERE item_id = ?').run(id);
      db.prepare('DELETE FROM stock_items WHERE id = ?').run(id);
    });
    remove();
    res.json({ status: 'ok' });
  });

  // Record what is physically on the shelf. Anonymous: the table has no author,
  // device or session column. If a walk is supplied the count is linked to it
  // and a requested walk flips to in progress.
  app.post("/api/stock/counts", requireAuth, (req, res) => {
    const parsed = cleanCountInput(req.body);
    if (!parsed.ok) return res.status(400).json({ error: 'error' in parsed ? parsed.error : 'Invalid input.' });
    const v = parsed.value;
    const item = db.prepare('SELECT * FROM stock_items WHERE id = ? AND active = 1').get(v.itemId) as any;
    if (!item) return res.status(404).json({ error: 'Item not found.' });

    if (v.walkId) {
      const walk = getWalk(v.walkId);
      if (!walk || walk.factoryId !== item.factory_id || walk.areaId !== item.area_id) {
        return res.status(400).json({ error: 'That walk-round is for a different area.' });
      }
      if (walk.status === 'done') {
        return res.status(400).json({ error: 'That walk-round is already finished.' });
      }
      if (walk.status === 'requested') {
        db.prepare("UPDATE stock_walks SET status = 'in_progress', started_at = ? WHERE id = ? AND status = 'requested'")
          .run(Date.now(), v.walkId);
      }
    }

    const now = Date.now();
    const save = db.transaction(() => {
      db.prepare('INSERT INTO stock_counts (item_id, quantity, note, walk_id, counted_at) VALUES (?, ?, ?, ?, ?)')
        .run(v.itemId, v.quantity, v.note, v.walkId, now);
      db.prepare(`
        UPDATE stock_items
        SET last_quantity = ?, last_counted_at = ?, last_walk_id = ?, updated_at = ?
        WHERE id = ?
      `).run(v.quantity, now, v.walkId, now, v.itemId);
    });
    save();
    const row = db.prepare('SELECT * FROM stock_items WHERE id = ?').get(v.itemId);
    res.status(201).json({
      item: stockItemRow(row),
      walk: v.walkId ? getWalk(v.walkId) : null,
    });
  });

  // --- Walk-rounds: a manager asks for one area to be counted when it is quiet ---

  app.get("/api/stock/walks", requireAuth, (_req, res) => {
    const rows = db.prepare(`
      ${WALK_SELECT}
      ORDER BY CASE w.status WHEN 'in_progress' THEN 0 WHEN 'requested' THEN 1 ELSE 2 END,
               CASE WHEN w.status = 'done' THEN w.completed_at ELSE w.created_at END DESC
      LIMIT 40
    `).all();
    res.json(rows.map(mapWalk));
  });

  app.post("/api/stock/walks", requireManager, (req, res) => {
    const parsed = cleanWalkRequest(req.body);
    if (!parsed.ok) return res.status(400).json({ error: 'error' in parsed ? parsed.error : 'Invalid input.' });
    const v = parsed.value;
    const area = db.prepare('SELECT id FROM areas WHERE id = ? AND factory_id = ?').get(v.areaId, v.factoryId);
    if (!area) return res.status(400).json({ error: 'That area does not belong to the selected site.' });
    const now = Date.now();
    const info = db.prepare(`
      INSERT INTO stock_walks (factory_id, area_id, note, status, created_at)
      VALUES (?, ?, ?, 'requested', ?)
    `).run(v.factoryId, v.areaId, v.note, now);
    res.status(201).json(getWalk(Number(info.lastInsertRowid)));
  });

  app.post("/api/stock/walks/:id/start", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid walk.' });
    const walk = getWalk(id);
    if (!walk) return res.status(404).json({ error: 'Walk-round not found.' });
    if (walk.status === 'done') return res.status(400).json({ error: 'This walk-round is already finished.' });
    if (walk.status === 'requested') {
      db.prepare("UPDATE stock_walks SET status = 'in_progress', started_at = ? WHERE id = ?").run(Date.now(), id);
    }
    res.json(getWalk(id));
  });

  app.post("/api/stock/walks/:id/complete", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid walk.' });
    const walk = getWalk(id);
    if (!walk) return res.status(404).json({ error: 'Walk-round not found.' });
    if (walk.status !== 'done') {
      const now = Date.now();
      db.prepare(`
        UPDATE stock_walks
        SET status = 'done', started_at = COALESCE(started_at, ?), completed_at = ?
        WHERE id = ?
      `).run(now, now, id);
    }
    res.json(getWalk(id));
  });

  app.delete("/api/stock/walks/:id", requireManager, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid walk.' });
    const walk = getWalk(id);
    if (!walk) return res.status(404).json({ error: 'Walk-round not found.' });
    const remove = db.transaction(() => {
      db.prepare('UPDATE stock_counts SET walk_id = NULL WHERE walk_id = ?').run(id);
      db.prepare('UPDATE stock_items SET last_walk_id = NULL WHERE last_walk_id = ?').run(id);
      db.prepare('DELETE FROM stock_walks WHERE id = ?').run(id);
    });
    remove();
    res.json({ status: 'ok' });
  });

  // --- Catalogue import / export for order systems ---

  const normalizeHeader = (h: string) =>
    h.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

  // Import a supplier or ordering CSV. Matches existing rows by SKU, or by
  // name within the same area, so re-importing an updated list does not create
  // duplicates. Rows with a quantity column are recorded as a count at import
  // time, with the note "CSV import", so the list shows when it was observed.
  app.post("/api/stock/import", requireManager, (req, res) => {
    const csv = typeof req.body?.csv === 'string' ? req.body.csv : '';
    if (!csv.trim()) return res.status(400).json({ error: 'Paste or upload a CSV file first.' });
    const rows = parseCsv(csv);
    if (rows.length < 2) return res.status(400).json({ error: 'The CSV needs a header row and at least one item.' });
    const headers = rows[0].map(normalizeHeader);
    const headerIndex = (names: string[]) => {
      for (const n of names) {
        const i = headers.indexOf(n);
        if (i >= 0) return i;
      }
      return -1;
    };
    const idx = {
      name: headerIndex(['name', 'item', 'item_name', 'product', 'product_name', 'description', 'title']),
      sku: headerIndex(['sku', 'code', 'item_code', 'product_code', 'barcode', 'ean']),
      category: headerIndex(['category', 'group', 'department', 'type']),
      unit: headerIndex(['unit', 'uom', 'measure']),
      shelf: headerIndex(['shelf', 'location', 'location_note', 'bin', 'bay', 'shelf_location', 'position', 'place', 'aisle']),
      area: headerIndex(['area', 'area_id', 'section', 'area_name']),
      reorder: headerIndex(['reorder_level', 'reorder', 'reorder_point', 'min', 'minimum', 'min_level']),
      target: headerIndex(['target_level', 'target', 'par', 'max', 'maximum', 'target_stock']),
      quantity: headerIndex(['quantity', 'qty', 'count', 'stock', 'on_hand', 'initial_quantity', 'current_stock']),
      notes: headerIndex(['notes', 'note', 'comment']),
      active: headerIndex(['active', 'enabled']),
    };
    if (idx.name < 0) return res.status(400).json({ error: 'The CSV needs a name column (name, item or product).' });
    const dataRows = rows.slice(1);
    if (dataRows.length > 30000) {
      return res.status(400).json({ error: 'That is more than 30,000 rows. Split the file and import it in parts.' });
    }

    const factoryId = cleanText(req.body?.factoryId, 60);
    const factory = db.prepare('SELECT id FROM factories WHERE id = ?').get(factoryId);
    if (!factory) return res.status(400).json({ error: 'Choose a site to import into.' });

    const areaRows = db.prepare('SELECT id, name FROM areas WHERE factory_id = ?').all(factoryId) as any[];
    const areaById = new Map<string, string>();
    const areaByName = new Map<string, string>();
    let maxAreaNum = 0;
    for (const a of areaRows) {
      areaById.set(a.id.toLowerCase(), a.id);
      areaByName.set(a.name.trim().toLowerCase(), a.id);
      const m = /^A-(\d+)$/.exec(a.id);
      if (m) maxAreaNum = Math.max(maxAreaNum, Number(m[1]));
    }
    let nextAreaNum = maxAreaNum + 100;
    const getArea = (raw: string, fallback: string | null): string | null => {
      const key = raw.trim();
      if (!key) return fallback;
      const byId = areaById.get(key.toLowerCase());
      if (byId) return byId;
      const byName = areaByName.get(key.toLowerCase());
      if (byName) return byName;
      const id = `A-${nextAreaNum}`;
      nextAreaNum += 100;
      db.prepare('INSERT INTO areas (id, name, factory_id) VALUES (?, ?, ?)').run(id, key.slice(0, 80), factoryId);
      areaById.set(id.toLowerCase(), id);
      areaByName.set(key.toLowerCase(), id);
      return id;
    };
    const findExisting = (sku: string, name: string, hasArea: boolean, areaId: string | null) => {
      if (sku) {
        const row = db.prepare('SELECT * FROM stock_items WHERE factory_id = ? AND sku = ? COLLATE NOCASE LIMIT 1')
          .get(factoryId, sku) as any;
        if (row) return row;
      }
      if (hasArea && areaId) {
        const row = db.prepare('SELECT * FROM stock_items WHERE factory_id = ? AND area_id = ? AND name = ? COLLATE NOCASE LIMIT 1')
          .get(factoryId, areaId, name) as any;
        if (row) return row;
      }
      if (!hasArea) {
        const row = db.prepare('SELECT * FROM stock_items WHERE factory_id = ? AND name = ? COLLATE NOCASE LIMIT 1')
          .get(factoryId, name) as any;
        if (row) return row;
      }
      return null;
    };
    const parseLevelCell = (raw: string): { ok: boolean; value: number | null } => {
      if (!raw.trim()) return { ok: true, value: null };
      const n = Number(raw.trim());
      if (!Number.isInteger(n) || n < 0 || n > 1_000_000) return { ok: false, value: null };
      return { ok: true, value: n };
    };

    let added = 0;
    let updated = 0;
    let skipped = 0;
    const errors: { row: number; error: string }[] = [];
    const now = Date.now();

    const runImport = db.transaction(() => {
      for (let r = 0; r < dataRows.length; r++) {
        const cells = dataRows[r];
        const cell = (i: number) => (i >= 0 ? (cells[i] ?? '').trim() : '');
        const rowNumber = r + 2;
        const name = cell(idx.name).slice(0, 160);
        if (!name) {
          skipped++;
          if (errors.length < 10) errors.push({ row: rowNumber, error: 'Missing item name.' });
          continue;
        }
        const sku = cell(idx.sku).slice(0, 80);
        const rawArea = cell(idx.area);
        const hasArea = rawArea !== '';
        let areaId: string | null = null;
        if (hasArea) areaId = getArea(rawArea, null);
        const existing = findExisting(sku, name, hasArea, areaId);

        const qtyCell = cell(idx.quantity);
        let quantity: number | null = null;
        if (qtyCell) {
          const n = Number(qtyCell);
          if (!Number.isInteger(n) || n < 0 || n > 1_000_000) {
            skipped++;
            if (errors.length < 10) errors.push({ row: rowNumber, error: 'Quantity must be a whole number of zero or more.' });
            continue;
          }
          quantity = n;
        }
        const reorderCell = cell(idx.reorder);
        const reorderParsed = parseLevelCell(reorderCell);
        if (reorderCell && !reorderParsed.ok) {
          skipped++;
          if (errors.length < 10) errors.push({ row: rowNumber, error: 'Reorder level must be a whole number of zero or more.' });
          continue;
        }
        const targetCell = cell(idx.target);
        const targetParsed = parseLevelCell(targetCell);
        if (targetCell && !targetParsed.ok) {
          skipped++;
          if (errors.length < 10) errors.push({ row: rowNumber, error: 'Target level must be a whole number of zero or more.' });
          continue;
        }

        if (existing) {
          const set: string[] = [];
          const vals: any[] = [];
          const setIf = (col: string, val: any) => { set.push(`${col} = ?`); vals.push(val); };
          setIf('name', name);
          if (sku) setIf('sku', sku);
          const category = cell(idx.category);
          if (category) setIf('category', category.slice(0, 80));
          const unit = cell(idx.unit);
          if (unit) setIf('unit', unit.slice(0, 40));
          const shelf = cell(idx.shelf);
          if (shelf) setIf('shelf', shelf.slice(0, 120));
          const notes = cell(idx.notes);
          if (notes) setIf('notes', notes.slice(0, 500));
          if (hasArea && areaId) setIf('area_id', areaId);
          if (reorderCell) setIf('reorder_level', reorderParsed.value);
          if (targetCell) setIf('target_level', targetParsed.value);
          const activeCell = cell(idx.active);
          if (activeCell) {
            const off = ['0', 'false', 'no', 'inactive', 'n'].includes(activeCell.toLowerCase());
            setIf('active', off ? 0 : 1);
          }
          setIf('updated_at', now);
          db.prepare(`UPDATE stock_items SET ${set.join(', ')} WHERE id = ?`).run(...vals, existing.id);
          if (quantity !== null) {
            db.prepare('INSERT INTO stock_counts (item_id, quantity, note, counted_at) VALUES (?, ?, ?, ?)')
              .run(existing.id, quantity, 'CSV import', now);
            db.prepare('UPDATE stock_items SET last_quantity = ?, last_counted_at = ? WHERE id = ?')
              .run(quantity, now, existing.id);
          }
          updated++;
        } else {
          const resolvedArea = hasArea && areaId ? areaId : getArea('Unassigned', null);
          if (!resolvedArea) {
            skipped++;
            continue;
          }
          const parsed = cleanStockItemInput({
            factoryId,
            areaId: resolvedArea,
            name,
            sku,
            category: cell(idx.category),
            unit: cell(idx.unit),
            shelf: cell(idx.shelf),
            notes: cell(idx.notes),
            reorderLevel: reorderCell || null,
            targetLevel: targetCell || null,
            initialQuantity: quantity,
          });
          if (!parsed.ok) {
            skipped++;
            if (errors.length < 10) errors.push({ row: rowNumber, error: 'error' in parsed ? parsed.error : 'Invalid item.' });
            continue;
          }
          const v = parsed.value;
          const info = db.prepare(`
            INSERT INTO stock_items
              (factory_id, area_id, sku, name, category, unit, shelf, notes,
               reorder_level, target_level, active, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
          `).run(v.factoryId, v.areaId, v.sku, v.name, v.category, v.unit, v.shelf, v.notes, v.reorderLevel, v.targetLevel, now, now);
          if (v.initialQuantity !== null) {
            const itemId = Number(info.lastInsertRowid);
            db.prepare('INSERT INTO stock_counts (item_id, quantity, note, counted_at) VALUES (?, ?, ?, ?)')
              .run(itemId, v.initialQuantity, 'CSV import', now);
            db.prepare('UPDATE stock_items SET last_quantity = ?, last_counted_at = ? WHERE id = ?')
              .run(v.initialQuantity, now, itemId);
          }
          added++;
        }
      }
    });

    try {
      runImport();
    } catch (err: any) {
      return res.status(500).json({ error: 'The import failed partway through and nothing was saved. ' + (err?.message || '') });
    }
    res.json({ added, updated, skipped, errors, total: added + updated });
  });

  // Flat CSV for a spreadsheet or an order system. status=low exports only
  // what needs ordering, with a suggested order quantity when a target level is
  // set. Quantities are the last observed counts, with the time of the count.
  app.get("/api/stock/export.csv", requireManager, (req, res) => {
    const status = String(req.query.status ?? 'all');
    const areaId = String(req.query.areaId ?? '').trim();
    const where: string[] = ['s.active = 1'];
    const params: any[] = [];
    if (areaId) {
      where.push('s.area_id = ?');
      params.push(areaId);
    }
    const stale = staleCutoff();
    if (status === 'low') {
      where.push('s.last_quantity IS NOT NULL AND (s.last_quantity = 0 OR (s.reorder_level IS NOT NULL AND s.last_quantity <= s.reorder_level))');
    } else if (status === 'out') {
      where.push('s.last_quantity = 0');
    } else if (status === 'uncounted') {
      where.push('s.last_counted_at IS NULL');
    } else if (status === 'stale') {
      where.push('s.last_counted_at IS NOT NULL AND s.last_counted_at < ?');
      params.push(stale);
    }
    const rows = db.prepare(`
      SELECT s.*, f.name AS factory_name, a.name AS area_name
      FROM stock_items s
      LEFT JOIN factories f ON f.id = s.factory_id
      LEFT JOIN areas a ON a.id = s.area_id
      WHERE ${where.join(' AND ')}
      ORDER BY s.area_id, s.shelf COLLATE NOCASE, s.name COLLATE NOCASE
    `).all(...params) as any[];
    const esc = (value: any) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = [
      'id', 'factory_id', 'factory_name', 'area_id', 'area_name', 'sku', 'name', 'category', 'unit',
      'shelf', 'quantity', 'reorder_level', 'target_level', 'suggested_order', 'stock_status',
      'counted_at', 'last_walk_id', 'notes',
    ];
    const lines = [header.join(',')];
    for (const r of rows) {
      const qty = r.last_quantity;
      const out = qty === 0;
      const low = qty !== null && (qty === 0 || (r.reorder_level !== null && qty <= r.reorder_level));
      const stockStatus = r.last_counted_at === null
        ? 'never_counted'
        : low
          ? (out ? 'out' : 'low')
          : r.last_counted_at < stale ? 'stale' : 'ok';
      let suggested: string | number = '';
      if (low && r.target_level !== null && qty !== null) suggested = Math.max(0, r.target_level - qty);
      lines.push([
        r.id, r.factory_id, r.factory_name, r.area_id, r.area_name, r.sku, r.name, r.category, r.unit,
        r.shelf, qty ?? '', r.reorder_level ?? '', r.target_level ?? '', suggested, stockStatus,
        r.last_counted_at ? new Date(r.last_counted_at).toISOString() : '',
        r.last_walk_id ?? '', r.notes,
      ].map(esc).join(','));
    }
    const label = ['low', 'out', 'uncounted', 'stale'].includes(status) ? status : 'all';
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="stock-${label}.csv"`);
    res.send(lines.join('\n') + '\n');
  });

  // --- Vite middleware (development) or static files (production) ---
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (_req, res) => {
      res.sendFile("index.html", { root: "dist" });
    });
  }

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
