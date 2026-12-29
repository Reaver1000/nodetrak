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
import { cleanInventoryInput, cleanWalkRequest, isInventoryStatus } from "./src/lib/inventory.js";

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

  app.use(express.json());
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

  // --- Loose inventory endpoints ---
  //
  // Loose inventory is a lightweight observation log: what someone saw lying
  // in an area, not a live stock system. Observations are anonymous like fault
  // reports and any authenticated user can add or read them. Managers can ask
  // for a walk-round of one area, mark items as cleared, and export the list
  // for an order system.

  const inventoryRow = (r: any) => ({
    id: r.id,
    factoryId: r.factory_id,
    areaId: r.area_id,
    itemName: r.item_name,
    quantity: r.quantity,
    locationNote: r.location_note,
    notes: r.notes,
    status: r.status,
    walkId: r.walk_id ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  });

  const WALK_SELECT = `
    SELECT w.*,
      (SELECT COUNT(*) FROM inventory_items i WHERE i.walk_id = w.id) AS item_count,
      (SELECT MAX(i.created_at) FROM inventory_items i WHERE i.walk_id = w.id) AS last_item_at
    FROM inventory_walks w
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
    itemCount: r.item_count ?? 0,
    lastItemAt: r.last_item_at ?? null,
  });
  const getWalk = (id: number) => {
    const row = db.prepare(`${WALK_SELECT} WHERE w.id = ?`).get(id);
    return row ? mapWalk(row) : null;
  };

  app.get("/api/inventory", requireAuth, (_req, res) => {
    const rows = db.prepare('SELECT * FROM inventory_items ORDER BY created_at DESC, id DESC').all();
    res.json(rows.map(inventoryRow));
  });

  app.get("/api/inventory/walks", requireAuth, (_req, res) => {
    const rows = db.prepare(`
      ${WALK_SELECT}
      ORDER BY CASE w.status WHEN 'in_progress' THEN 0 WHEN 'requested' THEN 1 ELSE 2 END,
               w.created_at DESC
      LIMIT 80
    `).all();
    res.json(rows.map(mapWalk));
  });

  app.post("/api/inventory/walks", requireManager, (req, res) => {
    const parsed = cleanWalkRequest(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
    const v = parsed.value;
    const area = db.prepare('SELECT id FROM areas WHERE id = ? AND factory_id = ?').get(v.areaId, v.factoryId);
    if (!area) return res.status(400).json({ error: 'That area does not belong to the selected site.' });
    const now = Date.now();
    const info = db.prepare(`
      INSERT INTO inventory_walks (factory_id, area_id, note, status, created_at)
      VALUES (?, ?, ?, 'requested', ?)
    `).run(v.factoryId, v.areaId, v.note, now);
    res.status(201).json(getWalk(Number(info.lastInsertRowid)));
  });

  app.post("/api/inventory/walks/:id/start", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid walk.' });
    const walk = getWalk(id);
    if (!walk) return res.status(404).json({ error: 'Walk-round not found.' });
    if (walk.status === 'done') return res.status(400).json({ error: 'This walk-round is already finished.' });
    if (walk.status === 'requested') {
      db.prepare("UPDATE inventory_walks SET status = 'in_progress', started_at = ? WHERE id = ?").run(Date.now(), id);
    }
    res.json(getWalk(id));
  });

  app.post("/api/inventory/walks/:id/complete", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid walk.' });
    const walk = getWalk(id);
    if (!walk) return res.status(404).json({ error: 'Walk-round not found.' });
    if (walk.status !== 'done') {
      const now = Date.now();
      db.prepare(`
        UPDATE inventory_walks
        SET status = 'done', started_at = COALESCE(started_at, ?), completed_at = ?
        WHERE id = ?
      `).run(now, now, id);
    }
    res.json(getWalk(id));
  });

  app.delete("/api/inventory/walks/:id", requireManager, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid walk.' });
    const walk = getWalk(id);
    if (!walk) return res.status(404).json({ error: 'Walk-round not found.' });
    const remove = db.transaction(() => {
      db.prepare('UPDATE inventory_items SET walk_id = NULL WHERE walk_id = ?').run(id);
      db.prepare('DELETE FROM inventory_walks WHERE id = ?').run(id);
    });
    remove();
    res.json({ status: 'ok' });
  });

  app.post("/api/inventory", requireAuth, (req, res) => {
    const parsed = cleanInventoryInput(req.body);
    if (!parsed.ok) return res.status(400).json({ error: parsed.error });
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
      walkId = parsedWalkId;
    }

    const now = Date.now();
    const info = db.prepare(`
      INSERT INTO inventory_items
        (factory_id, area_id, item_name, quantity, location_note, notes, status, walk_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'present', ?, ?, ?)
    `).run(v.factoryId, v.areaId, v.itemName, v.quantity, v.locationNote, v.notes, walkId, now, now);
    const row = db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(inventoryRow(row));
  });

  app.patch("/api/inventory/:id", requireManager, (req, res) => {
    const id = Number(req.params.id);
    const status = req.body?.status;
    if (!Number.isInteger(id) || !isInventoryStatus(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const info = db.prepare('UPDATE inventory_items SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, Date.now(), id);
    if (info.changes === 0) return res.status(404).json({ error: 'Item not found.' });
    res.json(inventoryRow(db.prepare('SELECT * FROM inventory_items WHERE id = ?').get(id)));
  });

  app.delete("/api/inventory/:id", requireManager, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid item.' });
    const info = db.prepare('DELETE FROM inventory_items WHERE id = ?').run(id);
    if (info.changes === 0) return res.status(404).json({ error: 'Item not found.' });
    res.json({ status: 'ok' });
  });

  // CSV export for order systems and spreadsheets. A flat, stable schema with
  // area ids and timestamps; no claim that quantities are live stock levels.
  app.get("/api/inventory/export.csv", requireManager, (_req, res) => {
    const rows = db.prepare(`
      SELECT i.id, i.factory_id, f.name AS factory_name, i.area_id, a.name AS area_name,
             i.item_name, i.quantity, i.location_note, i.notes, i.status, i.walk_id,
             w.status AS walk_status, i.created_at, i.updated_at
      FROM inventory_items i
      LEFT JOIN factories f ON f.id = i.factory_id
      LEFT JOIN areas a ON a.id = i.area_id
      LEFT JOIN inventory_walks w ON w.id = i.walk_id
      ORDER BY i.created_at DESC, i.id DESC
    `).all() as any[];
    const esc = (value: any) => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const header = [
      'id', 'factory_id', 'factory_name', 'area_id', 'area_name', 'item_name', 'quantity',
      'location_note', 'notes', 'status', 'walk_id', 'walk_status', 'created_at', 'updated_at',
    ];
    const lines = [header.join(',')];
    for (const r of rows) {
      lines.push([
        r.id, r.factory_id, r.factory_name, r.area_id, r.area_name, r.item_name, r.quantity,
        r.location_note, r.notes, r.status, r.walk_id ?? '', r.walk_status ?? '',
        new Date(r.created_at).toISOString(), new Date(r.updated_at).toISOString(),
      ].map(esc).join(','));
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="loose-inventory.csv"');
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
