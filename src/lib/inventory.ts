export type WalkStatus = 'requested' | 'in_progress' | 'done';

export interface WalkInput {
  factoryId?: unknown;
  areaId?: unknown;
  note?: unknown;
  notes?: unknown;
}

export interface CleanWalkRequest {
  factoryId: string;
  areaId: string;
  note: string;
}

export type CleanWalkResult =
  | { ok: true; value: CleanWalkRequest }
  | { ok: false; error: string };

export interface StockItemInput {
  factoryId?: unknown;
  areaId?: unknown;
  name?: unknown;
  itemName?: unknown;
  sku?: unknown;
  category?: unknown;
  unit?: unknown;
  shelf?: unknown;
  location?: unknown;
  locationNote?: unknown;
  notes?: unknown;
  reorderLevel?: unknown;
  targetLevel?: unknown;
  initialQuantity?: unknown;
}

export interface CleanStockItem {
  factoryId: string;
  areaId: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  shelf: string;
  notes: string;
  reorderLevel: number | null;
  targetLevel: number | null;
  initialQuantity: number | null;
}

export type CleanStockItemResult =
  | { ok: true; value: CleanStockItem }
  | { ok: false; error: string };

export interface CountInput {
  itemId?: unknown;
  quantity?: unknown;
  note?: unknown;
  walkId?: unknown;
}

export interface CleanCount {
  itemId: number;
  quantity: number;
  note: string;
  walkId: number | null;
}

export type CleanCountResult =
  | { ok: true; value: CleanCount }
  | { ok: false; error: string };

export function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

function parseLevel(value: unknown): { value: number | null; error?: string } {
  if (value === null || value === undefined || value === '') return { value: null };
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 1_000_000) {
    return { value: null, error: 'Levels must be whole numbers between 0 and 1,000,000.' };
  }
  return { value: n };
}

/**
 * Validate a catalogue item. For a small store a row can be as thin as a name
 * and a location in the shop; SKU, category, unit and reorder levels are
 * optional so importing a full supplier price list does not require tidying it
 * first.
 */
export function cleanStockItemInput(input: StockItemInput | null | undefined): CleanStockItemResult {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid item.' };
  }
  const factoryId = cleanText(input.factoryId, 60);
  const areaId = cleanText(input.areaId, 60);
  const name = cleanText(input.name ?? input.itemName, 160);
  if (!factoryId || !areaId) return { ok: false, error: 'Choose an area first.' };
  if (!name) return { ok: false, error: 'Give the item a name.' };
  const reorderLevel = parseLevel(input.reorderLevel);
  if (reorderLevel.error) return { ok: false, error: reorderLevel.error };
  const targetLevel = parseLevel(input.targetLevel);
  if (targetLevel.error) return { ok: false, error: targetLevel.error };
  let initialQuantity: number | null = null;
  if (input.initialQuantity !== undefined && input.initialQuantity !== null && input.initialQuantity !== '') {
    const n = Number(input.initialQuantity);
    if (!Number.isInteger(n) || n < 0 || n > 1_000_000) {
      return { ok: false, error: 'Initial count must be a whole number of zero or more.' };
    }
    initialQuantity = n;
  }
  return {
    ok: true,
    value: {
      factoryId,
      areaId,
      name,
      sku: cleanText(input.sku, 80),
      category: cleanText(input.category, 80),
      unit: cleanText(input.unit, 40),
      shelf: cleanText(input.shelf ?? input.location ?? input.locationNote, 120),
      notes: cleanText(input.notes, 500),
      reorderLevel: reorderLevel.value,
      targetLevel: targetLevel.value,
      initialQuantity,
    },
  };
}

export function cleanCountInput(input: CountInput | null | undefined): CleanCountResult {
  if (!input || typeof input !== 'object') return { ok: false, error: 'Invalid count.' };
  const itemId = Number(input.itemId);
  if (!Number.isInteger(itemId) || itemId <= 0) return { ok: false, error: 'Invalid item.' };
  const quantity = Number(input.quantity);
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 1_000_000) {
    return { ok: false, error: 'Enter the count as a whole number of zero or more.' };
  }
  let walkId: number | null = null;
  if (input.walkId !== undefined && input.walkId !== null && input.walkId !== '') {
    const n = Number(input.walkId);
    if (!Number.isInteger(n) || n <= 0) return { ok: false, error: 'Invalid walk-round.' };
    walkId = n;
  }
  return { ok: true, value: { itemId, quantity, note: cleanText(input.note, 200), walkId } };
}

/**
 * Validate a manager's request for a staff walk-round in one area, e.g.
 * "when it is quiet, check the back of the store cupboard".
 */
export function cleanWalkRequest(input: WalkInput | null | undefined): CleanWalkResult {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid walk-round request.' };
  }
  const factoryId = cleanText(input.factoryId, 60);
  const areaId = cleanText(input.areaId, 60);
  if (!factoryId || !areaId) return { ok: false, error: 'Choose an area for the walk-round.' };
  return {
    ok: true,
    value: { factoryId, areaId, note: cleanText(input.note ?? input.notes, 240) },
  };
}

export function isWalkStatus(value: unknown): value is WalkStatus {
  return value === 'requested' || value === 'in_progress' || value === 'done';
}

/**
 * Small RFC-4180-style CSV parser: quoted fields, escaped quotes, commas and
 * newlines inside fields, CRLF or LF line endings. Good enough for supplier
 * stock lists exported from Excel.
 */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const input = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"') {
        if (input[i + 1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field); field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((cell) => cell.trim() !== '')) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim() !== '')) rows.push(row);
  }
  return rows;
}
