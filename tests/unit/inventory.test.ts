import { describe, it, expect } from 'vitest';
import { cleanInventoryInput, cleanWalkRequest, isInventoryStatus } from '../../src/lib/inventory';

describe('inventory observations', () => {
  it('accepts an area and item name and trims optional fields', () => {
    const res = cleanInventoryInput({
      factoryId: 'F-01',
      areaId: 'A-100',
      itemName: '  Three rolls of barbed wire  ',
      quantity: ' 3 rolls ',
      locationNote: 'Back corner of the feed store',
      notes: 'Still wrapped',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toEqual({
        factoryId: 'F-01',
        areaId: 'A-100',
        itemName: 'Three rolls of barbed wire',
        quantity: '3 rolls',
        locationNote: 'Back corner of the feed store',
        notes: 'Still wrapped',
      });
    }
  });

  it('requires an area and an item name', () => {
    const noArea = cleanInventoryInput({ factoryId: 'F-01', areaId: ' ', itemName: 'Old printer' });
    expect(noArea.ok).toBe(false);
    const noName = cleanInventoryInput({ factoryId: 'F-01', areaId: 'A-100', itemName: '   ' });
    expect(noName.ok).toBe(false);
    const empty = cleanInventoryInput(null);
    expect(empty.ok).toBe(false);
  });

  it('caps long text so a stray paste cannot flood the list', () => {
    const res = cleanInventoryInput({
      factoryId: 'F-01',
      areaId: 'A-100',
      itemName: 'x'.repeat(300),
      quantity: 'q'.repeat(120),
      locationNote: 'l'.repeat(400),
      notes: 'n'.repeat(900),
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.itemName).toHaveLength(120);
      expect(res.value.quantity).toHaveLength(60);
      expect(res.value.locationNote).toHaveLength(200);
      expect(res.value.notes).toHaveLength(500);
    }
  });

  it('only accepts known status values', () => {
    expect(isInventoryStatus('present')).toBe(true);
    expect(isInventoryStatus('gone')).toBe(true);
    expect(isInventoryStatus('deleted')).toBe(false);
    expect(isInventoryStatus(undefined)).toBe(false);
  });

  it('validates a walk-round request with an optional note', () => {
    const ok = cleanWalkRequest({ factoryId: 'F-01', areaId: 'A-100', notes: '  When it is quiet please  ' });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.value).toEqual({ factoryId: 'F-01', areaId: 'A-100', note: 'When it is quiet please' });
    }
    const capped = cleanWalkRequest({ factoryId: 'F-01', areaId: 'A-100', note: 'n'.repeat(400) });
    expect(capped.ok && capped.value.note).toHaveLength(240);
  });

  it('rejects a walk-round request without an area', () => {
    expect(cleanWalkRequest({ factoryId: 'F-01', areaId: '', note: 'x' }).ok).toBe(false);
    expect(cleanWalkRequest(null).ok).toBe(false);
  });
});
