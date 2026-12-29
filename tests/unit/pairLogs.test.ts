import { describe, it, expect } from 'vitest';
import { pairLogsForDowntime, openFailures } from '../../src/lib/pairLogs';

const name = (_f: string, _a: string, id: string) => `Machine-${id}`;
const NOW = 1_000_000;

describe('pairLogsForDowntime', () => {
  it('returns empty array when no logs', () => {
    expect(pairLogsForDowntime([], name, NOW)).toEqual([]);
  });

  it('pairs a single failure with its resolution', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'mechanical', description: '', timestamp: 100 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 200 },
    ];
    const events = pairLogsForDowntime(logs, name, NOW);
    expect(events).toHaveLength(1);
    expect(events[0].durationMs).toBe(100);
    expect(events[0].isOngoing).toBe(false);
    expect(events[0].resolutionTime).toBe(200);
  });

  it('marks unresolved failure as ongoing', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'electrical', description: '', timestamp: NOW - 5000 },
    ];
    const events = pairLogsForDowntime(logs, name, NOW);
    expect(events).toHaveLength(1);
    expect(events[0].isOngoing).toBe(true);
    expect(events[0].durationMs).toBe(5000);
  });

  it('handles consecutive failures without resolution - bug fix', () => {
    // Before the fix, a second failure without a resolution would leave the first
    // open forever. Now it closes the first with an approximate duration.
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'mechanical', description: '', timestamp: 100 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'mechanical', description: '', timestamp: 300 },
    ];
    const events = pairLogsForDowntime(logs, name, NOW);
    // First failure closed by second failure's timestamp, second still ongoing
    expect(events).toHaveLength(2);
    const closed = events.find(e => !e.isOngoing);
    const ongoing = events.find(e => e.isOngoing);
    expect(closed).toBeDefined();
    expect(closed!.durationMs).toBe(200);
    expect(ongoing).toBeDefined();
  });

  it('handles multiple machines independently', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'mechanical', description: '', timestamp: 100 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M2', logType: 'failure' as const, issueType: 'electrical', description: '', timestamp: 150 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 200 },
    ];
    const events = pairLogsForDowntime(logs, name, NOW);
    const m1 = events.find(e => e.machineId === 'M1');
    const m2 = events.find(e => e.machineId === 'M2');
    expect(m1?.isOngoing).toBe(false);
    expect(m2?.isOngoing).toBe(true);
  });

  it('ignores resolution with no preceding failure', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 100 },
    ];
    const events = pairLogsForDowntime(logs, name, NOW);
    expect(events).toHaveLength(0);
  });

  it('returns events sorted newest-failure first', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'mechanical', description: '', timestamp: 100 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 200 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M2', logType: 'failure' as const, issueType: 'electrical', description: '', timestamp: 50 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M2', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 80 },
    ];
    const events = pairLogsForDowntime(logs, name, NOW);
    expect(events[0].failureTime).toBeGreaterThanOrEqual(events[1].failureTime);
  });
});

// Previously titled "generateSessionId (indirectly via pairLogs boundary)",
// which described neither what it tests nor anything to do with session IDs.
// generateSessionId has no unit coverage; the authentication boundary is
// covered instead by tests/integration/auth-middleware.test.ts.
describe('pairLogsForDowntime - purity', () => {
  it('function is pure and deterministic for same input', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'x', description: '', timestamp: 1 },
    ];
    const r1 = pairLogsForDowntime(logs, name, 999);
    const r2 = pairLogsForDowntime(logs, name, 999);
    expect(r1).toEqual(r2);
  });
});

// Reports submitted through the "Other / Not Listed" fallback all carry the
// literal machineId 'OTHER'. Bucketing on machineId alone therefore merged
// unrelated reports from every factory and area into a single timeline.
describe('pairLogsForDowntime - location bucketing', () => {
  const located = (_f: string, a: string, id: string) => `${id} in ${a}`;

  it('does not let an Other resolution in one area close an Other failure in another', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'OTHER', logType: 'failure' as const, issueType: 'x', description: '', timestamp: 100 },
      { factoryId: 'F1', areaId: 'A2', machineId: 'OTHER', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 200 },
    ];
    const events = pairLogsForDowntime(logs, located, 1_000);

    // The A1 failure is still open; the A2 resolution has no failure to close
    // and is discarded. Before the fix this produced one closed 100 ms event.
    expect(events).toHaveLength(1);
    expect(events[0].isOngoing).toBe(true);
  });

  it('still pairs an Other failure and resolution within the same area', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'OTHER', logType: 'failure' as const, issueType: 'x', description: '', timestamp: 100 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'OTHER', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 250 },
    ];
    const events = pairLogsForDowntime(logs, located, 1_000);

    expect(events).toHaveLength(1);
    expect(events[0].isOngoing).toBe(false);
    expect(events[0].durationMs).toBe(150);
  });

  it('separates identically-named machine ids across different factories', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'x', description: '', timestamp: 100 },
      { factoryId: 'F2', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'x', description: '', timestamp: 120 },
    ];
    const events = pairLogsForDowntime(logs, located, 1_000);

    // Two independent open incidents, not one machine failing twice.
    expect(events).toHaveLength(2);
    expect(events.every(e => e.isOngoing)).toBe(true);
  });
});

describe('openFailures', () => {
  it('returns empty when there are no logs', () => {
    expect(openFailures([])).toEqual([]);
  });

  it('flags a machine whose only log is a failure, carrying its fault details', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'mechanical', description: 'grinding noise', timestamp: 100 },
    ];
    expect(openFailures(logs)).toEqual([
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', issueType: 'mechanical', description: 'grinding noise' },
    ]);
  });

  it('clears a machine once its failure is resolved', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'x', description: '', timestamp: 100 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 200 },
    ];
    expect(openFailures(logs)).toEqual([]);
  });

  it('flags a machine re-reported after an earlier resolution', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'x', description: '', timestamp: 100 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 200 },
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'x', description: '', timestamp: 300 },
    ];
    expect(openFailures(logs)).toEqual([{ factoryId: 'F1', areaId: 'A1', machineId: 'M1', issueType: 'x', description: '' }]);
  });

  it('keeps locations separate', () => {
    const logs = [
      { factoryId: 'F1', areaId: 'A1', machineId: 'M1', logType: 'failure' as const, issueType: 'x', description: '', timestamp: 100 },
      { factoryId: 'F2', areaId: 'A1', machineId: 'M1', logType: 'resolution' as const, issueType: 'resolution', description: '', timestamp: 120 },
    ];
    expect(openFailures(logs)).toEqual([{ factoryId: 'F1', areaId: 'A1', machineId: 'M1', issueType: 'x', description: '' }]);
  });
});
