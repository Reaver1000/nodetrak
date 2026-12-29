import { describe, it, expect } from 'vitest';
import {
  cleanStockItemInput, cleanCountInput, cleanWalkRequest, parseCsv, isWalkStatus,
} from '../../src/lib/inventory';

describe('stock inventory helpers', () => {
  it('validates a stock item and trims optional fields', () => {
    const res = cleanStockItemInput({
      factoryId: 'F-01',
      areaId: 'A-100',
      name: '  Baked beans 400g  ',
      sku: ' BE-400 ',
      category: 'Dry goods',
      unit: 'tin',
      shelf: 'Aisle 2, shelf B',
      reorderLevel: '4',
      targetLevel: '12',
      initialQuantity: '7',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.name).toBe('Baked beans 400g');
      expect(res.value.sku).toBe('BE-400');
      expect(res.value.shelf).toBe('Aisle 2, shelf B');
      expect(res.value.reorderLevel).toBe(4);
      expect(res.value.targetLevel).toBe(12);
      expect(res.value.initialQuantity).toBe(7);
    }
  });

  it('rejects an item without a name or area, or with invalid levels', () => {
    expect(cleanStockItemInput({ factoryId: 'F-01', areaId: 'A-100', name: '  ' }).ok).toBe(false);
    expect(cleanStockItemInput({ factoryId: 'F-01', areaId: '', name: 'Milk' }).ok).toBe(false);
    expect(cleanStockItemInput({ factoryId: 'F-01', areaId: 'A-100', name: 'Milk', reorderLevel: -1 }).ok).toBe(false);
    expect(cleanStockItemInput({ factoryId: 'F-01', areaId: 'A-100', name: 'Milk', targetLevel: 3.5 }).ok).toBe(false);
    expect(cleanStockItemInput(null).ok).toBe(false);
  });

  it('validates a count entry', () => {
    const ok = cleanCountInput({ itemId: '5', quantity: '0', note: ' Out on shelf ', walkId: '2' });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value).toEqual({ itemId: 5, quantity: 0, note: 'Out on shelf', walkId: 2 });
    }
    expect(cleanCountInput({ itemId: 5, quantity: -1 }).ok).toBe(false);
    expect(cleanCountInput({ itemId: 5, quantity: 2.5 }).ok).toBe(false);
    expect(cleanCountInput({ itemId: 0, quantity: 1 }).ok).toBe(false);
    expect(cleanCountInput({ itemId: 5, quantity: 3, walkId: 'x' }).ok).toBe(false);
  });

  it('parses CSV rows with quotes, commas and CRLF line endings', () => {
    const rows = parseCsv('sku,name,shelf\r\nBE-400,"Baked beans, 400g","Aisle 2, shelf ""B"""\r\nML-1,Milk 1L,Aisle 1\n');
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual(['sku', 'name', 'shelf']);
    expect(rows[1]).toEqual(['BE-400', 'Baked beans, 400g', 'Aisle 2, shelf "B"']);
    expect(rows[2]).toEqual(['ML-1', 'Milk 1L', 'Aisle 1']);
  });

  it('validates a walk-round request with an optional note', () => {
    const ok = cleanWalkRequest({ factoryId: 'S-01', areaId: 'B-100', notes: '  When it is quiet please  ' });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value).toEqual({ factoryId: 'S-01', areaId: 'B-100', note: 'When it is quiet please' });
    }
    const capped = cleanWalkRequest({ factoryId: 'S-01', areaId: 'B-100', note: 'n'.repeat(400) });
    expect(capped.ok && capped.value.note).toHaveLength(240);
  });

  it('rejects a walk request without an area and checks status values', () => {
    expect(cleanWalkRequest({ factoryId: 'S-01', areaId: '' }).ok).toBe(false);
    expect(cleanWalkRequest(null).ok).toBe(false);
    expect(isWalkStatus('requested')).toBe(true);
    expect(isWalkStatus('in_progress')).toBe(true);
    expect(isWalkStatus('done')).toBe(true);
    expect(isWalkStatus('cancelled')).toBe(false);
  });
});
