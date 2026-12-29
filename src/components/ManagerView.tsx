import React, { useEffect, useRef, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import {
  LayoutDashboard, TrendingUp, AlertTriangle, QrCode, ChevronDown, ChevronRight,
  Cpu, Plus, Trash2, Edit2, Check, CheckCheck, Timer, PowerOff, Power, Users, X, Boxes, Footprints,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Factory, Area, Machine, MachinePart, levelLabel, TermLevel } from '../constants';
import { pairLogsForDowntime, type LogEntry, type DowntimeEvent } from '../lib/pairLogs';
import UserManagement from './UserManagement';
import { WORKPLACE_TEMPLATES, type WorkplaceTemplate } from '../workplaceTemplates';
import { downloadStockCsv } from '../lib/stockExport';

type Log = LogEntry;

function formatDuration(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)}s`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)}m`;
  return `${(ms / 3_600_000).toFixed(1)}h`;
}

interface StockSummary {
  items: number;
  low: number;
  out: number;
  neverCounted: number;
  stale: number;
  countedRecent: number;
  lastCountAt: number | null;
  staleHours: number;
  openWalks: number;
}

interface StockWalk {
  id: number;
  factoryId: string;
  areaId: string;
  note: string;
  status: 'requested' | 'in_progress' | 'done';
  createdAt: number;
  startedAt: number | null;
  completedAt: number | null;
  totalItems: number;
  countedItems: number;
  lastCountAt: number | null;
}

interface StockItemSummary {
  id: number;
  factoryId: string;
  areaId: string;
  name: string;
  unit: string;
  shelf: string;
  lastQuantity: number | null;
  reorderLevel: number | null;
  targetLevel: number | null;
  lastCountedAt: number | null;
}

interface RecentCount {
  itemId: number;
  name: string;
  quantity: number;
  shelf: string;
  areaId: string;
  factoryId: string;
  walkId: number | null;
  countedAt: number;
}

interface StockOverview {
  summary: StockSummary;
  walks: StockWalk[];
  needsOrder: StockItemSummary[];
  recentCounts: RecentCount[];
}

