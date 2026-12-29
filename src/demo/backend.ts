// Client-side demo backend for the public playable shop.
//
// In demo mode every /api request is answered from this module and state lives
// in the visitor's own browser (localStorage). Nothing is sent to a server and
// no visitor can see or change another visitor's copy. The real NodeTrak API in
// server.ts is untouched; this module is only loaded when demo mode is on.

import type { Factory } from '../constants';
import { WORKPLACE_TEMPLATES } from '../workplaceTemplates';
import type { LogEntry } from '../lib/pairLogs';
import { openFailures } from '../lib/pairLogs';
import {
  cleanStockItemInput, cleanCountInput, cleanWalkRequest, cleanText, parseCsv,
} from '../lib/inventory';
import { DEMO_SEED } from './seed';
import { DEMO_STATE_KEY } from './reset';

const DEMO_STATE_VERSION = 4;
const STALE_HOURS = 24;
const MANAGER_EMAIL = 'manager@cornerstore.demo';
const STAFF_EMAIL = 'staff@cornerstore.demo';

interface DemoUser {
  email: string;
  name: string;
  role: 'manager' | 'employee';
}

interface DemoAuditRow {
  id: number;
  action: string;
  target_email: string;
  performed_by: string;
  timestamp: number;
}

interface DemoStockItem {
  id: number;
  factoryId: string;
  areaId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  shelf: string;
  notes: string;
  reorderLevel: number | null;
  targetLevel: number | null;
  active: boolean;
  lastQuantity: number | null;
  lastCountedAt: number | null;
  lastWalkId: number | null;
  createdAt: number;
  updatedAt: number;
}

interface DemoStockCount {
  id: number;
  itemId: number;
  quantity: number;
  note: string;
  walkId: number | null;
  countedAt: number;
}

interface DemoStockWalk {
  id: number;
  factoryId: string;
  areaId: string;
  note: string;
  status: 'requested' | 'in_progress' | 'done';
  createdAt: number;
  startedAt: number | null;
  completedAt: number | null;
}

interface DemoState {
  version: number;
  factories: Factory[];
  logs: LogEntry[];
  stockItems: DemoStockItem[];
  stockCounts: DemoStockCount[];
  stockWalks: DemoStockWalk[];
  users: DemoUser[];
  audit: DemoAuditRow[];
  currentEmail: string;
  nextIds: { item: number; count: number; walk: number; audit: number };
}

type QueryValue = string | null;

let state: DemoState | null = null;
let installed = false;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function retailFactory(): Factory {
  const template = WORKPLACE_TEMPLATES.find((t) => t.id === 'retail');
  if (!template) throw new Error('The small shop template is missing.');
  const factory = clone(template.factory);
  factory.name = 'Corner Store';
  return factory;
}

function buildSeedState(): DemoState {
  const now = Date.now();
  const factories = [retailFactory()];
  const factory = factories[0];
  const areasByName = new Map(factory.areas.map((a) => [a.name, a]));
  const next: DemoState = {
    version: DEMO_STATE_VERSION,
    factories,
    logs: [],
    stockItems: [],
    stockCounts: [],
    stockWalks: [],
    users: DEMO_SEED.users.map((u) => ({ ...u })),
    audit: [],
    currentEmail: MANAGER_EMAIL,
    nextIds: { item: 1, count: 1, walk: 1, audit: 1 },
  };

  const itemBySku = new Map<string, DemoStockItem>();
  const seededAt = now - 3 * 24 * 60 * 60 * 1000;
  for (const seed of DEMO_SEED.items) {
    const area = areasByName.get(seed.section);
    if (!area) continue;
    const countedAt = seed.quantity !== null && seed.countedAgoMinutes !== null
      ? now - seed.countedAgoMinutes * 60000
      : null;
    const item: DemoStockItem = {
      id: next.nextIds.item++,
      factoryId: factory.id,
      areaId: area.id,
      sku: seed.sku,
      name: seed.name,
      category: seed.section,
      unit: seed.unit,
      shelf: seed.shelf,
      notes: seed.notes,
      reorderLevel: seed.reorderLevel,
      targetLevel: seed.targetLevel,
      active: true,
      lastQuantity: seed.quantity,
      lastCountedAt: countedAt,
      lastWalkId: null,
      createdAt: seededAt,
      updatedAt: countedAt ?? seededAt,
    };
    next.stockItems.push(item);
    itemBySku.set(seed.sku, item);
    if (seed.quantity !== null && countedAt !== null) {
      next.stockCounts.push({
        id: next.nextIds.count++,
        itemId: item.id,
        quantity: seed.quantity,
        note: '',
        walkId: null,
        countedAt,
      });
    }
  }

  for (const seed of DEMO_SEED.walks) {
    const area = areasByName.get(seed.section);
    if (!area) continue;
    const walk: DemoStockWalk = {
      id: next.nextIds.walk++,
      factoryId: factory.id,
      areaId: area.id,
      note: seed.note,
      status: seed.status,
      createdAt: now - seed.createdAgoMinutes * 60000,
      startedAt: seed.startedAgoMinutes !== null ? now - seed.startedAgoMinutes * 60000 : null,
      completedAt: seed.completedAgoMinutes !== null ? now - seed.completedAgoMinutes * 60000 : null,
    };
    next.stockWalks.push(walk);
    for (const countSeed of seed.counts) {
      const item = itemBySku.get(countSeed.sku);
      if (!item) continue;
      const countedAt = now - countSeed.countedAgoMinutes * 60000;
      next.stockCounts.push({
        id: next.nextIds.count++,
        itemId: item.id,
        quantity: countSeed.quantity,
        note: countSeed.note,
        walkId: walk.id,
        countedAt,
      });
      item.lastQuantity = countSeed.quantity;
      item.lastCountedAt = countedAt;
      item.lastWalkId = walk.id;
      item.updatedAt = countedAt;
    }
  }

  for (const seed of DEMO_SEED.logs) {
    const area = areasByName.get(seed.area);
    const machine = area?.machines.find((m) => m.name === seed.machine);
    if (!area || !machine) continue;
    next.logs.push({
      factoryId: factory.id,
      areaId: area.id,
      machineId: machine.id,
      partId: undefined,
      logType: seed.logType,
      issueType: seed.issueType,
      description: seed.description,
      timestamp: now - seed.agoMinutes * 60000,
    });
  }
  next.logs.sort((a, b) => a.timestamp - b.timestamp);

  for (const row of DEMO_SEED.audit) {
    next.audit.push({
      id: next.nextIds.audit++,
      action: row.action,
      target_email: row.target_email,
      performed_by: row.performed_by,
      timestamp: now - row.agoMinutes * 60000,
    });
  }
  return next;
}

