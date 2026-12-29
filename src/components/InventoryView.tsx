import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, Boxes, CheckCircle2, Clock, MapPin, Plus, RotateCcw, Search, ShieldCheck, Trash2,
} from 'lucide-react';
import type { Factory, Area } from '../constants';

interface InventoryItem {
  id: number;
  factoryId: string;
  areaId: string;
  itemName: string;
  quantity: string;
  locationNote: string;
  notes: string;
  status: 'present' | 'gone';
  createdAt: number;
  updatedAt: number;
}

interface AreaOption {
  key: string;
  factoryId: string;
  factoryName: string;
  areaId: string;
  areaName: string;
  areaLabel: string;
}

interface InventoryViewProps {
  canManage: boolean;
}

function formatSeen(ts: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(new Date(ts));
}

export default function InventoryView({ canManage }: InventoryViewProps) {
  const [factories, setFactories] = useState<Factory[]>([]);
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [areaKey, setAreaKey] = useState('');
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [locationNote, setLocationNote] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const itemInputRef = useRef<HTMLInputElement>(null);

  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'present' | 'gone' | 'all'>('present');
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = async () => {
    try {
      const [invRes, factoryRes] = await Promise.all([
        fetch('/api/inventory'),
        fetch('/api/factory'),
      ]);
      if (!invRes.ok || !factoryRes.ok) throw new Error('Could not load inventory');
      setItems(await invRes.json());
      setFactories(await factoryRes.json());
      setLoadError(null);
    } catch {
      setLoadError('Could not load inventory right now. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const areaOptions = useMemo<AreaOption[]>(() => {
    const list: AreaOption[] = [];
    for (const factory of factories) {
      for (const area of factory.areas || []) {
        list.push({
          key: `${factory.id}|${area.id}`,
          factoryId: factory.id,
          factoryName: factory.name,
          areaId: area.id,
          areaName: area.name,
          areaLabel: `${factory.name} / ${area.name}`,
        });
      }
    }
    return list;
  }, [factories]);

  const areaByKey = useMemo(() => {
    const map = new Map<string, AreaOption>();
    for (const option of areaOptions) map.set(option.key, option);
    return map;
  }, [areaOptions]);

  const optionByAreaId = useMemo(() => {
    const map = new Map<string, AreaOption>();
    for (const option of areaOptions) map.set(option.areaId, option);
    return map;
  }, [areaOptions]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSavedMessage(null);
    if (!areaKey) {
      setFormError('Choose an area first.');
      return;
    }
    if (!itemName.trim()) {
      setFormError('Give the item a name.');
      return;
    }
    const area = areaByKey.get(areaKey);
    if (!area) {
      setFormError('Choose an area first.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/inventory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          factoryId: area.factoryId,
          areaId: area.areaId,
          itemName,
          quantity,
          locationNote,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Could not save the observation.');
        return;
      }
      setItems((prev) => [data as InventoryItem, ...prev]);
      setSavedMessage(`Saved in ${area.areaLabel}. Add another item if you see one.`);
      setItemName('');
      setQuantity('');
      setLocationNote('');
      setNotes('');
      itemInputRef.current?.focus();
    } catch {
      setFormError('Could not reach the server. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (item: InventoryItem, status: 'present' | 'gone') => {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/inventory/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const updated = await res.json();
        setItems((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
      }
    } finally {
      setBusyId(null);
    }
  };

  const deleteItem = async (item: InventoryItem) => {
    if (!window.confirm(`Delete "${item.itemName}" from the inventory list?`)) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/inventory/${item.id}`, { method: 'DELETE' });
      if (res.ok) setItems((prev) => prev.filter((x) => x.id !== item.id));
    } finally {
      setBusyId(null);
    }
  };

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (areaFilter !== 'all' && item.areaId !== areaFilter) return false;
      if (!term) return true;
      const area = optionByAreaId.get(item.areaId);
      const haystack = [
        item.itemName, item.quantity, item.locationNote, item.notes,
        area?.areaName || '', area?.factoryName || '',
      ].join(' ').toLowerCase();
      return haystack.includes(term);
    });
  }, [items, search, statusFilter, areaFilter, optionByAreaId]);

  const groups = useMemo(() => {
    const map = new Map<string, { label: string; items: InventoryItem[] }>();
    for (const item of visible) {
      const area = optionByAreaId.get(item.areaId);
      const key = item.areaId;
      if (!map.has(key)) {
        map.set(key, {
          label: area ? area.areaLabel : 'Unknown area',
          items: [],
        });
      }
      map.get(key)!.items.push(item);
    }
    return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
  }, [visible, optionByAreaId]);

  const presentCount = items.filter((i) => i.status === 'present').length;

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
          <Boxes className="w-7 h-7 text-blue-600" />
          Inventory
        </h1>
        <p className="text-slate-500">
          What people can see lying around the site. A memory aid for forgotten corners, not a stock system.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-6 items-start">
        <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Add what you found</h2>
            <p className="text-sm text-slate-500 mt-1">
              Doing a walk-round? Pick the area, jot down what is sitting there and roughly where it is.
            </p>
          </div>

          <form onSubmit={submit} className="space-y-3" noValidate>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Area</span>
              <select
                value={areaKey}
                onChange={(e) => { setAreaKey(e.target.value); setFormError(null); }}
                className="w-full p-3 rounded-xl border-2 border-slate-100 bg-white text-sm focus:border-blue-600 outline-none"
              >
                <option value="">Choose an area...</option>
                {factories.map((factory) => (
                  <optgroup key={factory.id} label={factory.name}>
                    {(factory.areas || []).map((area: Area) => (
                      <option key={area.id} value={`${factory.id}|${area.id}`}>{area.name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Item *</span>
              <input
                ref={itemInputRef}
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Three rolls of barbed wire"
                maxLength={120}
                className="w-full p-3 rounded-xl border-2 border-slate-100 bg-white text-sm focus:border-blue-600 outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">How many</span>
                <input
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="e.g. 2 rolls, half a box"
                  maxLength={60}
                  className="w-full p-3 rounded-xl border-2 border-slate-100 bg-white text-sm focus:border-blue-600 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Where exactly</span>
                <input
                  value={locationNote}
                  onChange={(e) => setLocationNote(e.target.value)}
                  placeholder="e.g. Back of the storage cupboard"
                  maxLength={200}
                  className="w-full p-3 rounded-xl border-2 border-slate-100 bg-white text-sm focus:border-blue-600 outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Notes</span>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Condition, age, anything else useful..."
                maxLength={500}
                rows={3}
                className="w-full p-3 rounded-xl border-2 border-slate-100 bg-white text-sm focus:border-blue-600 outline-none resize-none"
              />
            </label>

            {formError && (
              <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 p-3 rounded-xl" role="alert">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            {savedMessage && (
              <div className="flex items-start gap-2 text-sm text-green-800 bg-green-50 border border-green-100 p-3 rounded-xl" role="status">
                <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{savedMessage}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 rounded-xl font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save observation'}
            </button>
          </form>

          <div className="flex items-start gap-2 text-xs text-slate-500 leading-relaxed border-t border-slate-100 pt-4">
            <ShieldCheck className="w-4 h-4 mt-0.5 flex-shrink-0 text-green-600" />
            <span>Observations are anonymous like fault reports. No name, device or session is attached.</span>
          </div>
        </section>

        <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
          <div className="p-6 border-b border-slate-100 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-lg font-bold text-slate-900">What is lying around</h2>
                <p className="text-sm text-slate-500">
                  {presentCount} {presentCount === 1 ? 'item' : 'items'} marked as still there.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search items, places, notes..."
                  aria-label="Search inventory"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                />
              </div>
              <select
                value={areaFilter}
                onChange={(e) => setAreaFilter(e.target.value)}
                aria-label="Filter by area"
                className="p-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
              >
                <option value="all">All areas</option>
                {areaOptions.map((area) => (
                  <option key={area.key} value={area.areaId}>{area.areaLabel}</option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'present' | 'gone' | 'all')}
                aria-label="Filter by status"
                className="p-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
              >
                <option value="present">Still there</option>
                <option value="gone">Cleared away</option>
                <option value="all">All</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading inventory...</div>
          ) : loadError ? (
            <div className="p-6">
              <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 p-3 rounded-xl" role="alert">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{loadError}</span>
              </div>
            </div>
          ) : groups.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Boxes className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-sm text-slate-500">
                {items.length === 0
                  ? 'Nothing recorded yet. The next time you walk through an area, add what you can see.'
                  : 'No observations match these filters.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {groups.map((group) => (
                <div key={group.label} className="p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">{group.label}</h3>
                    <span className="text-xs font-mono text-slate-400">
                      {group.items.length} {group.items.length === 1 ? 'observation' : 'observations'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    {group.items.map((item) => (
                      <div key={item.id} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 space-y-2">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-slate-900">{item.itemName}</span>
                            {item.quantity && (
                              <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-100">
                                {item.quantity}
                              </span>
                            )}
                          </div>
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            item.status === 'present'
                              ? 'bg-green-50 text-green-700 border border-green-100'
                              : 'bg-slate-100 text-slate-500 border border-slate-200'
                          }`}>
                            {item.status === 'present' ? 'Still there' : 'Cleared away'}
                          </span>
                        </div>
                        {item.locationNote && (
                          <div className="flex items-start gap-1.5 text-sm text-slate-600">
                            <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-slate-400" />
                            <span>{item.locationNote}</span>
                          </div>
                        )}
                        {item.notes && (
                          <p className="text-sm text-slate-500 leading-relaxed">{item.notes}</p>
                        )}
                        <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
                          <span className="flex items-center gap-1.5 text-xs text-slate-400">
                            <Clock className="w-3.5 h-3.5" />
                            Seen {formatSeen(item.createdAt)}
                          </span>
                          {canManage && (
                            <div className="flex items-center gap-2">
                              {item.status === 'present' ? (
                                <button
                                  onClick={() => changeStatus(item, 'gone')}
                                  disabled={busyId === item.id}
                                  className="text-xs font-bold text-blue-600 hover:text-blue-700 disabled:opacity-50"
                                >
                                  Mark as cleared
                                </button>
                              ) : (
                                <button
                                  onClick={() => changeStatus(item, 'present')}
                                  disabled={busyId === item.id}
                                  className="text-xs font-bold text-blue-600 hover:text-blue-700 disabled:opacity-50 flex items-center gap-1"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" /> Put back
                                </button>
                              )}
                              <button
                                onClick={() => deleteItem(item)}
                                disabled={busyId === item.id}
                                className="p-1.5 text-slate-400 hover:text-red-500 disabled:opacity-50"
                                aria-label={`Delete ${item.itemName}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
