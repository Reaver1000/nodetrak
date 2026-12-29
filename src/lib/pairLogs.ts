export interface LogEntry {
  factoryId: string;
  areaId: string;
  machineId: string;
  partId?: string;
  logType?: 'failure' | 'resolution';
  issueType: string;
  description: string;
  timestamp: number;
}

export interface DowntimeEvent {
  machineName: string;
  machineId: string;
  failureTime: number;
  resolutionTime?: number;
  durationMs: number;
  isOngoing: boolean;
}

/**
 * Pairs failure logs with their subsequent resolution for the same machine.
 * Consecutive failures without an intervening resolution close the previous window
 * using the next failure timestamp as an approximation - this prevents infinite
 * ongoing entries when a machine is re-reported before being resolved.
 */
export function pairLogsForDowntime(
  logs: LogEntry[],
  getMachineName: (factoryId: string, areaId: string, machineId: string) => string,
  now: number = Date.now(),
): DowntimeEvent[] {
  // Bucket by the full location, not by machineId alone. Every "Other / Not
  // Listed" submission stores the literal string 'OTHER' as its machineId, so
  // keying on machineId collapsed unrelated reports from every factory and area
  // into one bucket - where one person's resolution could close a different
  // person's unrelated failure and produce a fictitious downtime figure.
  //
  // Residual limitation: two genuinely different unlisted machines within the
  // same area still share a bucket, because the data contains nothing to tell
  // them apart. That ambiguity is inherent to the "Other" fallback.
  const byLocation: Record<string, LogEntry[]> = {};

  for (const log of logs) {
    const key = `${log.factoryId}\0${log.areaId}\0${log.machineId}`;
    if (!byLocation[key]) byLocation[key] = [];
    byLocation[key].push(log);
  }

  const events: DowntimeEvent[] = [];

  for (const locationLogs of Object.values(byLocation)) {
    const sorted = [...locationLogs].sort((a, b) => a.timestamp - b.timestamp);
    const sample = sorted[0];
    const machineId = sample.machineId;
    const name = getMachineName(sample.factoryId, sample.areaId, machineId);

    let openFailure: LogEntry | null = null;

    for (const log of sorted) {
      const type = log.logType ?? 'failure';
      if (type === 'failure') {
        if (openFailure) {
          // Consecutive failure: close previous window with approximate duration
          events.push({
            machineName: name,
            machineId,
            failureTime: openFailure.timestamp,
            isOngoing: false,
            durationMs: log.timestamp - openFailure.timestamp,
          });
        }
        openFailure = log;
      } else if (type === 'resolution' && openFailure) {
        events.push({
          machineName: name,
          machineId,
          failureTime: openFailure.timestamp,
          resolutionTime: log.timestamp,
          durationMs: log.timestamp - openFailure.timestamp,
          isOngoing: false,
        });
        openFailure = null;
      }
    }

    if (openFailure) {
      events.push({
        machineName: name,
        machineId,
        failureTime: openFailure.timestamp,
        isOngoing: true,
        durationMs: now - openFailure.timestamp,
      });
    }
  }

  return events.sort((a, b) => b.failureTime - a.failureTime);
}

/**
 * Returns the machines currently marked down, together with the fault details
 * of the open report so a worker can see that it is already being handled.
 * Used by the "Mark as Back Online" flow (to list only down machines) and by
 * "Report a Problem" (to stop a duplicate report of a machine already down).
 * Consistent with pairLogsForDowntime: a machine is down when the latest log in
 * its location bucket is a failure.
 */
export interface OpenFailure {
  factoryId: string;
  areaId: string;
  machineId: string;
  issueType: string;
  description: string;
}

export function openFailures(logs: LogEntry[]): OpenFailure[] {
  const sorted = [...logs].sort((a, b) => a.timestamp - b.timestamp);
  const lastByLocation = new Map<string, LogEntry>();

  for (const log of sorted) {
    const key = `${log.factoryId}|${log.areaId}|${log.machineId}`;
    lastByLocation.set(key, log);
  }

  const open: OpenFailure[] = [];
  for (const [key, log] of lastByLocation.entries()) {
    if ((log.logType ?? 'failure') === 'failure') {
      const [factoryId, areaId, machineId] = key.split('|');
      open.push({
        factoryId,
        areaId,
        machineId,
        issueType: log.issueType,
        description: log.description,
      });
    }
  }
  return open;
}