export default function ManagerView({ onOpenInventory }: { onOpenInventory?: () => void } = {}) {
  const [logs, setLogs] = useState<Log[]>([]);
  const [factoryStructure, setFactoryStructure] = useState<Factory[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'analytics' | 'registry' | 'users'>('analytics');
  const [expandedItems, setExpandedItems] = useState<Record<string, boolean>>({});
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qrMachine, setQrMachine] = useState<{ machine: Machine; url: string; label: string } | null>(null);
  const [stock, setStock] = useState<StockOverview | null>(null);
  const [stockUpdatedAt, setStockUpdatedAt] = useState<number>(Date.now());
  const qrSvgRef = useRef<HTMLDivElement>(null);

  const fetchData = async () => {
    try {
      const [logsRes, factoryRes, stockRes] = await Promise.all([
        fetch('/api/logs'),
        fetch('/api/factory'),
        fetch('/api/stock/overview'),
      ]);
      const logsData = await logsRes.json();
      const factoryData = await factoryRes.json();
      setLogs(logsData);
      setFactoryStructure(factoryData);
      if (stockRes.ok) setStock(await stockRes.json());
      setStockUpdatedAt(Date.now());
    } catch (err) {
      console.error('Failed to fetch data:', err);
    } finally {
      setLoading(false);
    }
  };

  const stockAreaLabel = (factoryId: string, areaId: string) => {
    const factory = factoryStructure.find((f) => f.id === factoryId);
    const area = factory?.areas.find((a) => a.id === areaId);
    if (!factory || !area) return 'Unknown area';
    return `${factory.name} / ${area.name}`;
  };

  const shortTime = (ts: number) =>
    new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(ts));

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const toggleExpand = (id: string) => {
    setExpandedItems(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const addArea = (factoryId: string) => {
    const term = factoryStructure.find(f => f.id === factoryId)?.terminology;
    const newArea: Area = {
      id: `A-${Math.floor(Math.random() * 900) + 100}`,
      name: `New ${levelLabel(term, 'area')}`,
      machines: []
    };
    const updated = factoryStructure.map(f =>
      f.id === factoryId ? { ...f, areas: [...f.areas, newArea] } : f
    );
    saveFactory(updated);
  };

  const addMachine = (factoryId: string, areaId: string) => {
    const term = factoryStructure.find(f => f.id === factoryId)?.terminology;
    const newMachine: Machine = {
      id: `M-${Math.floor(Math.random() * 900) + 100}`,
      name: `New ${levelLabel(term, 'machine')}`,
      parts: []
    };
    const updated = factoryStructure.map(f => {
      if (f.id !== factoryId) return f;
      return {
        ...f,
        areas: f.areas.map(a =>
          a.id === areaId ? { ...a, machines: [...a.machines, newMachine] } : a
        )
      };
    });
    saveFactory(updated);
  };

  const addPart = (factoryId: string, areaId: string, machineId: string) => {
    const term = factoryStructure.find(f => f.id === factoryId)?.terminology;
    const newPart: MachinePart = {
      id: `P-${Math.floor(Math.random() * 900) + 100}`,
      name: `New ${levelLabel(term, 'part')}`
    };
    const updated = factoryStructure.map(f => {
      if (f.id !== factoryId) return f;
      return {
        ...f,
        areas: f.areas.map(a => {
          if (a.id !== areaId) return a;
          return {
            ...a,
            machines: a.machines.map(m =>
              m.id === machineId ? { ...m, parts: [...(m.parts || []), newPart] } : m
            )
          };
        })
      };
    });
    saveFactory(updated);
  };

  const deleteArea = async (factoryId: string, areaId: string) => {
    try {
      const res = await fetch(`/api/factory/area/${factoryId}/${areaId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        setTimeout(() => setError(null), 5000);
      } else {
        fetchData();
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const deleteMachine = async (factoryId: string, areaId: string, machineId: string) => {
    try {
      const res = await fetch(`/api/factory/machine/${factoryId}/${areaId}/${machineId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error);
        setTimeout(() => setError(null), 5000);
      } else {
        fetchData();
      }
    } catch (err) {
      console.error('Delete failed:', err);
    }
  };

  const retireMachine = async (machineId: string) => {
    try {
      await fetch(`/api/factory/machine/${machineId}/retire`, { method: 'PATCH' });
      fetchData();
    } catch (err) {
      console.error('Retire failed:', err);
    }
  };

  const reactivateMachine = async (machineId: string) => {
    try {
      await fetch(`/api/factory/machine/${machineId}/reactivate`, { method: 'PATCH' });
      fetchData();
    } catch (err) {
      console.error('Reactivate failed:', err);
    }
  };

  const deletePart = (factoryId: string, areaId: string, machineId: string, partId: string) => {
    const hasLogs = logs.some(log => log.partId === partId);
    if (hasLogs) {
      setError("Cannot delete part: This part has historical performance logs.");
      setTimeout(() => setError(null), 5000);
      return;
    }
    const updated = factoryStructure.map(f => {
      if (f.id !== factoryId) return f;
      return {
        ...f,
        areas: f.areas.map(a => {
          if (a.id !== areaId) return a;
          return {
            ...a,
            machines: a.machines.map(m => {
              if (m.id !== machineId) return m;
              return { ...m, parts: m.parts?.filter(p => p.id !== partId) };
            })
          };
        })
      };
    });
    saveFactory(updated);
  };

  const saveFactory = async (updated: Factory[]) => {
    try {
      await fetch('/api/factory/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated)
      });
      setFactoryStructure(updated);
    } catch (err) {
      console.error('Save failed:', err);
    }
  };

  const applyTemplate = (template: WorkplaceTemplate) => {
    const ok = window.confirm(
      `Apply the ${template.label} template? This replaces the current hierarchy and level labels with "${template.factory.name}".`
    );
    if (!ok) return;
    const next: Factory[] = [JSON.parse(JSON.stringify(template.factory))];
    setIsEditing(false);
    void saveFactory(next);
  };

  const updateTerminology = (factoryId: string, level: TermLevel, value: string) => {
    const updated = factoryStructure.map(f => {
      if (f.id !== factoryId) return f;
      const terminology = { ...(f.terminology || {}) };
      if (value.trim()) terminology[level] = value.trim();
      else delete terminology[level];
      return { ...f, terminology: Object.keys(terminology).length ? terminology : undefined };
    });
    setFactoryStructure(updated);
  };

  // Opens a print-ready label (machine name + QR code) in a new window and
  // triggers the browser's print dialog, so the manager can fix it to the
  // physical machine for employees to scan. The QR SVG is cloned from the
  // on-screen render, so no network or second library is involved.
  const printQrLabel = () => {
    if (!qrMachine) return;
    const svg = qrSvgRef.current?.querySelector('svg')?.outerHTML;
    if (!svg) return;

    const esc = (s: string) => s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

    const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>NodeTrak - ${esc(qrMachine.machine.name)}</title>
<style>
  @page { margin: 12mm; }
  body { font-family: system-ui, -apple-system, sans-serif; text-align: center; margin: 0; padding: 24px; }
  .name { font-size: 24px; font-weight: 700; margin: 0 0 4px; color: #0f172a; }
  .code { font-size: 13px; color: #64748b; font-family: ui-monospace, monospace; margin: 0 0 20px; }
  .qr svg { width: 260px; height: 260px; }
  .hint { font-size: 12px; color: #94a3b8; margin-top: 20px; }
</style>
</head>
<body>
  <div class="name">${esc(qrMachine.machine.name)}</div>
  <div class="code">${esc(qrMachine.machine.id)}</div>
  <div class="qr">${svg}</div>
  <div class="hint">Scan to report a fault - NodeTrak</div>
  <script>setTimeout(function(){ window.print(); }, 150);</script>
</body>
</html>`;

    const w = window.open('', '_blank');
    if (!w) return;
    w.document.open();
    w.document.write(html);
    w.document.close();
  };

  const getMachineName = (factoryId: string, areaId: string, machineId: string) => {
    if (factoryId === 'OTHER') return 'Other Factory';
    const factory = factoryStructure.find(f => f.id === factoryId);
    if (areaId === 'OTHER') return `Other Area (${factory?.name || factoryId})`;
    const area = factory?.areas.find(a => a.id === areaId);
    if (machineId === 'OTHER') return `Other Machine (${area?.name || areaId})`;
    const machine = area?.machines.find(m => m.id === machineId);
    return machine?.name || machineId;
  };

  const downtimeEvents = React.useMemo(
    () => pairLogsForDowntime(logs, getMachineName),
    [logs, factoryStructure],
  );

  const ongoingCount = downtimeEvents.filter(e => e.isOngoing).length;

  // Average over resolved incidents only. An ongoing incident's durationMs is
  // "time since failure, as of now", which grows without bound until someone
  // marks the machine back online - including those would let a single
  // unresolved report drag the mean upwards indefinitely and would make the
  // figure unusable as a measure of how long faults take to clear.
  const resolvedEvents = downtimeEvents.filter(e => !e.isOngoing);
  const avgDowntimeMs =
    resolvedEvents.length > 0
      ? resolvedEvents.reduce((sum, e) => sum + e.durationMs, 0) / resolvedEvents.length
      : 0;

  // Build chart data from failure logs only (resolutions don't count as reports)
  const failureLogs = logs.filter(l => (l.logType ?? 'failure') === 'failure');

  const machineStats: Record<string, number> = {};
  for (const log of failureLogs) {
    const name = getMachineName(log.factoryId, log.areaId, log.machineId);
    machineStats[name] = (machineStats[name] || 0) + 1;
  }

  const chartData = Object.entries(machineStats)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const issueStats: Record<string, number> = {};
  for (const log of failureLogs) {
    issueStats[log.issueType] = (issueStats[log.issueType] || 0) + 1;
  }

  const issueData = Object.entries(issueStats).map(([name, value]) => ({ name, value }));

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  const renderRegistryHierarchy = () => {
    return (
      <div className="space-y-4 p-6">
        {error && (
          <div className="bg-red-50 border border-red-100 text-red-600 p-4 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}
        {factoryStructure.map(factory => (
          <div key={factory.id} className="border border-slate-100 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between p-4 bg-slate-50">
              <button
                onClick={() => toggleExpand(factory.id)}
                className="flex items-center gap-3 hover:text-blue-600 transition-colors"
              >
                {expandedItems[factory.id] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                <span className="font-bold text-slate-900">{factory.name}</span>
                <span className="text-xs font-mono text-slate-400">{factory.id}</span>
              </button>
              {isEditing && (
                <button
                  onClick={() => addArea(factory.id)}
                  className="flex items-center gap-2 text-xs font-bold text-blue-600 bg-blue-50 px-3 py-1.5 rounded-lg hover:bg-blue-100 transition-all"
                >
                  <Plus className="w-3 h-3" />
                  Add {levelLabel(factory.terminology, 'area')}
                </button>
              )}
            </div>

            {isEditing && (
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/60">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">Rename the levels (optional)</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['factory', 'area', 'machine', 'part'] as TermLevel[]).map(level => (
                    <label key={level} className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-400 capitalize">{level}</span>
                      <input
                        value={factory.terminology?.[level] ?? ''}
                        placeholder={levelLabel(undefined, level)}
                        onChange={(e) => updateTerminology(factory.id, level, e.target.value)}
                        onBlur={() => saveFactory(factoryStructure)}
                        className="w-full bg-white border border-slate-200 px-2 py-1 rounded focus:ring-1 focus:ring-blue-500 outline-none text-sm"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {expandedItems[factory.id] && (
              <div className="divide-y divide-slate-50">
                {factory.areas.map(area => (
                  <div key={area.id} className="pl-6">
                    <div className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => toggleExpand(area.id)}
                          className="hover:text-blue-600 transition-colors"
                          aria-label={`${expandedItems[area.id] ? 'Collapse' : 'Expand'} area ${area.name}`}
                          aria-expanded={!!expandedItems[area.id]}
                        >
                          {expandedItems[area.id] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                        </button>
                        {isEditing ? (
                          <input
                            value={area.name}
                            onChange={(e) => {
                              const updated = factoryStructure.map(f => ({
                                ...f,
                                areas: f.areas.map(a => a.id === area.id ? { ...a, name: e.target.value } : a)
                              }));
                              setFactoryStructure(updated);
                            }}
                            onBlur={() => saveFactory(factoryStructure)}
                            className="font-semibold text-slate-700 bg-white border border-slate-200 px-2 py-0.5 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                          />
                        ) : (
                          <span className="font-semibold text-slate-700">{area.name}</span>
                        )}
                        <span className="text-xs font-mono text-slate-400">{area.id}</span>
                      </div>
                      {isEditing && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => addMachine(factory.id, area.id)}
                            className="flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded hover:bg-blue-100 transition-all"
                          >
                            <Plus className="w-3 h-3" />
                            {levelLabel(factory.terminology, 'machine')}
                          </button>
                          <button
                            onClick={() => deleteArea(factory.id, area.id)}
                            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                            title="Delete Area"
                            aria-label={`Delete area ${area.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {expandedItems[area.id] && (
                      <div className="divide-y divide-slate-50">
                        {area.machines.map(machine => (
                          <div key={machine.id} className={`pl-6 ${machine.retired ? 'opacity-60' : ''}`}>
                            <div className="flex items-center justify-between p-4 hover:bg-slate-50 transition-colors group">
                              <div className="flex items-center gap-3">
                                <button
                                  onClick={() => toggleExpand(machine.id)}
                                  aria-label={`${expandedItems[machine.id] ? 'Collapse' : 'Expand'} machine ${machine.name}`}
                                  aria-expanded={!!expandedItems[machine.id]}
                                >
                                  {expandedItems[machine.id] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                </button>
                                {isEditing ? (
                                  <input
                                    value={machine.name}
                                    onChange={(e) => {
                                      const updated = factoryStructure.map(f => ({
                                        ...f,
                                        areas: f.areas.map(a => ({
                                          ...a,
                                          machines: a.machines.map(m => m.id === machine.id ? { ...m, name: e.target.value } : m)
                                        }))
                                      }));
                                      setFactoryStructure(updated);
                                    }}
                                    onBlur={() => saveFactory(factoryStructure)}
                                    className="font-medium text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                                  />
                                ) : (
                                  <span className={`font-medium ${machine.retired ? 'text-slate-400 line-through' : 'text-slate-600'}`}>{machine.name}</span>
                                )}
                                {machine.retired ? (
                                  <span className="text-[10px] font-mono bg-slate-100 text-slate-400 px-2 py-0.5 rounded uppercase">RETIRED</span>
                                ) : (
                                  <span className="text-[10px] font-mono bg-blue-50 text-blue-600 px-2 py-0.5 rounded uppercase">{machine.id}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                {isEditing ? (
                                  <>
                                    {!machine.retired && (
                                      <button
                                        onClick={() => addPart(factory.id, area.id, machine.id)}
                                        className="flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded hover:bg-blue-100 transition-all"
                                      >
                                        <Plus className="w-3 h-3" />
                                        {levelLabel(factory.terminology, 'part')}
                                      </button>
                                    )}
                                    {machine.retired ? (
                                      <button
                                        onClick={() => reactivateMachine(machine.id)}
                                        className="flex items-center gap-1 text-[10px] font-bold text-green-600 bg-green-50 px-2 py-1 rounded hover:bg-green-100 transition-all"
                                        title="Reactivate Machine"
                                      >
                                        <Power className="w-3 h-3" />
                                        Reactivate
                                      </button>
                                    ) : (
                                      <button
                                        onClick={() => retireMachine(machine.id)}
                                        className="flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-1 rounded hover:bg-amber-200 transition-all"
                                        title="Retire Machine"
                                      >
                                        <PowerOff className="w-3 h-3" />
                                        Retire
                                      </button>
                                    )}
                                    <button
                                      onClick={() => deleteMachine(factory.id, area.id, machine.id)}
                                      className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                      title="Delete Machine (only if no logs)"
                                      aria-label={`Delete machine ${machine.name}`}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </>
                                ) : (
                                  !machine.retired && (
                                    <button
                                      onClick={() => {
                                        const url = `${window.location.origin}/?machine=${machine.id}`;
                                        setQrMachine({ machine, url, label: levelLabel(factory.terminology, 'machine') });
                                      }}
                                      className="opacity-0 group-hover:opacity-100 flex items-center gap-2 text-[10px] font-bold text-slate-700 bg-white border border-slate-200 px-2 py-1 rounded shadow-sm hover:bg-slate-50 transition-all"
                                    >
                                      <QrCode className="w-3 h-3" />
                                      QR Code
                                    </button>
                                  )
                                )}
                              </div>
                            </div>

                            {expandedItems[machine.id] && (
                              <div className="pl-10 pb-2 space-y-1">
                                {machine.parts?.map(part => (
                                  <div key={part.id} className="flex items-center justify-between py-2 pr-4 text-xs group/part">
                                    <div className="flex items-center gap-2 text-slate-500">
                                      <Cpu className="w-3 h-3" />
                                      {isEditing ? (
                                        <input
                                          value={part.name}
                                          onChange={(e) => {
                                            const updated = factoryStructure.map(f => ({
                                              ...f,
                                              areas: f.areas.map(a => ({
                                                ...a,
                                                machines: a.machines.map(m => ({
                                                  ...m,
                                                  parts: m.parts?.map(p => p.id === part.id ? { ...p, name: e.target.value } : p)
                                                }))
                                              }))
                                            }));
                                            setFactoryStructure(updated);
                                          }}
                                          onBlur={() => saveFactory(factoryStructure)}
                                          className="bg-white border border-slate-200 px-2 py-0.5 rounded focus:ring-1 focus:ring-blue-500 outline-none"
                                        />
                                      ) : (
                                        <span>{part.name}</span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-3">
                                      <span className="font-mono text-slate-300">{part.id}</span>
                                      {isEditing && (
                                        <button
                                          onClick={() => deletePart(factory.id, area.id, machine.id, part.id)}
                                          className="p-1 text-slate-300 hover:text-red-500 transition-colors"
                                          aria-label={`Delete part ${part.name}`}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                ))}
                                {isEditing && (!machine.parts || machine.parts.length === 0) && (
                                  <div className="text-[10px] text-slate-400 italic py-2">No parts defined for this machine.</div>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
            <LayoutDashboard className="text-blue-600" />
            NodeTrak Dashboard
          </h1>
          <p className="text-slate-500">Operational Bottleneck Analysis</p>
        </div>
        <div className="flex items-center self-start sm:self-auto bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('analytics')}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${activeTab === 'analytics' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}
          >
            Analytics
          </button>
          <button
            onClick={() => setActiveTab('registry')}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${activeTab === 'registry' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}
          >
            Machine Registry
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-bold whitespace-nowrap transition-all ${activeTab === 'users' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500'}`}
          >
            <Users className="w-4 h-4" />
            Users
          </button>
        </div>
      </header>

      {activeTab === 'analytics' ? (
        <>
          {logs.length === 0 && (
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">New workspace? Pick a workplace template.</h2>
                <p className="text-sm text-slate-500">Set the level labels, an example structure and matching issue types in one step.</p>
              </div>
              <button
                onClick={() => setActiveTab('registry')}
                className="px-4 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-sm hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                Choose a template
              </button>
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <div className="flex items-center gap-3 text-slate-500">
                <AlertTriangle className="w-5 h-5 text-amber-500" />
                <span className="font-medium">Top Bottleneck</span>
              </div>
              <div className="text-2xl font-bold text-slate-900">{chartData[0]?.name || 'N/A'}</div>
              <div className="text-sm text-slate-400">{chartData[0]?.value || 0} reports logged</div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <div className="flex items-center gap-3 text-slate-500">
                <TrendingUp className="w-5 h-5 text-green-500" />
                <span className="font-medium">Most Common Issue</span>
              </div>
              <div className="text-2xl font-bold text-slate-900 capitalize">
                {issueData.sort((a, b) => (b.value as number) - (a.value as number))[0]?.name || 'N/A'}
              </div>
              <div className="text-sm text-slate-400">Based on historical data</div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-red-50 space-y-4">
              <div className="flex items-center gap-3 text-slate-500">
                <AlertTriangle className="w-5 h-5 text-red-500" />
                <span className="font-medium">Active Incidents</span>
              </div>
              <div className={`text-2xl font-bold ${ongoingCount > 0 ? 'text-red-600' : 'text-green-600'}`}>
                {ongoingCount > 0 ? ongoingCount : 'None'}
              </div>
              <div className="text-sm text-slate-400">
                {ongoingCount > 0 ? 'Machines still down' : 'All machines operational'}
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-4">
              <div className="flex items-center gap-3 text-slate-500">
                <Timer className="w-5 h-5 text-blue-500" />
                <span className="font-medium">Avg Downtime</span>
              </div>
              <div className="text-2xl font-bold text-slate-900">
                {resolvedEvents.length > 0 ? formatDuration(avgDowntimeMs) : 'N/A'}
              </div>
              <div className="text-sm text-slate-400">
                Mean of {resolvedEvents.length} resolved incident{resolvedEvents.length === 1 ? '' : 's'}
                {ongoingCount > 0 && `; ${ongoingCount} ongoing excluded`}
              </div>
            </div>
          </div>

          {/* Stock summary, refreshed by the 5s fetchData poll */}
          <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-5">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Boxes className="w-5 h-5 text-blue-600" />
                  Stock on the shelves
                </h2>
                <p className="text-sm text-slate-500">
                  Counts made by staff on their walk-rounds. Each quantity is the last time someone physically looked.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-green-700 bg-green-50 border border-green-100 rounded-full px-2.5 py-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" aria-hidden="true"></span>
                  Checked {shortTime(stockUpdatedAt)}
                </span>
                {onOpenInventory && (
                  <button
                    onClick={onOpenInventory}
                    className="text-xs font-bold text-blue-600 hover:text-blue-700 border border-blue-200 bg-blue-50 rounded-full px-3 py-1.5 transition-colors"
                  >
                    Open inventory
                  </button>
                )}
              </div>
            </div>

            {!stock ? (
              <p className="text-sm text-slate-500">Loading stock...</p>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Items</div>
                    <div className="text-2xl font-bold text-slate-900 tabular-nums">{stock.summary.items.toLocaleString('en-GB')}</div>
                    <div className="text-[11px] text-slate-400">in the catalogue</div>
                  </div>
                  <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Low or out</div>
                    <div className="text-2xl font-bold text-amber-700 tabular-nums">{stock.summary.low}</div>
                    <div className="text-[11px] text-amber-700/70">{stock.summary.out} at zero</div>
                  </div>
                  <div className="rounded-xl border border-green-100 bg-green-50/60 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-green-700">Counted in {stock.summary.staleHours}h</div>
                    <div className="text-2xl font-bold text-green-700 tabular-nums">{stock.summary.countedRecent}</div>
                    <div className="text-[11px] text-green-700/70">
                      {stock.summary.lastCountAt ? `last at ${shortTime(stock.summary.lastCountAt)}` : 'no counts yet'}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Needs a count</div>
                    <div className="text-2xl font-bold text-slate-900 tabular-nums">{stock.summary.stale + stock.summary.neverCounted}</div>
                    <div className="text-[11px] text-slate-400">{stock.summary.neverCounted} never counted</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                  <div className="space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Footprints className="w-3.5 h-3.5" /> Walk-rounds
                    </h3>
                    {stock.walks.filter((w) => w.status !== 'done').length === 0 ? (
                      <p className="text-sm text-slate-500">No walk-rounds open.</p>
                    ) : (
                      stock.walks.filter((w) => w.status !== 'done').slice(0, 4).map((walk) => {
                        const pct = walk.totalItems > 0
                          ? Math.min(100, Math.round((walk.countedItems / walk.totalItems) * 100))
                          : 0;
                        return (
                          <div key={walk.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-3 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-bold text-slate-900 truncate">
                                {stockAreaLabel(walk.factoryId, walk.areaId)}
                              </span>
                              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                                walk.status === 'in_progress'
                                  ? 'bg-blue-50 text-blue-800 border-blue-100'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}>
                                {walk.status === 'in_progress' ? 'In progress' : 'Requested'}
                              </span>
                            </div>
                            {walk.totalItems > 0 && walk.totalItems <= 150 && (
                              <div className="h-1.5 w-full rounded-full bg-slate-200/70 overflow-hidden">
                                <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${pct}%` }}></div>
                              </div>
                            )}
                            <div className="text-xs text-slate-500">
                              {walk.countedItems} counted{walk.totalItems > 0 ? ` of ${walk.totalItems.toLocaleString('en-GB')} in the area` : ''}
                              {walk.lastCountAt ? ` · last ${shortTime(walk.lastCountAt)}` : ''}
                            </div>
                            {walk.note && <p className="text-xs text-slate-500 truncate">“{walk.note}”</p>}
                          </div>
                        );
                      })
                    )}
                    {stock.recentCounts.length > 0 && (
                      <div className="pt-1">
                        <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">Recently counted</h4>
                        <div className="space-y-1">
                          {stock.recentCounts.slice(0, 4).map((count) => (
                            <div key={count.itemId} className="flex items-center justify-between gap-2 text-xs">
                              <span className="text-slate-600 truncate">
                                {count.name}
                                <span className="text-slate-400"> · {count.shelf || 'No shelf noted'}</span>
                              </span>
                              <span className="text-slate-500 tabular-nums whitespace-nowrap">
                                {count.quantity} · {shortTime(count.countedAt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-2 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Needs ordering</h3>
                      <button
                        type="button"
                        onClick={() => void downloadStockCsv({ status: 'low' })}
                        className="text-[11px] font-bold text-blue-600 hover:text-blue-700"
                      >
                        Order list CSV
                      </button>
                    </div>
                    {stock.needsOrder.length === 0 ? (
                      <p className="text-sm text-slate-500">Nothing is at or below its reorder level.</p>
                    ) : (
                      <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                        {stock.needsOrder.map((item) => {
                          const qty = item.lastQuantity ?? 0;
                          const out = qty === 0;
                          const suggested = item.targetLevel !== null
                            ? Math.max(0, item.targetLevel - qty)
                            : null;
                          return (
                            <div key={item.id} className="p-3 flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-slate-900 truncate">{item.name}</div>
                                <div className="text-xs text-slate-500 truncate">
                                  {item.shelf || 'No shelf noted'} · {stockAreaLabel(item.factoryId, item.areaId)}
                                  {item.lastCountedAt ? ` · counted ${shortTime(item.lastCountedAt)}` : ''}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className={`text-sm font-bold tabular-nums ${out ? 'text-red-600' : 'text-amber-700'}`}>
                                  {qty} {item.unit || 'left'}
                                </div>
                                <div className="text-[11px] text-slate-400">
                                  {suggested !== null
                                    ? `order ${suggested}`
                                    : item.reorderLevel !== null
                                      ? `reorder at ${item.reorderLevel}`
                                      : 'no reorder level'}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    <p className="text-[11px] text-slate-400">
                      Based on the last count of each item. Suggested order uses the target level when one is set.
                    </p>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-6">
              <h2 className="text-lg font-bold text-slate-900">Failure Reports by Machine (Pareto)</h2>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e0d2" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#4d5868', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#4d5868', fontSize: 12 }} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                    <Bar dataKey="value" fill="#ff6a1a" radius={[4, 4, 0, 0]} barSize={40} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 space-y-6">
              <h2 className="text-lg font-bold text-slate-900">Issue Type Distribution</h2>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={issueData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e7e0d2" />
                    <XAxis type="number" axisLine={false} tickLine={false} hide />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: '#4d5868', fontSize: 12 }} width={100} />
                    <Tooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                    <Bar dataKey="value" fill="#4d5868" radius={[0, 4, 4, 0]} barSize={20} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Downtime Events Table */}
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">Downtime Events</h2>
              <p className="text-sm text-slate-400 mt-1">
                Each failure is paired with its resolution to calculate actual downtime. Ongoing incidents are highlighted.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Machine</th>
                    <th className="px-6 py-4">Failure Logged</th>
                    <th className="px-6 py-4">Back Online</th>
                    <th className="px-6 py-4">Downtime</th>
                    <th className="px-6 py-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {downtimeEvents.map((evt, i) => (
                    <tr key={i} className={`hover:bg-slate-50/50 transition-colors ${evt.isOngoing ? 'bg-red-50/30' : ''}`}>
                      <td className="px-6 py-4 text-sm font-semibold text-slate-900">{evt.machineName}</td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {new Date(evt.failureTime).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-500">
                        {evt.resolutionTime ? new Date(evt.resolutionTime).toLocaleString() : '-'}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`text-sm font-bold ${evt.isOngoing ? 'text-red-600' : 'text-slate-700'}`}>
                          {formatDuration(evt.durationMs)}
                          {evt.isOngoing ? ' and counting' : ''}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {evt.isOngoing ? (
                          <span className="px-2 py-1 rounded-full bg-red-100 text-red-700 text-[10px] font-bold uppercase flex items-center gap-1 w-fit">
                            <AlertTriangle className="w-3 h-3" /> Down
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded-full bg-green-100 text-green-700 text-[10px] font-bold uppercase flex items-center gap-1 w-fit">
                            <CheckCheck className="w-3 h-3" /> Resolved
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {downtimeEvents.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-6 py-12 text-center text-slate-400 italic">
                        No downtime events recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Recent Logs */}
          <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
            <div className="p-6 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">Recent Logs</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-500 text-xs font-bold uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Timestamp</th>
                    <th className="px-6 py-4">Machine</th>
                    <th className="px-6 py-4">Event</th>
                    <th className="px-6 py-4">Description</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {/* The server returns logs ORDER BY timestamp DESC, so the ten
                      most recent are at the head of the array. The previous
                      slice(-10).reverse() took the ten OLDEST and displayed them
                      under a "Recent Logs" heading. */}
                  {logs.slice(0, 10).map((log, i) => {
                    const isResolution = log.logType === 'resolution';
                    return (
                      <tr key={i} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-4 text-sm text-slate-500">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td className="px-6 py-4 text-sm font-semibold text-slate-900">
                          <div className="flex flex-col">
                            <span>{getMachineName(log.factoryId, log.areaId, log.machineId)}</span>
                            {log.partId && log.partId !== 'OTHER' && (
                              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                                <Cpu className="w-2 h-2" />{log.partId}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {isResolution ? (
                            <span className="px-2 py-1 rounded-full bg-green-100 text-green-700 text-[10px] font-bold uppercase flex items-center gap-1 w-fit">
                              <CheckCheck className="w-3 h-3" /> Back Online
                            </span>
                          ) : (
                            <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold uppercase">
                              {log.issueType}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600 max-w-xs truncate">
                          {isResolution ? 'Machine marked as operational' : (log.description || 'No details provided')}
                        </td>
                      </tr>
                    );
                  })}
                  {logs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-6 py-12 text-center text-slate-400 italic">
                        No reports logged yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : activeTab === 'users' ? (
        <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-lg font-bold text-slate-900">User Management</h2>
            <p className="text-sm text-slate-500">Add or remove authorised users. Only listed accounts can sign in via Google.</p>
          </div>
          <UserManagement />
        </section>
      ) : (
        <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-6 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Machine Registry & Hierarchy</h2>
              <p className="text-sm text-slate-500">Configure your factory structure and drill down into specific machine parts.</p>
            </div>
            <button
              onClick={() => setIsEditing(!isEditing)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                isEditing ? 'bg-green-600 text-white shadow-lg shadow-green-100' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {isEditing ? <Check className="w-4 h-4" /> : <Edit2 className="w-4 h-4" />}
              {isEditing ? 'Finish Editing' : 'Edit Structure'}
            </button>
          </div>
          <div className="p-6 border-b border-slate-100 bg-slate-50/60 space-y-3">
            <div>
              <h3 className="font-bold text-slate-900">Start from a workplace template</h3>
              <p className="text-sm text-slate-500">
                Sets the level labels, an example hierarchy and matching issue types. Replaces the current structure; existing reports keep their stored IDs.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {WORKPLACE_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  onClick={() => applyTemplate(template)}
                  className="text-left p-3 rounded-xl border border-slate-200 bg-white hover:border-blue-600 transition-all"
                >
                  <div className="font-bold text-sm text-slate-900">{template.label}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{template.factory.name}</div>
                  <div className="text-[10px] font-mono text-slate-400 mt-1.5">
                    {template.terminology.factory} / {template.terminology.area} / {template.terminology.machine} / {template.terminology.part}
                  </div>
                </button>
              ))}
            </div>
          </div>
          {renderRegistryHierarchy()}
        </section>
      )}

      {qrMachine && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50" role="dialog" aria-modal="true" aria-label="QR code for machine">
          <div className="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Scan to report</h2>
              <button onClick={() => setQrMachine(null)} className="p-1 text-slate-400 hover:text-slate-700" aria-label="Close">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-center space-y-1">
              <div className="font-bold text-slate-800">{qrMachine.machine.name}</div>
              <div className="text-xs font-mono text-slate-400">{qrMachine.machine.id}</div>
            </div>
            <div ref={qrSvgRef} className="flex justify-center bg-white p-4 rounded-xl border border-slate-100">
              <QRCodeSVG value={qrMachine.url} size={192} bgColor="#ffffff" fgColor="#000000" level="M" />
            </div>
            <p className="text-xs text-slate-500 text-center leading-relaxed">
              An employee scans this with their phone camera and is taken straight to reporting a fault on this {qrMachine.label.toLowerCase()}.
            </p>
            <button
              onClick={printQrLabel}
              className="w-full py-2.5 bg-slate-900 text-white rounded-xl font-bold text-sm hover:bg-slate-800 transition-colors"
            >
              Print label
            </button>
            <div className="flex gap-2">
              <button
                onClick={() => window.open(qrMachine.url, '_blank')}
                className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-200 transition-colors"
              >
                Open link
              </button>
              <button
                onClick={() => setQrMachine(null)}
                className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-200 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