function persist() {
  if (!state) return;
  try {
    localStorage.setItem(DEMO_STATE_KEY, JSON.stringify(state));
  } catch {
    // Private browsing or blocked storage: the demo still works in memory.
  }
}

function getState(): DemoState {
  if (state) return state;
  try {
    const raw = localStorage.getItem(DEMO_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoState;
      if (parsed && parsed.version === DEMO_STATE_VERSION && Array.isArray(parsed.stockItems)) {
        state = parsed;
        return state;
      }
    }
  } catch {
    // Corrupt saved state falls through to a clean seed.
  }
  state = buildSeedState();
  persist();
  return state;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function fail(status: number, error: string): Response {
  return json({ error }, status);
}

function okResponse() {
  return json({ status: 'ok' });
}

function currentUser(st: DemoState): DemoUser {
  return st.users.find((u) => u.email === st.currentEmail) ?? st.users[0];
}

function requireManager(st: DemoState): Response | null {
  const user = currentUser(st);
  if (!user) return fail(401, 'Authentication required');
  if (user.role !== 'manager') return fail(403, 'Manager access required');
  return null;
}

function audit(st: DemoState, action: string, targetEmail: string, actor: string) {
  st.audit.push({
    id: st.nextIds.audit++,
    action,
    target_email: targetEmail,
    performed_by: actor,
    timestamp: Date.now(),
  });
}

// --- Factory helpers ---

function allAreas(st: DemoState) {
  const list: { factory: Factory; area: Factory['areas'][number] }[] = [];
  for (const factory of st.factories) {
    for (const area of factory.areas) list.push({ factory, area });
  }
  return list;
}

function areaExists(st: DemoState, factoryId: string, areaId: string): boolean {
  return allAreas(st).some(({ factory, area }) => factory.id === factoryId && area.id === areaId);
}

function findMachine(st: DemoState, machineId: string) {
  for (const factory of st.factories) {
    for (const area of factory.areas) {
      const machine = area.machines.find((m) => m.id === machineId);
      if (machine) return { factory, area, machine };
    }
  }
  return null;
}

// --- Stock helpers ---

function isAttention(item: DemoStockItem): boolean {
  return item.lastQuantity !== null && (
    item.lastQuantity === 0 ||
    (item.reorderLevel !== null && item.lastQuantity <= item.reorderLevel)
  );
}

function itemRow(item: DemoStockItem, walkQuantity?: number | null) {
  const { ...rest } = item;
  const base = {
    id: rest.id,
    factoryId: rest.factoryId,
    areaId: rest.areaId,
    sku: rest.sku,
    name: rest.name,
    category: rest.category,
    unit: rest.unit,
    shelf: rest.shelf,
    notes: rest.notes,
    reorderLevel: rest.reorderLevel,
    targetLevel: rest.targetLevel,
    active: rest.active,
    lastQuantity: rest.lastQuantity,
    lastCountedAt: rest.lastCountedAt,
    lastWalkId: rest.lastWalkId,
    createdAt: rest.createdAt,
    updatedAt: rest.updatedAt,
  };
  if (walkQuantity !== undefined) return { ...base, walkQuantity };
  return base;
}

const WALK_RANK: Record<DemoStockWalk['status'], number> = { in_progress: 0, requested: 1, done: 2 };

function sortWalks(walks: DemoStockWalk[]): DemoStockWalk[] {
  return [...walks].sort((a, b) => {
    const rank = WALK_RANK[a.status] - WALK_RANK[b.status];
    if (rank !== 0) return rank;
    const aTime = a.status === 'done' ? (a.completedAt ?? a.createdAt) : a.createdAt;
    const bTime = b.status === 'done' ? (b.completedAt ?? b.createdAt) : b.createdAt;
    return bTime - aTime;
  });
}

function walkRow(st: DemoState, walk: DemoStockWalk) {
  const itemsInArea = st.stockItems.filter(
    (i) => i.active && i.factoryId === walk.factoryId && i.areaId === walk.areaId,
  );
  const activeIds = new Set(itemsInArea.map((i) => i.id));
  const counts = st.stockCounts.filter((c) => c.walkId === walk.id);
  const counted = new Set(counts.filter((c) => activeIds.has(c.itemId)).map((c) => c.itemId));
  const lastCountAt = counts.reduce((max, c) => Math.max(max, c.countedAt), 0) || null;
  return {
    id: walk.id,
    factoryId: walk.factoryId,
    areaId: walk.areaId,
    note: walk.note,
    status: walk.status,
    createdAt: walk.createdAt,
    startedAt: walk.startedAt,
    completedAt: walk.completedAt,
    totalItems: itemsInArea.length,
    countedItems: counted.size,
    lastCountAt,
  };
}

function stockOverview(st: DemoState) {
  const now = Date.now();
  const staleCutoff = now - STALE_HOURS * 60 * 60 * 1000;
  const items = st.stockItems.filter((i) => i.active);
  const out = items.filter((i) => i.lastQuantity === 0).length;
  const low = items.filter(isAttention).length;
  const neverCounted = items.filter((i) => i.lastCountedAt === null).length;
  const stale = items.filter((i) => i.lastCountedAt !== null && i.lastCountedAt < staleCutoff).length;
  const countedRecent = items.filter((i) => i.lastCountedAt !== null && i.lastCountedAt >= staleCutoff).length;
  const lastCountAt = items.reduce((max, i) => (i.lastCountedAt && i.lastCountedAt > max ? i.lastCountedAt : max), 0) || null;
  const categories = Array.from(new Set(items.map((i) => i.category).filter(Boolean))).sort((a, b) => a.localeCompare(b));

  const walks = sortWalks(st.stockWalks).slice(0, 20).map((w) => walkRow(st, w));
  const needsOrder = items
    .filter(isAttention)
    .sort((a, b) => {
      const aZero = a.lastQuantity === 0 ? 0 : 1;
      const bZero = b.lastQuantity === 0 ? 0 : 1;
      if (aZero !== bZero) return aZero - bZero;
      const qty = (a.lastQuantity ?? 0) - (b.lastQuantity ?? 0);
      if (qty !== 0) return qty;
      return a.name.localeCompare(b.name);
    })
    .slice(0, 5)
    .map((i) => itemRow(i));

  const itemById = new Map(st.stockItems.map((i) => [i.id, i]));
  const recentRaw = [...st.stockCounts].sort((a, b) => b.countedAt - a.countedAt || b.id - a.id);
  const seen = new Set<number>();
  const recentCounts: {
    itemId: number; name: string; quantity: number; shelf: string; areaId: string; factoryId: string;
    walkId: number | null; countedAt: number;
  }[] = [];
  for (const c of recentRaw) {
    if (seen.has(c.itemId)) continue;
    const item = itemById.get(c.itemId);
    if (!item || !item.active) continue;
    seen.add(c.itemId);
    recentCounts.push({
      itemId: item.id,
      name: item.name,
      quantity: c.quantity,
      shelf: item.shelf,
      areaId: item.areaId,
      factoryId: item.factoryId,
      walkId: c.walkId,
      countedAt: c.countedAt,
    });
    if (recentCounts.length >= 5) break;
  }

  return {
    summary: {
      items: items.length,
      low,
      out,
      neverCounted,
      stale,
      countedRecent,
      lastCountAt,
      staleHours: STALE_HOURS,
      categories,
      openWalks: st.stockWalks.filter((w) => w.status === 'requested' || w.status === 'in_progress').length,
    },
    walks,
    needsOrder,
    recentCounts,
  };
}

function latestWalkCounts(st: DemoState, walkId: number): Map<number, number> {
  const map = new Map<number, { quantity: number; countedAt: number; id: number }>();
  for (const c of st.stockCounts) {
    if (c.walkId !== walkId) continue;
    const prev = map.get(c.itemId);
    if (!prev || c.countedAt > prev.countedAt || (c.countedAt === prev.countedAt && c.id > prev.id)) {
      map.set(c.itemId, { quantity: c.quantity, countedAt: c.countedAt, id: c.id });
    }
  }
  return new Map(Array.from(map.entries()).map(([itemId, value]) => [itemId, value.quantity]));
}

// --- CSV helpers ---

function normalizeHeader(value: string): string {
  return value.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function csvCell(value: unknown): string {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

function parseLevelCell(raw: string): { ok: boolean; value: number | null } {
  if (!raw.trim()) return { ok: true, value: null };
  const n = Number(raw.trim());
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000) return { ok: false, value: null };
  return { ok: true, value: n };
}

function validLevelInput(raw: unknown): string | null {
  if (raw === null || raw === undefined || raw === '') return null;
  return raw as string | null;
}

function buildExportCsv(st: DemoState, status: string, areaId: string) {
  const now = Date.now();
  const stale = now - STALE_HOURS * 60 * 60 * 1000;
  const factoryName = new Map(st.factories.map((f) => [f.id, f.name]));
  const areaNameById = new Map(allAreas(st).map(({ area }) => [area.id, area.name]));
  let rows = st.stockItems.filter((i) => i.active);
  if (areaId) rows = rows.filter((i) => i.areaId === areaId);
  if (status === 'low') rows = rows.filter(isAttention);
  else if (status === 'out') rows = rows.filter((i) => i.lastQuantity === 0);
  else if (status === 'uncounted') rows = rows.filter((i) => i.lastCountedAt === null);
  else if (status === 'stale') rows = rows.filter((i) => i.lastCountedAt !== null && i.lastCountedAt < stale);
  rows = [...rows].sort((a, b) => {
    if (a.areaId !== b.areaId) return a.areaId < b.areaId ? -1 : 1;
    const shelf = a.shelf.toLowerCase().localeCompare(b.shelf.toLowerCase());
    if (shelf !== 0) return shelf;
    return a.name.toLowerCase().localeCompare(b.name.toLowerCase());
  });

  const header = [
    'id', 'factory_id', 'factory_name', 'area_id', 'area_name', 'sku', 'name', 'category', 'unit',
    'shelf', 'quantity', 'reorder_level', 'target_level', 'suggested_order', 'stock_status',
    'counted_at', 'last_walk_id', 'notes',
  ];
  const lines = [header.join(',')];
  for (const item of rows) {
    const qty = item.lastQuantity;
    const out = qty === 0;
    const low = isAttention(item);
    const stockStatus = item.lastCountedAt === null
      ? 'never_counted'
      : low
        ? (out ? 'out' : 'low')
        : item.lastCountedAt < stale ? 'stale' : 'ok';
    let suggested: string | number = '';
    if (low && item.targetLevel !== null && qty !== null) suggested = Math.max(0, item.targetLevel - qty);
    lines.push([
      item.id, item.factoryId, factoryName.get(item.factoryId) ?? '', item.areaId,
      areaNameById.get(item.areaId) ?? '', item.sku, item.name, item.category, item.unit,
      item.shelf, qty ?? '', item.reorderLevel ?? '', item.targetLevel ?? '', suggested, stockStatus,
      item.lastCountedAt ? new Date(item.lastCountedAt).toISOString() : '',
      item.lastWalkId ?? '', item.notes,
    ].map(csvCell).join(','));
  }
  const label = ['low', 'out', 'uncounted', 'stale'].includes(status) ? status : 'all';
  return { csv: lines.join('\n') + '\n', filename: `stock-${label}.csv` };
}

// --- Route handlers ---

async function readBody(init?: RequestInit): Promise<any> {
  if (!init?.body) return undefined;
  if (typeof init.body === 'string') {
    if (!init.body) return undefined;
    try {
      return JSON.parse(init.body);
    } catch {
      return init.body;
    }
  }
  return undefined;
}

function handleAuth(st: DemoState, method: string, path: string, body: any): Response | null {
  if (method === 'GET' && path === '/api/auth/me') return json(currentUser(st));
  if (method === 'POST' && path === '/api/auth/dev-login') {
    const role = body?.role === 'manager' ? 'manager' : 'employee';
    const email = role === 'manager' ? MANAGER_EMAIL : STAFF_EMAIL;
    let user = st.users.find((u) => u.email === email);
    if (!user) {
      user = { email, name: role === 'manager' ? 'Shop Manager' : 'Shop Staff', role };
      st.users.push(user);
    }
    st.currentEmail = user.email;
    persist();
    return json({ email: user.email, name: user.name, role: user.role });
  }
  if (method === 'POST' && path === '/api/auth/logout') return okResponse();
  if (method === 'POST' && path === '/api/auth/google') {
    return fail(400, 'Google sign-in is switched off in the demo. Use the Manager and Staff switch at the top.');
  }
  return null;
}

function handleLogs(st: DemoState, method: string, path: string, body: any): Response | null {
  if (method === 'GET' && path === '/api/logs') {
    const denied = requireManager(st);
    if (denied) return denied;
    return json([...st.logs].sort((a, b) => b.timestamp - a.timestamp));
  }
  if (method === 'GET' && path === '/api/logs/open') {
    return json(openFailures(st.logs));
  }
  if (method === 'POST' && path === '/api/logs/sync') {
    if (!Array.isArray(body)) return fail(400, 'Expected an array of log entries');
    for (const entry of body) {
      st.logs.push({
        logType: entry.logType || 'failure',
        factoryId: entry.factoryId,
        areaId: entry.areaId,
        machineId: entry.machineId,
        partId: entry.partId || undefined,
        issueType: entry.issueType,
        description: entry.description || '',
        timestamp: Number(entry.timestamp) || Date.now(),
      });
    }
    st.logs.sort((a, b) => a.timestamp - b.timestamp);
    persist();
    return json({ status: 'ok', count: body.length }, 201);
  }
  return null;
}

function handleUsers(st: DemoState, method: string, path: string, body: any): Response | null {
  if (!path.startsWith('/api/users')) return null;
  if (method === 'GET' && path === '/api/users') {
    const denied = requireManager(st);
    if (denied) return denied;
    const users = [...st.users].sort((a, b) => {
      if (a.role !== b.role) return a.role === 'manager' ? -1 : 1;
      return a.email.localeCompare(b.email);
    });
    return json(users.map((u) => ({ email: u.email, name: u.name, role: u.role })));
  }
  if (method === 'GET' && path === '/api/users/audit') {
    const denied = requireManager(st);
    if (denied) return denied;
    return json([...st.audit].sort((a, b) => b.timestamp - a.timestamp).slice(0, 100));
  }
  if (method === 'POST' && path === '/api/users') {
    const denied = requireManager(st);
    if (denied) return denied;
    const actor = currentUser(st).email;
    const { email, role, name } = body ?? {};
    if (!email || !role) return fail(400, 'email and role are required');
    if (!['manager', 'employee'].includes(role)) return fail(400, 'role must be manager or employee');
    const normalized = String(email).trim().toLowerCase();
    if (st.users.some((u) => u.email === normalized)) return fail(409, 'This email is already registered.');
    st.users.push({ email: normalized, role, name: name || '' });
    audit(st, 'add_user', normalized, actor);
    persist();
    return json({ status: 'ok' }, 201);
  }
  const roleMatch = /^\/api\/users\/([^/]+)\/role$/.exec(path);
  if (method === 'PATCH' && roleMatch) {
    const denied = requireManager(st);
    if (denied) return denied;
    const actor = currentUser(st).email;
    const target = decodeURIComponent(roleMatch[1]);
    const role = body?.role;
    if (!role || !['manager', 'employee'].includes(role)) return fail(400, 'role must be manager or employee');
    if (target === actor) return fail(400, 'You cannot change your own role.');
    const targetUser = st.users.find((u) => u.email === target);
    if (!targetUser) return fail(404, 'User not found.');
    if (targetUser.role === 'manager' && role === 'employee') {
      const managers = st.users.filter((u) => u.role === 'manager').length;
      if (managers <= 1) return fail(400, 'Cannot demote the last manager.');
    }
    const previous = targetUser.role;
    targetUser.role = role;
    audit(st, `role_change:${previous}->${role}`, target, actor);
    persist();
    return okResponse();
  }
  const userMatch = /^\/api\/users\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && userMatch) {
    const denied = requireManager(st);
    if (denied) return denied;
    const actor = currentUser(st).email;
    const target = decodeURIComponent(userMatch[1]);
    if (target === actor) return fail(400, 'You cannot remove your own account.');
    const index = st.users.findIndex((u) => u.email === target);
    if (index < 0) return fail(404, 'User not found.');
    if (st.users[index].role === 'manager') {
      const managers = st.users.filter((u) => u.role === 'manager').length;
      if (managers <= 1) return fail(400, 'Cannot remove the last manager. Promote another user first.');
    }
    st.users.splice(index, 1);
    audit(st, 'remove_user', target, actor);
    persist();
    return okResponse();
  }
  return null;
}

function handleFactory(st: DemoState, method: string, path: string, body: any): Response | null {
  if (method === 'GET' && path === '/api/factory') return json(st.factories);
  if (method === 'POST' && path === '/api/factory/update') {
    const denied = requireManager(st);
    if (denied) return denied;
    if (!Array.isArray(body)) return fail(400, 'Expected an array of factories');
    st.factories = clone(body).map((f: Factory) => ({
      ...f,
      areas: (f.areas || []).map((a) => ({
        ...a,
        machines: (a.machines || []).map((m) => ({ ...m, retired: !!m.retired })),
      })),
    }));
    persist();
    return okResponse();
  }
  const areaMatch = /^\/api\/factory\/area\/([^/]+)\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && areaMatch) {
    const denied = requireManager(st);
    if (denied) return denied;
    const [, factoryId, areaId] = areaMatch.map(decodeURIComponent);
    const factory = st.factories.find((f) => f.id === factoryId);
    const area = factory?.areas.find((a) => a.id === areaId);
    if (!factory || !area) return fail(404, 'Area not found');
    const machineIds = new Set(area.machines.map((m) => m.id));
    if (st.logs.some((l) => machineIds.has(l.machineId))) {
      return fail(400, 'Cannot delete area: machines in this area have historical logs. Deleting would compromise audit integrity.');
    }
    factory.areas = factory.areas.filter((a) => a.id !== areaId);
    persist();
    return okResponse();
  }
  const machineMatch = /^\/api\/factory\/machine\/([^/]+)\/([^/]+)\/([^/]+)$/.exec(path);
  if (method === 'DELETE' && machineMatch) {
    const denied = requireManager(st);
    if (denied) return denied;
    const [, , , machineId] = machineMatch.map(decodeURIComponent);
    if (st.logs.some((l) => l.machineId === machineId)) {
      return fail(400, 'Cannot delete machine: this machine has historical logs. Deleting would compromise audit integrity.');
    }
    for (const factory of st.factories) {
      for (const area of factory.areas) {
        area.machines = area.machines.filter((m) => m.id !== machineId);
      }
    }
    persist();
    return okResponse();
  }
  const retireMatch = /^\/api\/factory\/machine\/([^/]+)\/(retire|reactivate)$/.exec(path);
  if (method === 'PATCH' && retireMatch) {
    const denied = requireManager(st);
    if (denied) return denied;
    const machineId = decodeURIComponent(retireMatch[1]);
    const found = findMachine(st, machineId);
    if (!found) return fail(404, 'Machine not found');
    found.machine.retired = retireMatch[2] === 'retire';
    persist();
    return okResponse();
  }
  return null;
}

