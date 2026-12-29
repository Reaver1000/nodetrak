export type InventoryStatus = 'present' | 'gone';

export interface InventoryInput {
  factoryId?: unknown;
  areaId?: unknown;
  itemName?: unknown;
  quantity?: unknown;
  locationNote?: unknown;
  notes?: unknown;
  note?: unknown;
}

export interface CleanInventoryInput {
  factoryId: string;
  areaId: string;
  itemName: string;
  quantity: string;
  locationNote: string;
  notes: string;
}

export type CleanInventoryResult =
  | { ok: true; value: CleanInventoryInput }
  | { ok: false; error: string };

function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Validate a spot-inventory observation. Inventory is a lightweight memory
 * aid for what someone saw in an area, so only the area and an item name are
 * required; everything else is optional context.
 */
export function cleanInventoryInput(input: InventoryInput | null | undefined): CleanInventoryResult {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid observation.' };
  }
  const factoryId = cleanText(input.factoryId, 60);
  const areaId = cleanText(input.areaId, 60);
  const itemName = cleanText(input.itemName, 120);
  if (!factoryId || !areaId) {
    return { ok: false, error: 'Choose an area first.' };
  }
  if (!itemName) {
    return { ok: false, error: 'Give the item a name.' };
  }
  return {
    ok: true,
    value: {
      factoryId,
      areaId,
      itemName,
      quantity: cleanText(input.quantity, 60),
      locationNote: cleanText(input.locationNote, 200),
      notes: cleanText(input.notes, 500),
    },
  };
}

export function isInventoryStatus(value: unknown): value is InventoryStatus {
  return value === 'present' || value === 'gone';
}

export interface CleanWalkRequest {
  factoryId: string;
  areaId: string;
  note: string;
}

export type CleanWalkResult =
  | { ok: true; value: CleanWalkRequest }
  | { ok: false; error: string };

/**
 * Validate a manager's request for a staff walk-round in one area. The note
 * is optional and e.g. "when it is quiet" or "focus on the back of the store".
 */
export function cleanWalkRequest(input: InventoryInput | null | undefined): CleanWalkResult {
  if (!input || typeof input !== 'object') {
    return { ok: false, error: 'Invalid walk-round request.' };
  }
  const factoryId = cleanText(input.factoryId, 60);
  const areaId = cleanText(input.areaId, 60);
  if (!factoryId || !areaId) {
    return { ok: false, error: 'Choose an area for the walk-round.' };
  }
  return {
    ok: true,
    value: { factoryId, areaId, note: cleanText(input.note ?? input.notes, 240) },
  };
}
