import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// DB_PATH lets a deployed environment point the database at a persistent
// volume (e.g. /data/nodetrak.db); falls back to the project root locally.
const dbPath = process.env.DB_PATH || path.join(__dirname, '..', 'nodetrak.db');

const db = new Database(dbPath);

// WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Create tables if they don't exist
db.exec(`
  CREATE TABLE IF NOT EXISTS factories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    terminology TEXT,
    issue_types TEXT
  );

  CREATE TABLE IF NOT EXISTS areas (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    factory_id TEXT NOT NULL,
    FOREIGN KEY (factory_id) REFERENCES factories(id)
  );

  CREATE TABLE IF NOT EXISTS machines (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    area_id TEXT NOT NULL,
    retired INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (area_id) REFERENCES areas(id)
  );

  CREATE TABLE IF NOT EXISTS parts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    machine_id TEXT NOT NULL,
    FOREIGN KEY (machine_id) REFERENCES machines(id)
  );

  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    log_type TEXT NOT NULL DEFAULT 'failure',
    factory_id TEXT NOT NULL,
    area_id TEXT NOT NULL,
    machine_id TEXT NOT NULL,
    part_id TEXT,
    issue_type TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    timestamp INTEGER NOT NULL
  );

  -- Store inventory built from frequent staff counts. stock_items is the
  -- catalogue; stock_counts is the anonymous history of what was on the shelf
  -- when someone looked. The last_* columns are a cache of the newest count so
  -- list filters stay fast with a full shop catalogue.
  CREATE TABLE IF NOT EXISTS stock_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    factory_id TEXT NOT NULL,
    area_id TEXT NOT NULL,
    sku TEXT NOT NULL DEFAULT '',
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT '',
    unit TEXT NOT NULL DEFAULT '',
    shelf TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    reorder_level INTEGER,
    target_level INTEGER,
    active INTEGER NOT NULL DEFAULT 1,
    last_quantity INTEGER,
    last_counted_at INTEGER,
    last_walk_id INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_stock_items_area ON stock_items (factory_id, area_id, active);
  CREATE INDEX IF NOT EXISTS idx_stock_items_name ON stock_items (name);
  CREATE INDEX IF NOT EXISTS idx_stock_items_sku ON stock_items (sku);
  CREATE INDEX IF NOT EXISTS idx_stock_items_counted ON stock_items (last_counted_at);

  CREATE TABLE IF NOT EXISTS stock_counts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    walk_id INTEGER,
    counted_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_stock_counts_item ON stock_counts (item_id, counted_at DESC);
  CREATE INDEX IF NOT EXISTS idx_stock_counts_walk ON stock_counts (walk_id);
  CREATE INDEX IF NOT EXISTS idx_stock_counts_at ON stock_counts (counted_at);

  CREATE TABLE IF NOT EXISTS stock_walks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    factory_id TEXT NOT NULL,
    area_id TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'requested',
    created_at INTEGER NOT NULL,
    started_at INTEGER,
    completed_at INTEGER
  );
  CREATE INDEX IF NOT EXISTS idx_stock_walks_status ON stock_walks (status, created_at);
`);

// The first loose-inventory prototype stored free-form observations. The stock
// model above replaces those two tables; remove the old ones on startup so a
// local dev database does not keep dead tables around.
db.exec(`
  DROP TABLE IF EXISTS inventory_items;
  DROP TABLE IF EXISTS inventory_walks;
`);

// Migration: add retired column to machines if it doesn't exist yet (SQLite 3.37+)
const machineColumns = db.prepare("PRAGMA table_info(machines)").all() as { name: string }[];
if (!machineColumns.some(c => c.name === 'retired')) {
  db.exec("ALTER TABLE machines ADD COLUMN retired INTEGER NOT NULL DEFAULT 0");
}

// Migration: add terminology column to factories if it doesn't exist yet.
// Holds the manager's custom level wording (e.g. "Station" for "Machine") as
// JSON, or NULL where the generic defaults apply.
const factoryColumns = db.prepare("PRAGMA table_info(factories)").all() as { name: string }[];
if (!factoryColumns.some(c => c.name === 'terminology')) {
  db.exec("ALTER TABLE factories ADD COLUMN terminology TEXT");
}
// Workplace-specific issue types chosen through a setup template, stored as
// JSON [{ id, name }]. NULL falls back to the generic defaults in the client.
if (!factoryColumns.some(c => c.name === 'issue_types')) {
  db.exec("ALTER TABLE factories ADD COLUMN issue_types TEXT");
}

// Seed default factory data if the factories table is empty
const factoryCount = db.prepare('SELECT COUNT(*) as count FROM factories').get() as { count: number };

