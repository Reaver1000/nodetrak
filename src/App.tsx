import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './components/AuthContext';
import LoginScreen from './components/LoginScreen';
import EmployeeView from './components/EmployeeView';
import ManagerView from './components/ManagerView';
import InventoryView from './components/InventoryView';
import SyncStatus from './components/SyncStatus';
import DemoBar from './components/DemoBar';
import { IS_DEMO } from './demo/mode';
import { User, ShieldCheck, LogOut } from 'lucide-react';

type View = 'dashboard' | 'report' | 'inventory';

function AppContent() {
  const { user, loading, logout } = useAuth();
  const [view, setView] = useState<View>('report');

  useEffect(() => {
    setView(user?.role === 'manager' ? 'dashboard' : 'report');
  }, [user?.email, user?.role]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const isManager = user.role === 'manager';

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900">
      {IS_DEMO && <DemoBar />}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">
              N
            </div>
            <span className="brand-wordmark hidden sm:block">NodeTrak</span>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl" role="tablist" aria-label="NodeTrak sections">
            {isManager && (
              <button
                role="tab"
                aria-selected={view === 'dashboard'}
                onClick={() => setView('dashboard')}
                className={`px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                  view === 'dashboard' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                Dashboard
              </button>
            )}
            <button
              role="tab"
              aria-selected={view === 'report'}
              onClick={() => setView('report')}
              className={`px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                view === 'report' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Report
            </button>
            <button
              role="tab"
              aria-selected={view === 'inventory'}
              onClick={() => setView('inventory')}
              className={`px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                view === 'inventory' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              Inventory
            </button>
          </div>

          {!IS_DEMO && (
            <div className="flex items-center gap-3">
              {/* Show which role the user is logged in as */}
              <div className="flex items-center gap-2 text-sm text-slate-500">
                {user.role === 'manager' ? (
                  <ShieldCheck className="w-4 h-4" />
                ) : (
                  <User className="w-4 h-4" />
                )}
                <span className="hidden md:inline">{user.name}</span>
                <span className="hidden sm:inline text-xs bg-slate-100 px-2 py-0.5 rounded-full capitalize">{user.role}</span>
              </div>
              <button
                onClick={logout}
                className="flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          )}
        </div>
      </nav>

      <main className="py-8">
        {view === 'inventory' ? (
          <InventoryView canManage={isManager} />
        ) : isManager && view === 'dashboard' ? (
          <ManagerView onOpenInventory={() => setView('inventory')} />
        ) : (
          <EmployeeView />
        )}
      </main>

      <SyncStatus />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
