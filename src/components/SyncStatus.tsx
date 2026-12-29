import React, { useEffect, useState } from 'react';
import { getPendingLogs, clearSyncedLogs } from '../lib/db';
import { Wifi, WifiOff, RefreshCw, CheckCircle2 } from 'lucide-react';

export default function SyncStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  // Listen for network changes and poll pending log count
  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);

    const checkPending = async () => {
      const logs = await getPendingLogs();
      setPendingCount(logs.length);
    };

    const interval = setInterval(checkPending, 3000);
    checkPending();

    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
      clearInterval(interval);
    };
  }, []);

  // Auto-sync when we come back online and there are pending logs
  useEffect(() => {
    if (isOnline && pendingCount > 0 && !syncing) {
      syncLogs();
    }
  }, [isOnline, pendingCount]);

  const syncLogs = async () => {
    setSyncing(true);
    try {
      const logs = await getPendingLogs();
      if (logs.length === 0) return;

      const res = await fetch('/api/logs/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(logs),
      });

      if (res.ok) {
        // Only clear from IndexedDB after the server confirms receipt
        await clearSyncedLogs(logs.map(l => l.id!));
        setPendingCount(0);
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Sync failed:', err);
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <div className="bg-white rounded-full shadow-lg border border-slate-200 p-2 flex items-center gap-3 pr-4">
        <div className={`p-2 rounded-full ${isOnline ? 'bg-green-100 text-green-600' : 'bg-amber-100 text-amber-600'}`}>
          {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {isOnline ? 'Connected' : 'Offline Mode'}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-700">
              {pendingCount > 0 ? `${pendingCount} Pending` : 'All Synced'}
            </span>
            {syncing && <RefreshCw className="w-4 h-4 text-blue-500 animate-spin" />}
            {showSuccess && <CheckCircle2 className="w-4 h-4 text-green-500" />}
          </div>
        </div>
      </div>
    </div>
  );
}
