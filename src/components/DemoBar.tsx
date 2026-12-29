import { RotateCcw, Store } from 'lucide-react';
import { useAuth } from './AuthContext';
import { IS_DEMO } from '../demo/mode';
import { resetDemoData } from '../demo/reset';

export default function DemoBar() {
  const { user, login } = useAuth();
  if (!IS_DEMO) return null;
  const role = user?.role === 'manager' ? 'manager' : 'employee';

  const switchRole = async (next: 'manager' | 'employee') => {
    if (next === role) return;
    await login(next);
  };

  const reset = async () => {
    const sure = window.confirm(
      'Reset the demo shop back to its starting point? Anything you changed in this browser will be cleared.',
    );
    if (sure) await resetDemoData();
  };

  const activeClass = 'bg-[#ff6a1a] text-[#08111f]';
  const idleClass = 'text-[#f3efe5]/80 hover:text-white';

  return (
    <div className="bg-[#08111f] text-[#f3efe5]" data-demo-bar>
      <div className="max-w-6xl mx-auto px-4 py-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Store className="w-4 h-4 text-[#ff6a1a] flex-shrink-0" aria-hidden="true" />
          <span className="font-bold uppercase tracking-wider text-[#ff6a1a]">Playable demo</span>
          <span className="text-[#f3efe5]/75 hidden sm:inline">
            Corner Store · changes are saved in this browser only
          </span>
          <span className="text-[#f3efe5]/75 sm:hidden">Saved in this browser</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[#f3efe5]/60 hidden sm:inline">You are:</span>
          <div className="flex items-center rounded-full bg-white/10 p-0.5" role="group" aria-label="Choose a role for the demo">
            <button
              type="button"
              onClick={() => void switchRole('manager')}
              aria-pressed={role === 'manager'}
              className={`px-2.5 py-1 rounded-full font-bold transition-colors ${role === 'manager' ? activeClass : idleClass}`}
            >
              Manager
            </button>
            <button
              type="button"
              onClick={() => void switchRole('employee')}
              aria-pressed={role === 'employee'}
              className={`px-2.5 py-1 rounded-full font-bold transition-colors ${role === 'employee' ? activeClass : idleClass}`}
            >
              Staff
            </button>
          </div>
          <button
            type="button"
            onClick={() => void reset()}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-white/20 font-bold text-[#f3efe5]/80 hover:text-white hover:border-white/50 transition-colors"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" /> Reset demo
          </button>
        </div>
      </div>
    </div>
  );
}
