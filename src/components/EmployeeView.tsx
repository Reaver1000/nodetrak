import React, { useState, useEffect } from 'react';
import { saveLogLocally } from '../lib/db';
import { Factory as FactoryType, Area, Machine, MachinePart, levelLabel } from '../constants';
import {
  AlertCircle, CheckCircle2, Factory as FactoryIcon, Settings,
  AlertTriangle, ChevronRight, Search, ArrowLeft, QrCode, Cpu, CheckCheck,
} from 'lucide-react';

const DEFAULT_ISSUE_TYPES = [
  { id: 'mechanical', name: 'Mechanical Failure' },
  { id: 'electrical', name: 'Electrical Issue' },
  { id: 'software', name: 'Software Glitch' },
  { id: 'safety', name: 'Safety Concern' },
  { id: 'other', name: 'Other Bottleneck' },
];

// Custom template issue types keep the same five ids so they reuse the icons.
const ISSUE_ICONS: Record<string, typeof Settings> = {
  mechanical: Settings,
  electrical: AlertCircle,
  software: AlertTriangle,
  safety: AlertCircle,
  other: FactoryIcon,
};

function issueTypesFor(factory: FactoryType | undefined) {
  const list = factory?.issueTypes?.length ? factory.issueTypes : DEFAULT_ISSUE_TYPES;
  return list.map((type) => ({ ...type, icon: ISSUE_ICONS[type.id] || AlertCircle }));
}

type Step = 'mode' | 'resolveList' | 'factory' | 'area' | 'machine' | 'part' | 'issue' | 'details' | 'confirm' | 'alreadyDown';
type Mode = 'report' | 'resolve';

