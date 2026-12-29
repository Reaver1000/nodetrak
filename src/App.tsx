import React, { useEffect, useState } from 'react';
import { AuthProvider, useAuth } from './components/AuthContext';
import LoginScreen from './components/LoginScreen';
import EmployeeView from './components/EmployeeView';
import ManagerView from './components/ManagerView';
import SyncStatus from './components/SyncStatus';
import { User, ShieldCheck, LogOut } from 'lucide-react';

function AppContent() {
  const { user, loading, logout } = useAuth();
  const [view, setView] = useState<'manager' | 'report'>('manager');

  useEffect(() => {
    setView('manager');
  }, [user?.email]);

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
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center text-white font-bold text-xl">
              N
            </div>
            <span className="brand-wordmark hidden sm:block">NodeTrak</span>
          </div>

          <div className="flex items-center gap-4">
            {/* Show which role the user is logged in as */}
            <div className="flex items-center gap-2 text-sm text-slate-500">
              {user.role === 'manager' ? (
                <ShieldCheck className="w-4 h-4" />
              ) : (
                <User className="w-4 h-4" />
              )}
              <span className="hidden sm:inline">{user.name}</span>
              <span className="text-xs bg-slate-100 px-2 py-0.5 rounded-full capitalize">{user.role}</span>
            </div>
            {isManager && (
              <button
                onClick={() => setView(view === 'manager' ? 'report' : 'manager')}
                className="text-xs font-bold text-blue-600 hover:text-blue-700 border border-blue-200 bg-blue-50 rounded-full px-3 py-1 transition-colors"
                aria-label={view === 'manager' ? 'Switch to report a problem view' : 'Switch to manager dashboard'}
              >
                {view === 'manager' ? 'Report a problem' : 'Dashboard'}
              </button>
            )}
            <button
              onClick={logout}
              className="flex items-center gap-1 text-xs font-bold text-slate-400 hover:text-slate-600 transition-colors"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </nav>

      <main className="py-8">
        {isManager && view === 'manager' ? <ManagerView /> : <EmployeeView />}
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
