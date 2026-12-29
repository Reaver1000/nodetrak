import { clearAllLogs } from '../lib/db';

export const DEMO_STATE_KEY = 'nodetrak-demo-state-v1';

/**
 * Wipe the visitor's local demo copy and reload so the shop starts fresh. The
 * seed data itself is never changed; only this browser's saved edits go.
 */
export async function resetDemoData() {
  try {
    localStorage.removeItem(DEMO_STATE_KEY);
    localStorage.removeItem('nodetrak_last_submit');
  } catch {
    // Storage can be blocked; reloading still rebuilds the seed in memory.
  }
  try {
    sessionStorage.removeItem('nodetrak.activeWalk');
  } catch {
    // Ignore storage errors.
  }
  try {
    await clearAllLogs();
  } catch {
    // IndexedDB may be unavailable in private browsing.
  }
  window.location.reload();
}