if (factoryCount.count === 0) {
  const insertFactory = db.prepare('INSERT INTO factories (id, name) VALUES (?, ?)');
  const insertArea = db.prepare('INSERT INTO areas (id, name, factory_id) VALUES (?, ?, ?)');
  const insertMachine = db.prepare('INSERT INTO machines (id, name, area_id) VALUES (?, ?, ?)');
  const insertPart = db.prepare('INSERT INTO parts (id, name, machine_id) VALUES (?, ?, ?)');

  const seed = db.transaction(() => {
    // A small fabrication-and-assembly workshop, laid out left-to-right as
    // material moves through it: goods arrive at the loading dock, pass through
    // incoming inspection into the raw-material store, then into processing,
    // assembly, packaging and finally dispatch. The area and machine codes are
    // grouped by stage so the flow is legible: A-1xx goods in, A-2xx store,
    // A-3xx processing, A-4xx assembly, A-5xx packaging, A-6xx dispatch.
    insertFactory.run('F-01', 'Meridian Precision Works');

    const areas: [string, string][] = [
      ['A-100', 'Goods In'],
      ['A-200', 'Raw Material Store'],
      ['A-300', 'Processing'],
      ['A-400', 'Assembly'],
      ['A-500', 'Packaging & Labeling'],
      ['A-600', 'Dispatch'],
    ];
    for (const [id, name] of areas) insertArea.run(id, name, 'F-01');

    const machines: [string, string, string][] = [
      ['M-101', 'Loading Dock Roller Door', 'A-100'],
      ['M-102', 'Goods-In Inspection Bench', 'A-100'],
      ['M-201', 'Infeed Conveyor', 'A-200'],
      ['M-202', 'Stock Lifter', 'A-200'],
      ['M-301', 'Conveyor A', 'A-300'],
      ['M-302', 'CNC Mill', 'A-300'],
      ['M-303', 'Hydraulic Press', 'A-300'],
      ['M-304', 'Bandsaw', 'A-300'],
      ['M-401', 'Assembly Bench 1', 'A-400'],
      ['M-402', 'Assembly Bench 2', 'A-400'],
      ['M-403', 'Spot Welder', 'A-400'],
      ['M-501', 'Packaging Machine', 'A-500'],
      ['M-502', 'Labeling Machine', 'A-500'],
      ['M-503', 'Pallet Wrapper', 'A-500'],
      ['M-601', 'Dispatch Roller Door', 'A-600'],
      ['M-602', 'Outfeed Conveyor', 'A-600'],
    ];
    for (const [id, name, areaId] of machines) insertMachine.run(id, name, areaId);

    const parts: [string, string, string][] = [
      ['P-101-1', 'Door Motor', 'M-101'],
      ['P-101-2', 'Safety Sensor', 'M-101'],
      ['P-201-1', 'Drive Motor', 'M-201'],
      ['P-201-2', 'Belt', 'M-201'],
      ['P-202-1', 'Hydraulic Ram', 'M-202'],
      ['P-202-2', 'Safety Valve', 'M-202'],
      ['P-301-1', 'Motor', 'M-301'],
      ['P-301-2', 'Belt', 'M-301'],
      ['P-301-3', 'Drive Sprocket', 'M-301'],
      ['P-302-1', 'Spindle', 'M-302'],
      ['P-302-2', 'Coolant Pump', 'M-302'],
      ['P-303-1', 'Pump', 'M-303'],
      ['P-303-2', 'Valve', 'M-303'],
      ['P-304-1', 'Blade', 'M-304'],
      ['P-304-2', 'Guard Switch', 'M-304'],
      ['P-401-1', 'Pneumatic Driver', 'M-401'],
      ['P-403-1', 'Electrode Tips', 'M-403'],
      ['P-403-2', 'Coolant Line', 'M-403'],
      ['P-501-1', 'Sealer', 'M-501'],
      ['P-501-2', 'Film Roll', 'M-501'],
      ['P-502-1', 'Print Head', 'M-502'],
      ['P-502-2', 'Label Roller', 'M-502'],
      ['P-503-1', 'Turntable Motor', 'M-503'],
      ['P-601-1', 'Door Motor', 'M-601'],
      ['P-602-1', 'Drive Motor', 'M-602'],
      ['P-602-2', 'Belt', 'M-602'],
    ];
    for (const [id, name, machineId] of parts) insertPart.run(id, name, machineId);
  });

  seed();
  // Quiet under test: auth-middleware.test.ts re-imports this module once per
  // environment case, so this line would otherwise repeat for every test and
  // bury the actual results. Keyed on VITEST rather than NODE_ENV because those
  // tests deliberately set NODE_ENV to 'production' and 'development'.
  if (!process.env.VITEST) {
    console.log('Database seeded with default factory structure.');
  }
}

export default db;
