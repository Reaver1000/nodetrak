import { openDB, IDBPDatabase } from 'idb';

const DB_NAME = 'nodetrak_db';
const STORE_NAME = 'pending_logs';

export interface LogEntry {
  id?: number;
  logType: 'failure' | 'resolution';
  factoryId: string;
  areaId: string;
  machineId: string;
  partId?: string;
  issueType: string;
  description: string;
  timestamp: number;
}

export async function initDB(): Promise<IDBPDatabase> {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    },
  });
}

export async function saveLogLocally(log: Omit<LogEntry, 'id'>) {
  const db = await initDB();
  return db.add(STORE_NAME, log);
}

export async function getPendingLogs(): Promise<LogEntry[]> {
  const db = await initDB();
  return db.getAll(STORE_NAME);
}

export async function clearSyncedLogs(ids: number[]) {
  const db = await initDB();
  const tx = db.transaction(STORE_NAME, 'readwrite');
  for (const id of ids) {
    await tx.store.delete(id);
  }
  await tx.done;
}

export async function clearAllLogs() {
  const db = await initDB();
  await db.clear(STORE_NAME);
}