export default function EmployeeView() {
  const [factoryStructure, setFactoryStructure] = useState<FactoryType[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>('report');
  const [step, setStep] = useState<Step>('mode');
  const [selection, setSelection] = useState<{
    factory?: FactoryType;
    area?: Area;
    machine?: Machine;
    part?: MachinePart;
  }>({});
  const issueTypes = issueTypesFor(selection.factory);
  const [selectedIssue, setSelectedIssue] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'cooldown'>('idle');
  const [quickCode, setQuickCode] = useState('');
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [downInfo, setDownInfo] = useState<Map<string, { issueType: string; description: string }> | null>(null);

  const COOLDOWN_SECONDS = 30; // prevent rapid repeat submissions from the same device

  // Check if there's an active cooldown on mount
  useEffect(() => {
    fetchFactory();
    fetchOpen();
    checkCooldown();
  }, []);

  // Refresh the down-list when the device comes back online (e.g. wifi reconnects).
  useEffect(() => {
    const onOnline = () => fetchOpen();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, []);

  // Tick the cooldown timer down every second
  useEffect(() => {
    if (cooldownRemaining <= 0) {
      if (status === 'cooldown') setStatus('idle');
      return;
    }
    const timer = setTimeout(() => setCooldownRemaining(cooldownRemaining - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldownRemaining]);

  const checkCooldown = () => {
    const lastSubmit = localStorage.getItem('nodetrak_last_submit');
    if (!lastSubmit) return;
    const elapsed = Math.floor((Date.now() - parseInt(lastSubmit)) / 1000);
    if (elapsed < COOLDOWN_SECONDS) {
      setCooldownRemaining(COOLDOWN_SECONDS - elapsed);
      setStatus('cooldown');
    }
  };

  const startCooldown = () => {
    localStorage.setItem('nodetrak_last_submit', Date.now().toString());
    setCooldownRemaining(COOLDOWN_SECONDS);
  };

  const fetchFactory = async () => {
    try {
      const res = await fetch('/api/factory');
      const data = await res.json();
      setFactoryStructure(data);

      // If we arrived via a QR code link like ?machine=M-104, jump straight to that machine
      const params = new URLSearchParams(window.location.search);
      const machineId = params.get('machine');
      if (machineId) {
        jumpToMachine(data, machineId);
      }
    } catch (err) {
      console.error('Failed to fetch factory structure:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch the set of currently-down machines, so "Mark as Back Online" can list
  // only the machines that are actually down, and "Report a Problem" can show a
  // worker that a machine is already reported instead of letting them duplicate.
  const fetchOpen = async (): Promise<boolean> => {
    try {
      const res = await fetch('/api/logs/open');
      if (res.ok) {
        const data = await res.json();
        const map = new Map<string, { issueType: string; description: string }>();
        for (const d of data) {
          map.set(`${d.factoryId}|${d.areaId}|${d.machineId}`, {
            issueType: d.issueType,
            description: d.description,
          });
        }
        setDownInfo(map);
        return true;
      }
    } catch (err) {
      console.error('Failed to fetch open machines:', err);
    }
    return false;
  };

  // Search the hierarchy for a machine by ID and skip to the right step
  const jumpToMachine = (factories: FactoryType[], code: string): boolean => {
    for (const f of factories) {
      for (const a of f.areas) {
        const m = a.machines.find(m => m.id === code && !m.retired);
        if (m) {
          setSelection({ factory: f, area: a, machine: m });
          if (m.parts && m.parts.length > 0) {
            setStep('part');
          } else {
            setStep(mode === 'resolve' ? 'confirm' : 'issue');
          }
          return true;
        }
      }
    }
    return false;
  };

  const handleQuickAccess = (code: string) => {
    if (jumpToMachine(factoryStructure, code)) {
      setQuickCode('');
    }
  };

  // Where to go after selecting a machine (or part) - depends on report vs resolve mode
  const nextStep = (): Step => mode === 'resolve' ? 'confirm' : 'issue';

  const isDown = (factoryId: string | undefined, areaId: string | undefined, machineId: string) =>
    downInfo !== null && downInfo.has(`${factoryId}|${areaId}|${machineId}`);

  // In resolve mode, list only machines currently down. If the open set hasn't
  // loaded yet (or the request failed), fall back to showing everything.
  const resolving = mode === 'resolve';
  const showAll = !resolving || downInfo === null;

  // Flat list of currently-down machines (name + location), for the resolve flow.
  const downMachines = () => {
    if (!downInfo) return [];
    const list: { factoryId: string; areaId: string; machineId: string; machineName: string; areaName: string; factoryName: string }[] = [];
    for (const key of downInfo.keys()) {
      const [factoryId, areaId, machineId] = key.split('|');
      const factory = factoryStructure.find(f => f.id === factoryId);
      const area = factory?.areas.find(a => a.id === areaId);
      const machine = area?.machines.find(m => m.id === machineId);
      list.push({
        factoryId,
        areaId,
        machineId,
        machineName: machine?.name || 'Other Machine (not listed)',
        areaName: area?.name || 'Other Area',
        factoryName: factory?.name || 'Other Factory',
      });
    }
    return list;
  };

  const handleSubmit = async () => {
    if (!selection.factory) return;
    setStatus('submitting');

    try {
      await saveLogLocally({
        logType: mode === 'report' ? 'failure' : 'resolution',
        factoryId: selection.factory.id,
        areaId: selection.area?.id || 'OTHER',
        machineId: selection.machine?.id || 'OTHER',
        partId: selection.part?.id,
        issueType: mode === 'report' ? selectedIssue : 'resolution',
        description: mode === 'report' ? description : '',
        timestamp: Date.now(),
      });

      setStatus('success');
      startCooldown();
      setTimeout(() => {
        // Reset everything for the next report
        setStatus('cooldown');
        setStep('mode');
        setMode('report');
        setSelection({});
        setSelectedIssue('');
        setDescription('');
        fetchOpen();
      }, 2000);
    } catch (err) {
      console.error('Failed to save log:', err);
      setStatus('idle');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  const renderStep = () => {
    switch (step) {

      case 'mode':
        return (
          <div className="space-y-4">
            {cooldownRemaining > 0 && (
              <div className="bg-amber-100 border border-amber-200 text-amber-800 text-sm p-3 rounded-xl text-center">
                Please wait {cooldownRemaining}s before submitting another report.
              </div>
            )}
            <p className="text-sm text-slate-500 text-center">What would you like to do?</p>
            <button
              onClick={() => { setMode('report'); setStep('factory'); }}
              disabled={cooldownRemaining > 0}
              className="w-full p-5 text-left rounded-xl border-2 border-slate-100 bg-white hover:border-red-500 transition-all flex items-center gap-4 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <div className="font-bold text-slate-800">Report a Problem</div>
                <div className="text-xs text-slate-400">Log a new fault or bottleneck</div>
              </div>
            </button>
            <button
              onClick={async () => { setMode('resolve'); const ok = await fetchOpen(); setStep(ok ? 'resolveList' : 'factory'); }}
              disabled={cooldownRemaining > 0}
              className="w-full p-5 text-left rounded-xl border-2 border-slate-100 bg-white hover:border-green-500 transition-all flex items-center gap-4 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center">
                <CheckCheck className="w-5 h-5 text-green-500" />
              </div>
              <div>
                <div className="font-bold text-slate-800">Mark as Back Online</div>
                <div className="text-xs text-slate-400">Confirm a machine is now working</div>
              </div>
            </button>
          </div>
        );

      case 'resolveList': {
        const machines = downMachines();
        return (
          <div className="space-y-4">
            <button onClick={() => setStep('mode')} className="flex items-center gap-2 text-sm font-bold text-blue-600">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <p className="text-sm text-slate-500 text-center">Which machine is back online?</p>
            {machines.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-10">No machines are currently reported as down.</p>
            ) : (
              <div className="grid gap-2">
                {machines.map(m => (
                  <button
                    key={`${m.factoryId}|${m.areaId}|${m.machineId}`}
                    onClick={() => {
                      setSelection({
                        factory: { id: m.factoryId, name: m.factoryName, areas: [] },
                        area: { id: m.areaId, name: m.areaName, machines: [] },
                        machine: { id: m.machineId, name: m.machineName },
                      });
                      setStep('confirm');
                    }}
                    className="p-4 text-left rounded-xl border-2 border-slate-100 bg-white hover:border-green-500 transition-all flex items-center justify-between"
                  >
                    <div>
                      <div className="font-bold text-slate-800">{m.machineName}</div>
                      <div className="text-xs text-slate-400">{m.areaName} · {m.factoryName}</div>
                    </div>
                    <ChevronRight className="w-5 h-5 text-slate-300" />
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      }

      case 'factory':
        return (
          <div className="space-y-4">
            <button onClick={() => setStep('mode')} className="flex items-center gap-2 text-sm font-bold text-blue-600">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            {/* Quick Access: type a machine code to jump straight there */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Enter Machine Code (e.g. M-104)"
                value={quickCode}
                onChange={(e) => {
                  const code = e.target.value.toUpperCase();
                  setQuickCode(code);
                  handleQuickAccess(code);
                }}
                className="w-full pl-10 pr-4 py-3 rounded-xl border-2 border-slate-100 focus:border-blue-600 focus:ring-0 transition-all font-mono uppercase"
              />
            </div>
            <div className="grid gap-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">Select Factory</label>
              {(showAll
                ? factoryStructure
                : factoryStructure.filter(f => f.areas.some(a => a.machines.some(m => !m.retired && isDown(f.id, a.id, m.id))))
              ).map(f => (
                <button
                  key={f.id}
                  onClick={() => { setSelection({ factory: f }); setStep('area'); }}
                  className="p-4 text-left rounded-xl border-2 border-slate-100 bg-white hover:border-blue-600 transition-all flex items-center justify-between"
                >
                  <span className="font-bold text-slate-700">{f.name}</span>
                  <ChevronRight className="w-5 h-5 text-slate-300" />
                </button>
              ))}
              <button
                onClick={() => {
                  setSelection({ factory: { id: 'OTHER', name: 'Other Factory', areas: [] } });
                  setStep(nextStep());
                }}
                className="p-4 text-left rounded-xl border-2 border-slate-100 bg-slate-50 hover:border-blue-600 transition-all italic text-slate-500 font-bold"
              >
                Other Factory
              </button>
            </div>
          </div>
        );

      case 'area':
        return (
          <div className="space-y-4">
            <button onClick={() => setStep('factory')} className="flex items-center gap-2 text-sm font-bold text-blue-600">
              <ArrowLeft className="w-4 h-4" /> Back to Factories
            </button>
            <div className="grid gap-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
                Select {levelLabel(selection.factory?.terminology, 'area')} in {selection.factory?.name}
              </label>
              {(showAll
                ? selection.factory?.areas
                : selection.factory?.areas.filter(a => a.machines.some(m => !m.retired && isDown(selection.factory?.id, a.id, m.id)))
              )?.map(a => (
                <button
                  key={a.id}
                  onClick={() => { setSelection({ ...selection, area: a }); setStep('machine'); }}
                  className="p-4 text-left rounded-xl border-2 border-slate-100 bg-white hover:border-blue-600 transition-all flex items-center justify-between"
                >
                  <span className="font-bold text-slate-700">{a.name}</span>
                  <ChevronRight className="w-5 h-5 text-slate-300" />
                </button>
              ))}
              <button
                onClick={() => {
                  setSelection({ ...selection, area: { id: 'OTHER', name: `Other ${levelLabel(selection.factory?.terminology, 'area')}`, machines: [] } });
                  setStep(nextStep());
                }}
                className="p-4 text-left rounded-xl border-2 border-slate-100 bg-slate-50 hover:border-blue-600 transition-all italic text-slate-500 font-bold"
              >
                {`Other ${levelLabel(selection.factory?.terminology, 'area')}`}
              </button>
            </div>
          </div>
        );

      case 'machine':
        return (
          <div className="space-y-4">
            <button onClick={() => setStep('area')} className="flex items-center gap-2 text-sm font-bold text-blue-600">
              <ArrowLeft className="w-4 h-4" /> Back to Areas
            </button>
            <div className="grid gap-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
                Select {levelLabel(selection.factory?.terminology, 'machine')} in {selection.area?.name}
              </label>
              {selection.area?.machines.filter(m => !m.retired && (showAll || isDown(selection.factory?.id, selection.area?.id, m.id))).map(m => (
                <button
                  key={m.id}
                  onClick={() => {
                    setSelection({ ...selection, machine: m });
                    if (mode === 'report' && isDown(selection.factory?.id, selection.area?.id, m.id)) {
                      setStep('alreadyDown');
                    } else if (m.parts && m.parts.length > 0) {
                      setStep('part');
                    } else {
                      setStep(nextStep());
                    }
                  }}
                  className="p-4 text-left rounded-xl border-2 border-slate-100 bg-white hover:border-blue-600 transition-all flex flex-col"
                >
                  <div className="flex items-center justify-between w-full">
                    <span className="font-bold text-slate-700">{m.name}</span>
                    <ChevronRight className="w-5 h-5 text-slate-300" />
                  </div>
                  <span className="text-xs text-slate-400 font-mono uppercase">{m.id}</span>
                </button>
              ))}
              <button
                onClick={() => {
                  setSelection({ ...selection, machine: { id: 'OTHER', name: `Other ${levelLabel(selection.factory?.terminology, 'machine')}` } });
                  setStep(nextStep());
                }}
                className="p-4 text-left rounded-xl border-2 border-slate-100 bg-slate-50 hover:border-blue-600 transition-all italic text-slate-500 font-bold"
              >
                {`Other ${levelLabel(selection.factory?.terminology, 'machine')}`}
              </button>
            </div>
          </div>
        );

      case 'alreadyDown': {
        const key = `${selection.factory?.id}|${selection.area?.id}|${selection.machine?.id}`;
        const info = downInfo?.get(key);
        const issueName = info ? (issueTypes.find(t => t.id === info.issueType)?.name || info.issueType) : '';
        return (
          <div className="space-y-6">
            <button onClick={() => setStep('machine')} className="flex items-center gap-2 text-sm font-bold text-blue-600">
              <ArrowLeft className="w-4 h-4" /> Back to Machines
            </button>
            <div className="bg-amber-50 p-5 rounded-xl border border-amber-200 space-y-3 text-center">
              <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
              <div className="font-bold text-amber-800 text-lg">Already reported</div>
              <p className="text-sm text-amber-700">
                {selection.machine?.name} already has an open report and is being handled.
              </p>
              {info && (
                <div className="text-left text-sm text-amber-800 bg-amber-100 rounded-lg p-3 space-y-1">
                  <div className="font-bold">{issueName}</div>
                  {info.description && <div>"{info.description}"</div>}
                </div>
              )}
              <p className="text-xs text-amber-600">No need to report it again.</p>
            </div>
            <button
              onClick={() => { setStep('mode'); setMode('report'); setSelection({}); }}
              className="w-full py-4 rounded-xl font-bold text-white bg-slate-900 active:scale-95 transition-all"
            >
              OK
            </button>
            <button
              onClick={() => { if (selection.machine?.parts?.length) setStep('part'); else setStep(nextStep()); }}
              className="w-full py-3 rounded-xl text-sm font-bold text-slate-500 border-2 border-slate-200 hover:border-slate-400 transition-all"
            >
              It's a different fault - report anyway
            </button>
          </div>
        );
      }

      case 'part':
        return (
          <div className="space-y-4">
            <button onClick={() => setStep('machine')} className="flex items-center gap-2 text-sm font-bold text-blue-600">
              <ArrowLeft className="w-4 h-4" /> Back to Machines
            </button>
            <div className="grid gap-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wider px-1">
                Select {levelLabel(selection.factory?.terminology, 'part')} for {selection.machine?.name}
              </label>
              {selection.machine?.parts?.map(p => (
                <button
                  key={p.id}
                  onClick={() => { setSelection({ ...selection, part: p }); setStep(nextStep()); }}
                  className="p-4 text-left rounded-xl border-2 border-slate-100 bg-white hover:border-blue-600 transition-all flex items-center gap-3"
                >
                  <Cpu className="w-4 h-4 text-slate-400" />
                  <span className="font-bold text-slate-700">{p.name}</span>
                </button>
              ))}
              <button
                onClick={() => { setSelection({ ...selection, part: { id: 'OTHER', name: `Other ${levelLabel(selection.factory?.terminology, 'part')}` } }); setStep(nextStep()); }}
                className="p-4 text-left rounded-xl border-2 border-slate-100 bg-slate-50 hover:border-blue-600 transition-all italic text-slate-500 font-bold"
              >
                {`Other ${levelLabel(selection.factory?.terminology, 'part')}`}
              </button>
            </div>
          </div>
        );

      case 'issue':
        return (
          <div className="space-y-6">
            <div className="bg-blue-50 p-4 rounded-xl border border-blue-100 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold text-blue-400 uppercase">Selected Target</div>
                <div className="font-bold text-blue-700">
                  {selection.machine?.name} {selection.part ? `> ${selection.part.name}` : ''}
                </div>
              </div>
              <button
                onClick={() => { setStep('factory'); setSelection({}); }}
                className="text-xs font-bold text-blue-600 underline"
              >
                Change
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="col-span-2 text-xs font-bold text-slate-400 uppercase tracking-wider px-1">What is the problem?</label>
              {issueTypes.map((type) => {
                const Icon = type.icon;
                return (
                  <button
                    key={type.id}
                    onClick={() => { setSelectedIssue(type.id); setStep('details'); }}
                    className="p-4 text-center rounded-xl border-2 border-slate-100 bg-white hover:border-blue-600 transition-all flex flex-col items-center gap-2"
                  >
                    <Icon className="w-6 h-6 text-slate-400" />
                    <span className="text-xs font-bold text-slate-600">{type.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );

      case 'details':
        return (
          <div className="space-y-6">
            <button onClick={() => setStep('issue')} className="flex items-center gap-2 text-sm font-bold text-blue-600">
              <ArrowLeft className="w-4 h-4" /> Back to Issue
            </button>
            <div className="space-y-3">
              <label className="text-sm font-medium text-slate-700 block">Additional Details (Optional)</label>
              <textarea
                autoFocus
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the bottleneck..."
                className="w-full p-4 rounded-xl border-2 border-slate-100 focus:border-blue-600 focus:ring-0 transition-all resize-none h-32"
              />
              {/* The report carries no identifying data, but this is the one
                  free-text field where a user could add some themselves. Say so
                  at the point of entry rather than relying on a policy nobody
                  reads. */}
              <p className="text-xs text-slate-500 leading-relaxed">
                This report is anonymous - it is not linked to your account.
                Please describe the equipment and the fault only, and do not
                include names or other personal details about yourself or
                colleagues.
              </p>
            </div>
            <button
              onClick={handleSubmit}
              disabled={status !== 'idle'}
              className={`w-full py-4 rounded-xl font-bold text-white transition-all shadow-lg ${
                status === 'success' ? 'bg-green-500' : 'bg-slate-900 active:scale-95'
              } disabled:opacity-50`}
            >
              {status === 'submitting' ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Saving...
                </span>
              ) : status === 'success' ? (
                <span className="flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5" /> Report Submitted
                </span>
              ) : 'Complete Anonymous Report'}
            </button>
          </div>
        );

      case 'confirm':
        return (
          <div className="space-y-6">
            <button onClick={() => setStep('resolveList')} className="flex items-center gap-2 text-sm font-bold text-blue-600">
              <ArrowLeft className="w-4 h-4" /> Back
            </button>
            <div className="bg-green-50 p-5 rounded-xl border border-green-100 space-y-2 text-center">
              <CheckCheck className="w-8 h-8 text-green-500 mx-auto" />
              <div className="font-bold text-green-800 text-lg">
                {selection.machine?.name}
                {selection.part && selection.part.id !== 'OTHER' ? ` - ${selection.part.name}` : ''}
              </div>
              <div className="text-xs text-green-600 font-medium">
                {selection.area?.name} · {selection.factory?.name}
              </div>
            </div>
            <p className="text-sm text-slate-500 text-center">
              This will log the machine as operational so the system can calculate the total downtime.
            </p>
            <button
              onClick={handleSubmit}
              disabled={status !== 'idle'}
              className={`w-full py-4 rounded-xl font-bold text-white transition-all shadow-lg ${
                status === 'success' ? 'bg-green-400' : 'bg-green-600 hover:bg-green-700 active:scale-95'
              } disabled:opacity-50`}
            >
              {status === 'submitting' ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Logging...
                </span>
              ) : status === 'success' ? (
                <span className="flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-5 h-5" /> Marked as Online
                </span>
              ) : 'Confirm Machine is Back Online'}
            </button>
          </div>
        );
    }
  };

  return (
    <div className="max-w-md mx-auto p-4 space-y-6">
      <header className="text-center space-y-2">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          {mode === 'resolve' ? 'Mark as Back Online' : 'Report Bottleneck'}
        </h1>
        <div className="flex items-center justify-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-widest">
          <QrCode className="w-3 h-3" />
          Anonymous Reporting
        </div>
      </header>
      {renderStep()}
    </div>
  );
}
