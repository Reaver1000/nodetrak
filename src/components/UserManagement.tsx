import React, { useState, useEffect } from 'react';
import { Plus, Trash2, ShieldCheck, User, AlertTriangle, History } from 'lucide-react';
import { useAuth } from './AuthContext';

interface UserRow {
  email: string;
  name: string;
  role: 'manager' | 'employee';
}

interface AuditRow {
  id: number;
  action: string;
  target_email: string;
  performed_by: string;
  timestamp: number;
}

export default function UserManagement() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserRow[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [showAudit, setShowAudit] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newEmail, setNewEmail] = useState('');
  const [newRole, setNewRole] = useState<'employee' | 'manager'>('employee');
  const [adding, setAdding] = useState(false);

  const fetchUsers = async () => {
    const res = await fetch('/api/users');
    if (res.ok) setUsers(await res.json());
  };

  const fetchAudit = async () => {
    const res = await fetch('/api/users/audit');
    if (res.ok) setAudit(await res.json());
  };

  useEffect(() => { fetchUsers(); }, []);

  const showError = (msg: string) => {
    setError(msg);
    setTimeout(() => setError(null), 5000);
  };

  const addUser = async () => {
    if (!newEmail.trim()) return;
    setAdding(true);
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: newEmail.trim().toLowerCase(), role: newRole }),
      });
      const data = await res.json();
      if (!res.ok) { showError(data.error); return; }
      setNewEmail('');
      setNewRole('employee');
      fetchUsers();
    } finally {
      setAdding(false);
    }
  };

  const removeUser = async (email: string) => {
    const res = await fetch(`/api/users/${encodeURIComponent(email)}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) { showError(data.error); return; }
    fetchUsers();
  };

  const toggleRole = async (email: string, currentRole: string) => {
    const newR = currentRole === 'manager' ? 'employee' : 'manager';
    const res = await fetch(`/api/users/${encodeURIComponent(email)}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: newR }),
    });
    const data = await res.json();
    if (!res.ok) { showError(data.error); return; }
    fetchUsers();
  };

  const managerCount = users.filter(u => u.role === 'manager').length;

  return (
    <div className="p-6 space-y-6">
      {error && (
        <div className="flex items-center gap-3 bg-red-50 border border-red-100 text-red-700 p-3 rounded-xl text-sm">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Add user */}
      <div className="bg-slate-50 rounded-xl p-4 space-y-3">
        <h3 className="text-sm font-bold text-slate-700">Add User</h3>
        <p className="text-xs text-slate-500">Enter the Gmail address the person uses with Google. They'll be able to sign in once their address is added here.</p>
        <div className="flex gap-2">
          <input
            type="email"
            placeholder="name@gmail.com"
            value={newEmail}
            onChange={e => setNewEmail(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addUser()}
            className="flex-1 px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
          />
          <select
            value={newRole}
            onChange={e => setNewRole(e.target.value as 'employee' | 'manager')}
            aria-label="Role for the new user"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none bg-white"
          >
            <option value="employee">Employee</option>
            <option value="manager">Manager</option>
          </select>
          <button
            onClick={addUser}
            disabled={adding || !newEmail.trim()}
            className="flex items-center gap-1 px-4 py-2 bg-blue-600 text-white text-sm font-bold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add
          </button>
        </div>
      </div>

      {/* User list */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-700">Authorised Users ({users.length})</h3>
          <button
            onClick={() => { setShowAudit(!showAudit); if (!showAudit) fetchAudit(); }}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-700 transition-colors"
          >
            <History className="w-3.5 h-3.5" />
            {showAudit ? 'Hide' : 'Audit log'}
          </button>
        </div>

        {users.map(u => {
          const isSelf = u.email === currentUser?.email;
          const isLastManager = u.role === 'manager' && managerCount <= 1;
          const canAct = !isSelf && !isLastManager;

          return (
            <div key={u.email} className={`flex items-center justify-between p-3 rounded-xl border ${isSelf ? 'border-blue-100 bg-blue-50' : 'border-slate-100 bg-white'}`}>
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${u.role === 'manager' ? 'bg-blue-100' : 'bg-slate-100'}`}>
                  {u.role === 'manager'
                    ? <ShieldCheck className="w-4 h-4 text-blue-600" />
                    : <User className="w-4 h-4 text-slate-500" />}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-800 truncate">
                    {u.name || u.email}
                    {isSelf && <span className="ml-1.5 text-[10px] font-bold text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded-full">you</span>}
                  </div>
                  <div className="text-xs text-slate-400 truncate">{u.email}</div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={() => toggleRole(u.email, u.role)}
                  disabled={!canAct}
                  title={isSelf ? "Can't change your own role" : isLastManager ? "Can't demote last manager" : `Change to ${u.role === 'manager' ? 'employee' : 'manager'}`}
                  className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition-colors ${
                    canAct
                      ? 'border-slate-200 text-slate-500 hover:border-blue-400 hover:text-blue-600 cursor-pointer'
                      : 'border-slate-100 text-slate-300 cursor-not-allowed'
                  }`}
                >
                  {u.role === 'manager' ? 'Manager' : 'Employee'}
                </button>
                <button
                  onClick={() => removeUser(u.email)}
                  disabled={!canAct}
                  title={isSelf ? "Can't remove yourself" : isLastManager ? "Can't remove last manager" : 'Remove user'}
                  aria-label={`Remove user ${u.email}`}
                  className={`p-1.5 rounded-lg transition-colors ${
                    canAct
                      ? 'text-slate-400 hover:text-red-500 hover:bg-red-50 cursor-pointer'
                      : 'text-slate-200 cursor-not-allowed'
                  }`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Audit log */}
      {showAudit && (
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-slate-700">Audit Log</h3>
          <div className="rounded-xl border border-slate-100 overflow-hidden">
            {audit.length === 0 ? (
              <p className="text-xs text-slate-400 p-4 text-center">No actions recorded yet.</p>
            ) : (
              <table className="w-full text-xs">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="text-left p-2 text-slate-500 font-semibold">Action</th>
                    <th className="text-left p-2 text-slate-500 font-semibold">Target</th>
                    <th className="text-left p-2 text-slate-500 font-semibold">By</th>
                    <th className="text-right p-2 text-slate-500 font-semibold">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {audit.map(row => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="p-2 font-mono text-slate-600">{row.action}</td>
                      <td className="p-2 text-slate-500 truncate max-w-[120px]">{row.target_email}</td>
                      <td className="p-2 text-slate-400 truncate max-w-[100px]">{row.performed_by}</td>
                      <td className="p-2 text-right text-slate-400">{new Date(row.timestamp).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