function handleStock(st: DemoState, method: string, path: string, url: URL, body: any): Response | null {
  if (!path.startsWith('/api/stock/')) return null;

  if (method === 'GET' && path === '/api/stock/overview') {
    return json(stockOverview(st));
  }

  if (method === 'GET' && path === '/api/stock/items') {
    const q = (url.searchParams.get('q') || '').trim().slice(0, 120);
    const areaId = (url.searchParams.get('areaId') || '').trim();
    const status = url.searchParams.get('status') || 'all';
    const category = (url.searchParams.get('category') || '').trim();
    const sort = url.searchParams.get('sort') || 'shelf';
    const walkIdRaw = Number(url.searchParams.get('walkId'));
    const walkId = Number.isInteger(walkIdRaw) && walkIdRaw > 0 ? walkIdRaw : null;
    const limitRaw = Number(url.searchParams.get('limit'));
    const limit = Number.isInteger(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : 25;
    const pageRaw = Number(url.searchParams.get('page'));
    const page = Number.isInteger(pageRaw) && pageRaw > 0 ? pageRaw : 1;
    const notCountedInWalk = url.searchParams.get('notCountedInWalk') === '1';
    const staleCutoff = Date.now() - STALE_HOURS * 60 * 60 * 1000;

    const walkCounts = walkId ? latestWalkCounts(st, walkId) : null;

    let rows = st.stockItems.filter((item) => {
      if (!item.active) return false;
      if (areaId && item.areaId !== areaId) return false;
      if (category && item.category !== category) return false;
      if (q) {
        const term = q.toLowerCase();
        const haystack = `${item.name} ${item.sku} ${item.shelf} ${item.category}`.toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      if (status === 'low') {
        if (!isAttention(item)) return false;
      } else if (status === 'out') {
        if (item.lastQuantity !== 0) return false;
      } else if (status === 'uncounted') {
        if (item.lastCountedAt !== null) return false;
      } else if (status === 'stale') {
        if (item.lastCountedAt === null || item.lastCountedAt >= staleCutoff) return false;
      } else if (status === 'counted') {
        if (item.lastCountedAt === null || item.lastCountedAt < staleCutoff) return false;
      }
      if (walkCounts && notCountedInWalk && walkCounts.has(item.id)) return false;
      return true;
    });

    const compareText = (a: string, b: string) => a.toLowerCase().localeCompare(b.toLowerCase());
    rows = [...rows].sort((a, b) => {
      if (sort === 'name') {
        const name = compareText(a.name, b.name);
        return name !== 0 ? name : compareText(a.shelf, b.shelf);
      }
      if (sort === 'recent' || sort === 'stale') {
        const aNull = a.lastCountedAt === null ? 1 : 0;
        const bNull = b.lastCountedAt === null ? 1 : 0;
        if (aNull !== bNull) return aNull - bNull;
        if (a.lastCountedAt !== b.lastCountedAt) {
          return sort === 'recent'
            ? (b.lastCountedAt ?? 0) - (a.lastCountedAt ?? 0)
            : (a.lastCountedAt ?? 0) - (b.lastCountedAt ?? 0);
        }
        return compareText(a.name, b.name);
      }
      if (sort === 'qty') {
        const aNull = a.lastQuantity === null ? 1 : 0;
        const bNull = b.lastQuantity === null ? 1 : 0;
        if (aNull !== bNull) return aNull - bNull;
        if (a.lastQuantity !== b.lastQuantity) return (a.lastQuantity ?? 0) - (b.lastQuantity ?? 0);
        return compareText(a.name, b.name);
      }
      if (a.areaId !== b.areaId) return a.areaId < b.areaId ? -1 : 1;
      const shelf = compareText(a.shelf, b.shelf);
      return shelf !== 0 ? shelf : compareText(a.name, b.name);
    });

    const total = rows.length;
    const start = (page - 1) * limit;
    const pageRows = rows.slice(start, start + limit).map((item) => (
      walkCounts ? itemRow(item, walkCounts.get(item.id) ?? null) : itemRow(item)
    ));
    return json({ items: pageRows, total, page, limit, hasMore: page * limit < total });
  }

  if (method === 'POST' && path === '/api/stock/items') {
    const parsed = cleanStockItemInput(body);
    if (!parsed.ok) return fail(400, 'error' in parsed ? parsed.error : 'Invalid item.');
    const v = parsed.value;
    if (!areaExists(st, v.factoryId, v.areaId)) {
      return fail(400, 'That area does not belong to the selected site.');
    }
    let walkId: number | null = null;
    const rawWalkId = body?.walkId;
    if (rawWalkId !== undefined && rawWalkId !== null && rawWalkId !== '') {
      const parsedWalkId = Number(rawWalkId);
      if (!Number.isInteger(parsedWalkId) || parsedWalkId <= 0) return fail(400, 'Invalid walk-round.');
      const walk = st.stockWalks.find((w) => w.id === parsedWalkId);
      if (!walk || walk.factoryId !== v.factoryId || walk.areaId !== v.areaId) {
        return fail(400, 'That walk-round is for a different area.');
      }
      if (walk.status === 'done') return fail(400, 'That walk-round is already finished.');
      if (walk.status === 'requested') {
        walk.status = 'in_progress';
        walk.startedAt = Date.now();
      }
      walkId = parsedWalkId;
    }
    const now = Date.now();
    const item: DemoStockItem = {
      id: st.nextIds.item++,
      factoryId: v.factoryId,
      areaId: v.areaId,
      sku: v.sku,
      name: v.name,
      category: v.category,
      unit: v.unit,
      shelf: v.shelf,
      notes: v.notes,
      reorderLevel: v.reorderLevel,
      targetLevel: v.targetLevel,
      active: true,
      lastQuantity: null,
      lastCountedAt: null,
      lastWalkId: null,
      createdAt: now,
      updatedAt: now,
    };
    st.stockItems.push(item);
    if (v.initialQuantity !== null) {
      st.stockCounts.push({
        id: st.nextIds.count++, itemId: item.id, quantity: v.initialQuantity,
        note: 'Initial count', walkId, countedAt: now,
      });
      item.lastQuantity = v.initialQuantity;
      item.lastCountedAt = now;
      item.lastWalkId = walkId;
    }
    persist();
    return json(itemRow(item), 201);
  }

  const itemIdMatch = /^\/api\/stock\/items\/(\d+)$/.exec(path);
  if (itemIdMatch && method === 'PATCH') {
    const denied = requireManager(st);
    if (denied) return denied;
    const id = Number(itemIdMatch[1]);
    const existing = st.stockItems.find((i) => i.id === id);
    if (!existing) return fail(404, 'Item not found.');
    const input = body || {};
    const parsed = cleanStockItemInput({
      factoryId: input.factoryId ?? existing.factoryId,
      areaId: input.areaId ?? existing.areaId,
      name: input.name ?? existing.name,
      sku: input.sku ?? existing.sku,
      category: input.category ?? existing.category,
      unit: input.unit ?? existing.unit,
      shelf: input.shelf ?? existing.shelf,
      notes: input.notes ?? existing.notes,
      reorderLevel: input.reorderLevel !== undefined ? validLevelInput(input.reorderLevel) : existing.reorderLevel,
      targetLevel: input.targetLevel !== undefined ? validLevelInput(input.targetLevel) : existing.targetLevel,
    });
    if (!parsed.ok) return fail(400, 'error' in parsed ? parsed.error : 'Invalid item.');
    const v = parsed.value;
    if (!areaExists(st, v.factoryId, v.areaId)) {
      return fail(400, 'That area does not belong to the selected site.');
    }
    const active = input.active === undefined ? existing.active : Boolean(input.active);
    Object.assign(existing, {
      factoryId: v.factoryId, areaId: v.areaId, sku: v.sku, name: v.name, category: v.category,
      unit: v.unit, shelf: v.shelf, notes: v.notes, reorderLevel: v.reorderLevel,
      targetLevel: v.targetLevel, active, updatedAt: Date.now(),
    });
    persist();
    return json(itemRow(existing));
  }

  if (itemIdMatch && method === 'DELETE') {
    const denied = requireManager(st);
    if (denied) return denied;
    const id = Number(itemIdMatch[1]);
    const index = st.stockItems.findIndex((i) => i.id === id);
    if (index < 0) return fail(404, 'Item not found.');
    st.stockItems.splice(index, 1);
    st.stockCounts = st.stockCounts.filter((c) => c.itemId !== id);
    persist();
    return okResponse();
  }

  if (method === 'POST' && path === '/api/stock/counts') {
    const parsed = cleanCountInput(body);
    if (!parsed.ok) return fail(400, 'error' in parsed ? parsed.error : 'Invalid count.');
    const v = parsed.value;
    const item = st.stockItems.find((i) => i.id === v.itemId && i.active);
    if (!item) return fail(404, 'Item not found.');
    if (v.walkId) {
      const walk = st.stockWalks.find((w) => w.id === v.walkId);
      if (!walk || walk.factoryId !== item.factoryId || walk.areaId !== item.areaId) {
        return fail(400, 'That walk-round is for a different area.');
      }
      if (walk.status === 'done') return fail(400, 'That walk-round is already finished.');
      if (walk.status === 'requested') {
        walk.status = 'in_progress';
        walk.startedAt = Date.now();
      }
    }
    const now = Date.now();
    st.stockCounts.push({
      id: st.nextIds.count++, itemId: item.id, quantity: v.quantity,
      note: v.note, walkId: v.walkId, countedAt: now,
    });
    item.lastQuantity = v.quantity;
    item.lastCountedAt = now;
    item.lastWalkId = v.walkId;
    item.updatedAt = now;
    persist();
    const walk = v.walkId ? st.stockWalks.find((w) => w.id === v.walkId) : null;
    return json({
      item: itemRow(item),
      walk: walk ? walkRow(st, walk) : null,
    }, 201);
  }

  if (method === 'GET' && path === '/api/stock/walks') {
    return json(sortWalks(st.stockWalks).slice(0, 40).map((w) => walkRow(st, w)));
  }

  if (method === 'POST' && path === '/api/stock/walks') {
    const denied = requireManager(st);
    if (denied) return denied;
    const parsed = cleanWalkRequest(body);
    if (!parsed.ok) return fail(400, 'error' in parsed ? parsed.error : 'Invalid walk-round request.');
    const v = parsed.value;
    if (!areaExists(st, v.factoryId, v.areaId)) {
      return fail(400, 'That area does not belong to the selected site.');
    }
    const walk: DemoStockWalk = {
      id: st.nextIds.walk++, factoryId: v.factoryId, areaId: v.areaId, note: v.note,
      status: 'requested', createdAt: Date.now(), startedAt: null, completedAt: null,
    };
    st.stockWalks.push(walk);
    persist();
    return json(walkRow(st, walk), 201);
  }

  const walkActionMatch = /^\/api\/stock\/walks\/(\d+)\/(start|complete)$/.exec(path);
  if (method === 'POST' && walkActionMatch) {
    const id = Number(walkActionMatch[1]);
    const action = walkActionMatch[2];
    const walk = st.stockWalks.find((w) => w.id === id);
    if (!walk) return fail(404, 'Walk-round not found.');
    if (action === 'start') {
      if (walk.status === 'done') return fail(400, 'This walk-round is already finished.');
      if (walk.status === 'requested') {
        walk.status = 'in_progress';
        walk.startedAt = Date.now();
      }
    } else if (walk.status !== 'done') {
      const now = Date.now();
      walk.status = 'done';
      walk.startedAt = walk.startedAt ?? now;
      walk.completedAt = now;
    }
    persist();
    return json(walkRow(st, walk));
  }

  const walkIdMatch = /^\/api\/stock\/walks\/(\d+)$/.exec(path);
  if (walkIdMatch && method === 'DELETE') {
    const denied = requireManager(st);
    if (denied) return denied;
    const id = Number(walkIdMatch[1]);
    const walk = st.stockWalks.find((w) => w.id === id);
    if (!walk) return fail(404, 'Walk-round not found.');
    for (const count of st.stockCounts) if (count.walkId === id) count.walkId = null;
    for (const item of st.stockItems) if (item.lastWalkId === id) item.lastWalkId = null;
    st.stockWalks = st.stockWalks.filter((w) => w.id !== id);
    persist();
    return okResponse();
  }

  if (method === 'POST' && path === '/api/stock/import') {
    const denied = requireManager(st);
    if (denied) return denied;
    const csv = typeof body?.csv === 'string' ? body.csv : '';
    if (!csv.trim()) return fail(400, 'Paste or upload a CSV file first.');
    const rows = parseCsv(csv);
    if (rows.length < 2) return fail(400, 'The CSV needs a header row and at least one item.');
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
    if (idx.name < 0) return fail(400, 'The CSV needs a name column (name, item or product).');
    const dataRows = rows.slice(1);
    if (dataRows.length > 30000) return fail(400, 'That is more than 30,000 rows. Split the file and import it in parts.');
    const factoryId = cleanText(body?.factoryId, 60);
    const factory = st.factories.find((f) => f.id === factoryId);
    if (!factory) return fail(400, 'Choose a site to import into.');

    const ensureArea = (raw: string, fallback: string | null): string | null => {
      const key = raw.trim();
      if (!key) return fallback;
      const lower = key.toLowerCase();
      for (const a of factory.areas) {
        if (a.id.toLowerCase() === lower) return a.id;
      }
      for (const a of factory.areas) {
        if (a.name.trim().toLowerCase() === lower) return a.id;
      }
      let maxAreaNum = 0;
      for (const f of st.factories) {
        for (const a of f.areas) {
          const m = /^A-(\d+)$/.exec(a.id);
          if (m) maxAreaNum = Math.max(maxAreaNum, Number(m[1]));
        }
      }
      const id = `A-${maxAreaNum + 100}`;
      factory.areas.push({ id, name: key.slice(0, 80), machines: [] });
      return id;
    };
    const findExisting = (sku: string, name: string, hasArea: boolean, areaId: string | null) => {
      if (sku) {
        const bySku = st.stockItems.find((i) => i.factoryId === factoryId && i.sku.toLowerCase() === sku.toLowerCase());
        if (bySku) return bySku;
      }
      if (hasArea && areaId) {
        const byArea = st.stockItems.find(
          (i) => i.factoryId === factoryId && i.areaId === areaId && i.name.toLowerCase() === name.toLowerCase(),
        );
        if (byArea) return byArea;
      }
      if (!hasArea) {
        const byName = st.stockItems.find((i) => i.factoryId === factoryId && i.name.toLowerCase() === name.toLowerCase());
        if (byName) return byName;
      }
      return undefined;
    };

    const snapshot = clone(st);
    let added = 0;
    let updated = 0;
    let skipped = 0;
    const errors: { row: number; error: string }[] = [];
    const now = Date.now();
    try {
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
        if (hasArea) areaId = ensureArea(rawArea, null);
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
          existing.name = name;
          if (sku) existing.sku = sku;
          const category = cell(idx.category);
          if (category) existing.category = category.slice(0, 80);
          const unit = cell(idx.unit);
          if (unit) existing.unit = unit.slice(0, 40);
          const shelf = cell(idx.shelf);
          if (shelf) existing.shelf = shelf.slice(0, 120);
          const notes = cell(idx.notes);
          if (notes) existing.notes = notes.slice(0, 500);
          if (hasArea && areaId) existing.areaId = areaId;
          if (reorderCell) existing.reorderLevel = reorderParsed.value;
          if (targetCell) existing.targetLevel = targetParsed.value;
          const activeCell = cell(idx.active);
          if (activeCell) {
            const off = ['0', 'false', 'no', 'inactive', 'n'].includes(activeCell.toLowerCase());
            existing.active = !off;
          }
          existing.updatedAt = now;
          if (quantity !== null) {
            st.stockCounts.push({
              id: st.nextIds.count++, itemId: existing.id, quantity, note: 'CSV import',
              walkId: null, countedAt: now,
            });
            existing.lastQuantity = quantity;
            existing.lastCountedAt = now;
          }
          updated++;
        } else {
          const resolvedArea = hasArea && areaId ? areaId : ensureArea('Unassigned', null);
          if (!resolvedArea) {
            skipped++;
            continue;
          }
          const parsed = cleanStockItemInput({
            factoryId, areaId: resolvedArea, name, sku,
            category: cell(idx.category), unit: cell(idx.unit), shelf: cell(idx.shelf),
            notes: cell(idx.notes), reorderLevel: reorderCell || null, targetLevel: targetCell || null,
            initialQuantity: quantity,
          });
          if (!parsed.ok) {
            skipped++;
            if (errors.length < 10) errors.push({ row: rowNumber, error: 'error' in parsed ? parsed.error : 'Invalid item.' });
            continue;
          }
          const v = parsed.value;
          const item: DemoStockItem = {
            id: st.nextIds.item++,
            factoryId: v.factoryId, areaId: v.areaId, sku: v.sku, name: v.name,
            category: v.category, unit: v.unit, shelf: v.shelf, notes: v.notes,
            reorderLevel: v.reorderLevel, targetLevel: v.targetLevel, active: true,
            lastQuantity: null, lastCountedAt: null, lastWalkId: null,
            createdAt: now, updatedAt: now,
          };
          st.stockItems.push(item);
          if (v.initialQuantity !== null) {
            st.stockCounts.push({
              id: st.nextIds.count++, itemId: item.id, quantity: v.initialQuantity,
              note: 'CSV import', walkId: null, countedAt: now,
            });
            item.lastQuantity = v.initialQuantity;
            item.lastCountedAt = now;
          }
          added++;
        }
      }
    } catch {
      state = snapshot;
      return fail(500, 'The import failed partway through and nothing was saved.');
    }
    persist();
    return json({ added, updated, skipped, errors, total: added + updated });
  }

  if (method === 'GET' && path === '/api/stock/export.csv') {
    const denied = requireManager(st);
    if (denied) return denied;
    const status = url.searchParams.get('status') || 'all';
    const areaId = (url.searchParams.get('areaId') || '').trim();
    const { csv, filename } = buildExportCsv(st, status, areaId);
    return new Response(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  }

  return null;
}

async function handleRequest(url: URL, init?: RequestInit): Promise<Response> {
  const st = getState();
  const method = (init?.method || 'GET').toUpperCase();
  const path = url.pathname;
  const body = method === 'GET' || method === 'HEAD' ? undefined : await readBody(init);

  const handlers = [
    () => handleAuth(st, method, path, body),
    () => handleLogs(st, method, path, body),
    () => handleUsers(st, method, path, body),
    () => handleFactory(st, method, path, body),
    () => handleStock(st, method, path, url, body),
  ];
  for (const handler of handlers) {
    const response = handler();
    if (response) return response;
  }
  return fail(404, 'This endpoint is not part of the browser-only demo.');
}

export function installDemoBackend() {
  if (installed) return;
  installed = true;
  getState();
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    let target = '';
    if (typeof input === 'string') target = input;
    else if (input instanceof URL) target = input.href;
    else if (input instanceof Request) target = input.url;
    const url = new URL(target, window.location.href);
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      return handleRequest(url, init);
    }
    return realFetch(input, init);
  };
}

