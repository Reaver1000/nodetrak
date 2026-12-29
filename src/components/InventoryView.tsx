import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle, Boxes, CheckCircle2, Clock, Download, Footprints, MapPin, Pencil, Plus,
  Search, ShieldCheck, Trash2, Upload, X,
} from 'lucide-react';
import type { Factory, Area } from '../constants';
import { downloadStockCsv } from '../lib/stockExport';

interface StockItem {
  id: number;
  factoryId: string;
  areaId: string;
  sku: string;
  name: string;
  category: string;
  unit: string;
  shelf: string;
  notes: string;
  reorderLevel: number | null;
  targetLevel: number | null;
  lastQuantity: number | null;
  lastCountedAt: number | null;
  lastWalkId: number | null;
  walkQuantity?: number | null;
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

interface StockSummary {
  items: number;
  low: number;
  out: number;
  neverCounted: number;
  stale: number;
  countedRecent: number;
  lastCountAt: number | null;
  staleHours: number;
  categories: string[];
  openWalks: number;
}

type StatusFilter = 'all' | 'low' | 'out' | 'uncounted' | 'stale' | 'counted';
type SortKey = 'shelf' | 'name' | 'qty' | 'recent' | 'stale';

interface AreaOption {
  key: string;
  factoryId: string;
  factoryName: string;
  areaId: string;
  areaName: string;
  label: string;
}

const PAGE_SIZE = 25;
const WALK_PAGE_SIZE = 50;
const POLL_MS = 5000;

function formatSeen(ts: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
  }).format(new Date(ts));
}

function formatClock(ts: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(new Date(ts));
}

function formatHM(ts: number): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
}

function timeAgo(ts: number | null, now: number): string {
  if (!ts) return 'never';
  const mins = Math.floor(Math.max(0, now - ts) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

interface EditForm {
  areaKey: string;
  name: string;
  sku: string;
  shelf: string;
  category: string;
  unit: string;
  notes: string;
  reorderLevel: string;
  targetLevel: string;
}

interface AddForm {
  areaKey: string;
  name: string;
  shelf: string;
  sku: string;
  category: string;
  unit: string;
  quantity: string;
  reorderLevel: string;
  targetLevel: string;
}

const EMPTY_ADD_FORM: AddForm = {
  areaKey: '', name: '', shelf: '', sku: '', category: '', unit: '',
  quantity: '', reorderLevel: '', targetLevel: '',
};

export default function InventoryView({ canManage }: { canManage: boolean }) {
  const [factories, setFactories] = useState<Factory[]>([]);
  const [summary, setSummary] = useState<StockSummary | null>(null);
  const [walks, setWalks] = useState<StockWalk[]>([]);
  const [items, setItems] = useState<StockItem[]>([]);
  const [total, setTotal] = useState(0);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<number>(Date.now());
  const [now, setNow] = useState<number>(Date.now());
  const [tick, setTick] = useState(0);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Filters and paging
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [areaFilter, setAreaFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sort, setSort] = useState<SortKey>('shelf');
  const [page, setPage] = useState(1);
  const [walkOnlyUncounted, setWalkOnlyUncounted] = useState(false);

  // Active walk (persisted per tab so a refresh does not lose the walk)
  const [activeWalkId, setActiveWalkId] = useState<number | null>(() => {
    try {
      const raw = sessionStorage.getItem('nodetrak.activeWalk');
      const n = raw ? Number(raw) : 0;
      return Number.isInteger(n) && n > 0 ? n : null;
    } catch {
      return null;
    }
  });

  // Counting rows
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const countInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  // Walk-round requests
  const [requestAreaKey, setRequestAreaKey] = useState('');
  const [requestNote, setRequestNote] = useState('');
  const [requestError, setRequestError] = useState<string | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [walkBusyId, setWalkBusyId] = useState<number | null>(null);

  // Add item panel
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState<AddForm>(EMPTY_ADD_FORM);
  const [addError, setAddError] = useState<string | null>(null);
  const [addBusy, setAddBusy] = useState(false);

  // Edit item panel
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({
    areaKey: '', name: '', sku: '', shelf: '', category: '', unit: '', notes: '',
    reorderLevel: '', targetLevel: '',
  });
  const [editError, setEditError] = useState<string | null>(null);
  const [editBusy, setEditBusy] = useState(false);

  // CSV import
  const [importOpen, setImportOpen] = useState(false);
  const [importFileText, setImportFileText] = useState('');
  const [importFileName, setImportFileName] = useState('');
  const [importPaste, setImportPaste] = useState('');
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importResult, setImportResult] = useState<{
    added: number; updated: number; skipped: number; errors: { row: number; error: string }[];
  } | null>(null);

  const listSeq = useRef(0);
  const lastQueryKey = useRef('');

  const flash = (message: string) => {
    setActionMessage(message);
    window.setTimeout(() => {
      setActionMessage((current) => (current === message ? null : current));
    }, 4000);
  };

  const loadOverview = async (initial = false) => {
    try {
      const [overviewRes, factoryRes] = await Promise.all([
        fetch('/api/stock/overview'),
        initial ? fetch('/api/factory') : Promise.resolve(null),
      ]);
      if (!overviewRes.ok) throw new Error('overview');
      const data = await overviewRes.json();
      setSummary(data.summary);
      setWalks(data.walks);
      if (initial) {
        if (!factoryRes || !factoryRes.ok) throw new Error('factory');
        setFactories(await factoryRes.json());
      }
      setLoadError(null);
      setLastSynced(Date.now());
      setNow(Date.now());
    } catch {
      if (initial) setLoadError('Could not load stock right now. Check your connection and try again.');
    } finally {
      if (initial) {
        setLoading(false);
        setReady(true);
      }
    }
  };

  useEffect(() => {
    void loadOverview(true);
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      void loadOverview(false);
      setTick((t) => t + 1);
      setNow(Date.now());
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      if (activeWalkId) sessionStorage.setItem('nodetrak.activeWalk', String(activeWalkId));
      else sessionStorage.removeItem('nodetrak.activeWalk');
    } catch {
      // Storage can be blocked in private mode; the walk still works in memory.
    }
  }, [activeWalkId]);

  useEffect(() => {
    if (!ready) return;
    if (activeWalkId && !walks.some((w) => w.id === activeWalkId && w.status !== 'done')) {
      setActiveWalkId(null);
    }
  }, [ready, walks, activeWalkId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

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
          label: `${factory.name} / ${area.name}`,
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

  const areaFor = useMemo(() => {
    const map = new Map<string, AreaOption>();
    for (const option of areaOptions) map.set(`${option.factoryId}|${option.areaId}`, option);
    return (factoryId: string, areaId: string) =>
      map.get(`${factoryId}|${areaId}`) || {
        key: `${factoryId}|${areaId}`, factoryId, factoryName: '', areaId, areaName: 'Unknown area',
        label: 'Unknown area',
      };
  }, [areaOptions]);

  const activeWalk = useMemo(
    () => walks.find((w) => w.id === activeWalkId && w.status !== 'done') || null,
    [walks, activeWalkId],
  );

  const staleHours = summary?.staleHours ?? 24;

  const query = useMemo(() => {
    const limit = activeWalk ? WALK_PAGE_SIZE : PAGE_SIZE;
    const params: Record<string, string> = { page: String(page), limit: String(limit) };
    if (search) params.q = search;
    if (categoryFilter !== 'all') params.category = categoryFilter;
    if (statusFilter !== 'all') params.status = statusFilter;
    if (activeWalk) {
      params.areaId = activeWalk.areaId;
      params.walkId = String(activeWalk.id);
      params.sort = 'shelf';
      if (walkOnlyUncounted) params.notCountedInWalk = '1';
    } else {
      if (areaFilter !== 'all') params.areaId = areaFilter.split('|')[1] || '';
      params.sort = sort;
    }
    return params;
  }, [activeWalk, areaFilter, categoryFilter, statusFilter, sort, search, page, walkOnlyUncounted]);
  const queryKey = JSON.stringify(query);

  useEffect(() => {
    if (!ready) return;
    const seq = ++listSeq.current;
    const first = lastQueryKey.current !== queryKey;
    if (first) {
      lastQueryKey.current = queryKey;
      setListLoading(true);
    }
    const qs = new URLSearchParams(query).toString();
    fetch(`/api/stock/items?${qs}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('list');
        const data = await res.json();
        if (seq !== listSeq.current) return;
        setItems(data.items);
        setTotal(data.total);
      })
      .catch(() => {
        // Keep the last good list on screen; the next poll may recover.
      })
      .finally(() => {
        if (seq === listSeq.current) setListLoading(false);
      });
  }, [ready, tick, queryKey]);

  const resetForWalk = () => {
    setSearchInput('');
    setSearch('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setWalkOnlyUncounted(false);
    setSort('shelf');
    setPage(1);
    setEditingId(null);
  };

  const startWalk = async (walk: StockWalk) => {
    setWalkBusyId(walk.id);
    try {
      let current = walk;
      if (walk.status === 'requested') {
        const res = await fetch(`/api/stock/walks/${walk.id}/start`, { method: 'POST' });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          flash(data.error || 'Could not start that walk-round.');
          return;
        }
        current = await res.json();
      }
      resetForWalk();
      setActiveWalkId(current.id);
      void loadOverview(false);
    } catch {
      flash('Could not reach the server. Check your connection and try again.');
    } finally {
      setWalkBusyId(null);
    }
  };

  const pauseWalk = () => {
    if (!activeWalk) return;
    setAreaFilter(`${activeWalk.factoryId}|${activeWalk.areaId}`);
    setActiveWalkId(null);
    setPage(1);
    setEditingId(null);
  };

  const completeWalk = async (walk: StockWalk) => {
    setWalkBusyId(walk.id);
    try {
      const res = await fetch(`/api/stock/walks/${walk.id}/complete`, { method: 'POST' });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        flash(data.error || 'Could not finish that walk-round.');
        return;
      }
      const done: StockWalk = await res.json();
      if (activeWalkId === walk.id) {
        setActiveWalkId(null);
        setAreaFilter(`${walk.factoryId}|${walk.areaId}`);
        setPage(1);
        setEditingId(null);
      }
      flash(`Walk-round marked done: ${done.countedItems} ${done.countedItems === 1 ? 'item' : 'items'} counted.`);
      void loadOverview(false);
      setTick((t) => t + 1);
    } catch {
      flash('Could not reach the server. Check your connection and try again.');
    } finally {
      setWalkBusyId(null);
    }
  };

  const deleteWalk = async (walk: StockWalk) => {
    if (!window.confirm('Delete this walk-round request? Counts already recorded stay on the items.')) return;
    setWalkBusyId(walk.id);
    try {
      const res = await fetch(`/api/stock/walks/${walk.id}`, { method: 'DELETE' });
      if (res.ok) {
        if (activeWalkId === walk.id) setActiveWalkId(null);
        void loadOverview(false);
        setTick((t) => t + 1);
      } else {
        flash('Could not delete that walk-round.');
      }
    } catch {
      flash('Could not reach the server. Check your connection and try again.');
    } finally {
      setWalkBusyId(null);
    }
  };

  const submitRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    setRequestError(null);
    if (!requestAreaKey) {
      setRequestError('Choose an area to count.');
      return;
    }
    const area = areaByKey.get(requestAreaKey);
    if (!area) {
      setRequestError('Choose an area to count.');
      return;
    }
    setRequesting(true);
    try {
      const res = await fetch('/api/stock/walks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ factoryId: area.factoryId, areaId: area.areaId, note: requestNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRequestError(data.error || 'Could not create the walk-round request.');
        return;
      }
      setRequestNote('');
      flash(`Walk-round requested for ${area.label}. Staff will see it on their Inventory tab.`);
      void loadOverview(false);
    } catch {
      setRequestError('Could not reach the server. Check your connection and try again.');
    } finally {
      setRequesting(false);
    }
  };

  const clearDraft = (id: number) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const clearRowError = (id: number) => {
    setRowErrors((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const submitCount = async (item: StockItem) => {
    const raw = (drafts[item.id] ?? '').trim();
    if (raw === '') {
      setRowErrors((prev) => ({ ...prev, [item.id]: 'Enter a number first.' }));
      countInputRefs.current[item.id]?.focus();
      return;
    }
    const qty = Number(raw);
    if (!Number.isInteger(qty) || qty < 0) {
      setRowErrors((prev) => ({ ...prev, [item.id]: 'Whole numbers only.' }));
      countInputRefs.current[item.id]?.focus();
      return;
    }
    clearRowError(item.id);
    setSavingId(item.id);
    try {
      const res = await fetch('/api/stock/counts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ itemId: item.id, quantity: qty, walkId: activeWalk?.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRowErrors((prev) => ({ ...prev, [item.id]: data.error || 'Could not save that count.' }));
        return;
      }
      const updated: StockItem = { ...data.item, walkQuantity: activeWalk ? qty : undefined };
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, ...updated } : x)));
      if (data.walk) {
        setWalks((prev) => {
          const exists = prev.some((w) => w.id === data.walk.id);
          return exists ? prev.map((w) => (w.id === data.walk.id ? data.walk : w)) : [data.walk, ...prev];
        });
      }
      clearDraft(item.id);
      setSavedId(item.id);
      window.setTimeout(() => setSavedId((cur) => (cur === item.id ? null : cur)), 2500);

      // In a walk, move on to the next item that has not been counted yet.
      if (activeWalk) {
        const idx = items.findIndex((x) => x.id === item.id);
        for (let i = idx + 1; i < items.length; i++) {
          const candidate = items[i];
          if (candidate.id === item.id) continue;
          if (candidate.walkQuantity == null) {
            countInputRefs.current[candidate.id]?.focus();
            break;
          }
        }
      }

      void loadOverview(false);
      setTick((t) => t + 1);
    } catch {
      setRowErrors((prev) => ({ ...prev, [item.id]: 'Could not reach the server. Try again.' }));
    } finally {
      setSavingId(null);
    }
  };

  const openAdd = () => {
    setAddError(null);
    setAddForm((prev) => ({
      ...EMPTY_ADD_FORM,
      areaKey: activeWalk
        ? `${activeWalk.factoryId}|${activeWalk.areaId}`
        : (areaFilter !== 'all' ? areaFilter : prev.areaKey),
    }));
    setAddOpen(true);
  };

  const submitAdd = async (event: React.FormEvent) => {
    event.preventDefault();
    setAddError(null);
    const area = areaByKey.get(addForm.areaKey);
    if (!area) {
      setAddError('Choose an area first.');
      return;
    }
    if (!addForm.name.trim()) {
      setAddError('Give the item a name.');
      return;
    }
    const qtyRaw = addForm.quantity.trim();
    if (qtyRaw !== '' && (!Number.isInteger(Number(qtyRaw)) || Number(qtyRaw) < 0)) {
      setAddError('Counted now must be a whole number of zero or more.');
      return;
    }
    setAddBusy(true);
    try {
      const walk = activeWalk && activeWalk.factoryId === area.factoryId && activeWalk.areaId === area.areaId
        ? activeWalk
        : null;
      const res = await fetch('/api/stock/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          factoryId: area.factoryId,
          areaId: area.areaId,
          name: addForm.name,
          shelf: addForm.shelf,
          sku: addForm.sku,
          category: addForm.category,
          unit: addForm.unit,
          reorderLevel: addForm.reorderLevel === '' ? null : addForm.reorderLevel,
          targetLevel: addForm.targetLevel === '' ? null : addForm.targetLevel,
          initialQuantity: qtyRaw === '' ? undefined : qtyRaw,
          walkId: walk ? walk.id : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAddError(data.error || 'Could not add that item.');
        return;
      }
      setAddOpen(false);
      setAddForm(EMPTY_ADD_FORM);
      flash(`Added "${data.name}" to the inventory.`);
      void loadOverview(false);
      setTick((t) => t + 1);
    } catch {
      setAddError('Could not reach the server. Check your connection and try again.');
    } finally {
      setAddBusy(false);
    }
  };

  const startEdit = (item: StockItem) => {
    setEditError(null);
    setEditingId(item.id);
    setEditForm({
      areaKey: `${item.factoryId}|${item.areaId}`,
      name: item.name,
      sku: item.sku,
      shelf: item.shelf,
      category: item.category,
      unit: item.unit,
      notes: item.notes,
      reorderLevel: item.reorderLevel === null ? '' : String(item.reorderLevel),
      targetLevel: item.targetLevel === null ? '' : String(item.targetLevel),
    });
  };

  const saveEdit = async (event: React.FormEvent, item: StockItem) => {
    event.preventDefault();
    setEditError(null);
    const area = areaByKey.get(editForm.areaKey);
    if (!area) {
      setEditError('Choose an area first.');
      return;
    }
    if (!editForm.name.trim()) {
      setEditError('Give the item a name.');
      return;
    }
    setEditBusy(true);
    try {
      const res = await fetch(`/api/stock/items/${item.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          factoryId: area.factoryId,
          areaId: area.areaId,
          name: editForm.name,
          sku: editForm.sku,
          shelf: editForm.shelf,
          category: editForm.category,
          unit: editForm.unit,
          notes: editForm.notes,
          reorderLevel: editForm.reorderLevel === '' ? null : editForm.reorderLevel,
          targetLevel: editForm.targetLevel === '' ? null : editForm.targetLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || 'Could not save that item.');
        return;
      }
      setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, ...data } : x)));
      setEditingId(null);
      flash(`Updated "${data.name}".`);
      void loadOverview(false);
      setTick((t) => t + 1);
    } catch {
      setEditError('Could not reach the server. Check your connection and try again.');
    } finally {
      setEditBusy(false);
    }
  };

  const deleteItem = async (item: StockItem) => {
    if (!window.confirm(`Delete "${item.name}" and all of its count history?`)) return;
    setEditBusy(true);
    try {
      const res = await fetch(`/api/stock/items/${item.id}`, { method: 'DELETE' });
      if (res.ok) {
        setEditingId(null);
        flash(`Deleted "${item.name}".`);
        void loadOverview(false);
        setTick((t) => t + 1);
      } else {
        setEditError('Could not delete that item.');
      }
    } catch {
      setEditError('Could not reach the server. Check your connection and try again.');
    } finally {
      setEditBusy(false);
    }
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportResult(null);
    setImportPaste('');
    try {
      const text = await file.text();
      setImportFileText(text);
      setImportFileName(file.name);
    } catch {
      setImportError('Could not read that file. Try pasting the CSV instead.');
    }
  };

  const submitImport = async (event: React.FormEvent) => {
    event.preventDefault();
    setImportError(null);
    setImportResult(null);
    const csv = importFileText || importPaste;
    if (!csv.trim()) {
      setImportError('Choose a CSV file or paste some rows first.');
      return;
    }
    const factoryId = factories[0]?.id;
    if (!factoryId) {
      setImportError('There is no site to import into yet.');
      return;
    }
    setImporting(true);
    try {
      const res = await fetch('/api/stock/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv, factoryId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error || 'Could not import that CSV.');
        return;
      }
      setImportResult(data);
      setImportPaste('');
      setImportFileText('');
      setImportFileName('');
      flash(`Imported ${data.total} rows: ${data.added} added, ${data.updated} updated.`);
      void loadOverview(false);
      setTick((t) => t + 1);
    } catch {
      setImportError('Could not reach the server. Check your connection and try again.');
    } finally {
      setImporting(false);
    }
  };

  const changeStatus = (status: StatusFilter) => {
    setStatusFilter(status);
    setPage(1);
  };

  const openWalks = useMemo(() => walks.filter((w) => w.status !== 'done'), [walks]);
  const shownWalks = useMemo(
    () => [...openWalks, ...walks.filter((w) => w.status === 'done').slice(0, 3)],
    [openWalks, walks],
  );
  const categories = summary?.categories ?? [];
  const pageSize = activeWalk ? WALK_PAGE_SIZE : PAGE_SIZE;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const rangeStart = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, page * pageSize);

  const activeAreaKey = activeWalk
    ? `${activeWalk.factoryId}|${activeWalk.areaId}`
    : areaFilter !== 'all'
      ? areaFilter
      : '';
  const exportAreaId = activeAreaKey ? (activeAreaKey.split('|')[1] || '') : '';
  const exportStatus = ['low', 'out', 'uncounted', 'stale'].includes(statusFilter) ? statusFilter : 'all';
  const exportViewCsv = () => {
    void downloadStockCsv({ status: exportStatus, areaId: exportAreaId || undefined });
  };
  const exportOrderCsv = () => {
    void downloadStockCsv({ status: 'low', areaId: exportAreaId || undefined });
  };

  const summaryCards: { key: StatusFilter; label: string; value: number; hint: string; tone: string }[] = [
    { key: 'all', label: 'Items', value: summary?.items ?? 0, hint: 'in the catalogue', tone: 'text-slate-900' },
    { key: 'low', label: 'Low or out', value: summary?.low ?? 0, hint: `${summary?.out ?? 0} at zero`, tone: 'text-amber-700' },
    { key: 'counted', label: `Counted in ${staleHours}h`, value: summary?.countedRecent ?? 0, hint: 'seen recently', tone: 'text-green-700' },
    { key: 'stale', label: `Not counted in ${staleHours}h`, value: summary?.stale ?? 0, hint: 'count is out of date', tone: 'text-amber-700' },
    { key: 'uncounted', label: 'Never counted', value: summary?.neverCounted ?? 0, hint: 'no count yet', tone: 'text-slate-700' },
  ];

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-6">
      <header className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-2">
            <Boxes className="w-7 h-7 text-blue-600" />
            Stock on the shelves
          </h1>
          <p className="text-slate-500 max-w-3xl">
            Counted by whoever is walking past, not synced from the till. Every number shows the last time
            someone looked, so a regular walk-round keeps it as close to real time as a small shop gets.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="flex items-center gap-1.5 text-xs font-bold text-green-700 bg-green-50 border border-green-100 rounded-full px-3 py-1.5">
            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" aria-hidden="true"></span>
            Near real-time, refreshed {formatClock(lastSynced)}
          </span>
          {canManage && (
            <>
              <button
                type="button"
                onClick={exportOrderCsv}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-600 border border-slate-200 bg-white rounded-full px-3 py-1.5 hover:border-blue-600"
              >
                <Download className="w-3.5 h-3.5" /> Order list CSV
              </button>
              <button
                type="button"
                onClick={exportViewCsv}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-600 border border-slate-200 bg-white rounded-full px-3 py-1.5 hover:border-blue-600"
              >
                <Download className="w-3.5 h-3.5" /> Export view CSV
              </button>
              <button
                onClick={() => { setImportOpen((v) => !v); setImportError(null); }}
                className="flex items-center gap-1.5 text-xs font-bold text-slate-600 border border-slate-200 bg-white rounded-full px-3 py-1.5 hover:border-blue-600"
              >
                <Upload className="w-3.5 h-3.5" /> {importOpen ? 'Close import' : 'Import CSV'}
              </button>
            </>
          )}
        </div>
      </header>

      {actionMessage && (
        <div className="flex items-start gap-2 text-sm text-green-800 bg-green-50 border border-green-100 p-3 rounded-xl" role="status">
          <CheckCircle2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{actionMessage}</span>
        </div>
      )}

      {loadError && (
        <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 p-3 rounded-xl" role="alert">
          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {/* Summary strip: click a card to filter the list */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {summaryCards.map((card) => {
          const selected = statusFilter === card.key;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => changeStatus(card.key)}
              aria-pressed={selected}
              className={`text-left rounded-2xl border p-4 transition-colors ${
                selected ? 'border-blue-600 bg-blue-50' : 'border-slate-100 bg-white hover:border-blue-200'
              }`}
            >
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{card.label}</div>
              <div className={`text-2xl font-bold tabular-nums mt-1 ${card.tone}`}>{card.value.toLocaleString('en-GB')}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">{card.hint}</div>
            </button>
          );
        })}
      </div>

      {/* CSV import (managers) */}
      {canManage && importOpen && (
        <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Import a stock list</h2>
            <p className="text-sm text-slate-500 mt-1">
              Upload a supplier or ordering CSV, or paste rows from a spreadsheet. A <span className="font-mono">name</span> column
              is required. Optional columns: <span className="font-mono">sku</span>, <span className="font-mono">area</span> (or section),
              <span className="font-mono"> shelf</span> (or location), <span className="font-mono">category</span>,
              <span className="font-mono"> unit</span>, <span className="font-mono">reorder_level</span>,
              <span className="font-mono"> target_level</span>, <span className="font-mono">quantity</span> and
              <span className="font-mono"> notes</span>. Existing items are matched by SKU, or by name in the same area.
            </p>
          </div>
          <form onSubmit={submitImport} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">CSV file</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  aria-label="CSV file"
                  onChange={handleImportFile}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-sm file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                />
                {importFileName && (
                  <p className="text-xs text-slate-500">
                    {importFileName} loaded ({(importFileText.length / 1024).toFixed(1)} KB).
                  </p>
                )}
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Or paste CSV rows</span>
                <textarea
                  value={importPaste}
                  onChange={(e) => { setImportPaste(e.target.value); setImportFileText(''); setImportFileName(''); }}
                  rows={3}
                  placeholder={'name,sku,area,shelf,quantity\nBaked beans 400g,BE-400,Dry Goods,"Aisle 2, shelf B",12'}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono focus:border-blue-600 outline-none"
                />
              </label>
            </div>
            {importError && (
              <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 p-3 rounded-xl" role="alert">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{importError}</span>
              </div>
            )}
            {importResult && (
              <div className="text-sm text-slate-700 bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-1">
                <p className="font-bold">
                  {importResult.added} added, {importResult.updated} updated, {importResult.skipped} skipped.
                </p>
                {importResult.errors.length > 0 && (
                  <ul className="text-xs text-red-700 list-disc pl-5">
                    {importResult.errors.map((err) => (
                      <li key={err.row}>Row {err.row}: {err.error}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={importing}
                className="py-2.5 px-4 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                <Upload className="w-4 h-4" />
                {importing ? 'Importing...' : 'Import catalogue'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Add item */}
      {addOpen && (
        <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Add a stock item</h2>
              <p className="text-sm text-slate-500 mt-1">
                Use this for something on the shelf that is not on the list yet. Give the spot so the next person can find it.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="p-1.5 text-slate-400 hover:text-slate-700"
              aria-label="Close add item form"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <form onSubmit={submitAdd} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end" noValidate>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Name *</span>
              <input
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                placeholder="e.g. Baked beans 400g"
                maxLength={160}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Area *</span>
              <select
                value={addForm.areaKey}
                disabled={!!activeWalk}
                onChange={(e) => setAddForm({ ...addForm, areaKey: e.target.value })}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none disabled:opacity-70"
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
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Shelf or spot</span>
              <input
                value={addForm.shelf}
                onChange={(e) => setAddForm({ ...addForm, shelf: e.target.value })}
                placeholder="e.g. Aisle 2, shelf B"
                maxLength={120}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">SKU or barcode</span>
              <input
                value={addForm.sku}
                onChange={(e) => setAddForm({ ...addForm, sku: e.target.value })}
                placeholder="optional"
                maxLength={80}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Category</span>
              <input
                value={addForm.category}
                onChange={(e) => setAddForm({ ...addForm, category: e.target.value })}
                placeholder="e.g. Dry goods"
                maxLength={80}
                list="stock-categories"
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Unit</span>
              <input
                value={addForm.unit}
                onChange={(e) => setAddForm({ ...addForm, unit: e.target.value })}
                placeholder="e.g. tin, box, each"
                maxLength={40}
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Counted now</span>
              <input
                type="number"
                min={0}
                step={1}
                value={addForm.quantity}
                onChange={(e) => setAddForm({ ...addForm, quantity: e.target.value })}
                placeholder="optional"
                className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm tabular-nums focus:border-blue-600 outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reorder at</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={addForm.reorderLevel}
                  onChange={(e) => setAddForm({ ...addForm, reorderLevel: e.target.value })}
                  placeholder="optional"
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm tabular-nums focus:border-blue-600 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Target</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={addForm.targetLevel}
                  onChange={(e) => setAddForm({ ...addForm, targetLevel: e.target.value })}
                  placeholder="optional"
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm tabular-nums focus:border-blue-600 outline-none"
                />
              </label>
            </div>
            {addError && (
              <div className="sm:col-span-2 lg:col-span-4 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 p-3 rounded-xl" role="alert">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{addError}</span>
              </div>
            )}
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="py-2.5 px-4 rounded-xl font-bold text-sm text-slate-600 border border-slate-200 hover:border-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addBusy}
                className="py-2.5 px-4 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                {addBusy ? 'Saving...' : 'Save item'}
              </button>
            </div>
          </form>
        </section>
      )}
      <datalist id="stock-categories">
        {categories.map((cat) => <option key={cat} value={cat} />)}
      </datalist>

      {/* Walk-round requests */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-5 border-b border-slate-100 space-y-1">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Footprints className="w-5 h-5 text-blue-600" />
            Walk-rounds
          </h2>
          <p className="text-sm text-slate-500">
            A manager asks for one area to be counted when it is quiet. Staff start the walk and work down
            the list in shelf order; counts and progress appear on the dashboard within seconds.
          </p>
        </div>

        {canManage && (
          <form onSubmit={submitRequest} className="p-5 border-b border-slate-100 bg-slate-50/60 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-[1fr_1.5fr_auto] gap-2 items-end">
              <label className="block space-y-1">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ask for a walk-round in</span>
                <select
                  value={requestAreaKey}
                  onChange={(e) => { setRequestAreaKey(e.target.value); setRequestError(null); }}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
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
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Note for staff (optional)</span>
                <input
                  value={requestNote}
                  onChange={(e) => setRequestNote(e.target.value)}
                  placeholder="e.g. When it is quiet, count the chiller and the dry aisle"
                  maxLength={240}
                  className="w-full p-2.5 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                />
              </label>
              <button
                type="submit"
                disabled={requesting}
                className="py-2.5 px-4 rounded-xl font-bold text-sm text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {requesting ? 'Requesting...' : 'Request walk-round'}
              </button>
            </div>
            {requestError && (
              <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 p-3 rounded-xl" role="alert">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{requestError}</span>
              </div>
            )}
          </form>
        )}

        {shownWalks.length === 0 ? (
          <div className="p-6 text-center text-sm text-slate-500">
            No walk-rounds yet. {canManage ? 'Request one above when it is quiet.' : 'Check back when a manager asks for one.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {shownWalks.map((walk) => {
              const busy = walkBusyId === walk.id;
              const pct = walk.totalItems > 0
                ? Math.min(100, Math.round((walk.countedItems / walk.totalItems) * 100))
                : 0;
              return (
                <div
                  key={walk.id}
                  className={`p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${activeWalk?.id === walk.id ? 'bg-blue-50/60' : ''}`}
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm">
                        {areaFor(walk.factoryId, walk.areaId).label}
                      </span>
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                        walk.status === 'in_progress'
                          ? 'bg-blue-50 text-blue-800 border-blue-100'
                          : walk.status === 'requested'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-green-50 text-green-700 border-green-100'
                      }`}>
                        {walk.status === 'in_progress' ? 'In progress' : walk.status === 'requested' ? 'Requested' : 'Done'}
                      </span>
                      <span className="text-xs text-slate-500">
                        {walk.countedItems} counted{walk.totalItems > 0 ? ` of ${walk.totalItems.toLocaleString('en-GB')} in the area` : ''}
                      </span>
                    </div>
                    {walk.totalItems > 0 && walk.totalItems <= 150 && (
                      <div className="h-1.5 w-full max-w-xs rounded-full bg-slate-100 overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }}></div>
                      </div>
                    )}
                    {walk.note && <p className="text-sm text-slate-600">“{walk.note}”</p>}
                    <p className="text-xs text-slate-400">
                      {walk.status === 'requested' && `Requested ${formatSeen(walk.createdAt)}`}
                      {walk.status === 'in_progress' && walk.startedAt && `Started ${formatSeen(walk.startedAt)}`}
                      {walk.status === 'done' && walk.completedAt && `Finished ${formatSeen(walk.completedAt)}`}
                      {walk.lastCountAt ? `, last count ${formatHM(walk.lastCountAt)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    {walk.status === 'requested' && (
                      <button
                        onClick={() => startWalk(walk)}
                        disabled={busy}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                      >
                        Start walk
                      </button>
                    )}
                    {walk.status === 'in_progress' && activeWalk?.id !== walk.id && (
                      <button
                        onClick={() => startWalk(walk)}
                        disabled={busy}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                      >
                        Continue walk
                      </button>
                    )}
                    {walk.status === 'in_progress' && activeWalk?.id !== walk.id && (
                      <button
                        onClick={() => completeWalk(walk)}
                        disabled={busy}
                        className="px-3 py-1.5 rounded-lg text-xs font-bold text-green-800 bg-green-50 border border-green-100 hover:bg-green-100 disabled:opacity-50"
                      >
                        Mark done
                      </button>
                    )}
                    {canManage && (
                      <button
                        onClick={() => deleteWalk(walk)}
                        disabled={busy}
                        className="p-1.5 text-slate-400 hover:text-red-500 disabled:opacity-50"
                        aria-label="Delete walk-round"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active walk banner */}
      {activeWalk && (
        <section className="rounded-2xl border-2 border-blue-200 bg-blue-50 p-5 space-y-3">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
                <Footprints className="w-3.5 h-3.5" /> Walk-round in progress
              </div>
              <div className="text-lg font-bold text-slate-900">
                {areaFor(activeWalk.factoryId, activeWalk.areaId).label}
              </div>
              {activeWalk.note && <p className="text-sm text-slate-600">“{activeWalk.note}”</p>}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => completeWalk(activeWalk)}
                disabled={walkBusyId === activeWalk.id}
                className="px-3.5 py-2 rounded-xl text-sm font-bold text-white bg-green-600 hover:bg-green-700 disabled:opacity-50"
              >
                Finish walk-round
              </button>
              <button
                onClick={pauseWalk}
                className="px-3.5 py-2 rounded-xl text-sm font-bold text-slate-700 bg-white border border-slate-200 hover:border-slate-300"
              >
                Pause
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-3 flex-wrap text-xs font-bold text-blue-900">
              <span>
                {activeWalk.countedItems} {activeWalk.countedItems === 1 ? 'item' : 'items'} counted in this walk
              </span>
              <span className="font-medium text-blue-800">
                {activeWalk.totalItems.toLocaleString('en-GB')} items in this area
              </span>
            </div>
            {activeWalk.totalItems > 0 && activeWalk.totalItems <= 150 && (
              <div className="h-2 w-full rounded-full bg-blue-100 overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all"
                  style={{ width: `${Math.min(100, Math.round((activeWalk.countedItems / activeWalk.totalItems) * 100))}%` }}
                ></div>
              </div>
            )}
            <p className="text-xs text-blue-800">
              Rows are in shelf order. Put in the quantity and press Enter to save and jump to the next item.
              Use search or hide items already counted to work through the area. Pause and come back later; counts are saved as you go.
            </p>
          </div>
        </section>
      )}

      {/* Stock list */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="p-5 border-b border-slate-100 space-y-4">
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {activeWalk ? `Count in ${areaFor(activeWalk.factoryId, activeWalk.areaId).areaName}` : 'What is on the shelves'}
              </h2>
              <p className="text-sm text-slate-500">
                {loading
                  ? 'Loading stock...'
                  : `${total.toLocaleString('en-GB')} ${total === 1 ? 'item' : 'items'}`}
                {summary?.lastCountAt
                  ? ` · last count ${formatSeen(summary.lastCountAt)} (${timeAgo(summary.lastCountAt, now)})`
                  : ' · no counts recorded yet'}
              </p>
            </div>
            <button
              type="button"
              onClick={openAdd}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 border border-blue-100 hover:bg-blue-100"
            >
              <Plus className="w-4 h-4" /> Add item
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={activeWalk ? 'Find in this area: name, SKU, shelf...' : 'Find by name, SKU or shelf...'}
                aria-label="Search stock"
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
              />
            </div>
            {activeWalk ? (
              <label className="flex items-center gap-2 text-sm text-slate-600 px-1">
                <input
                  type="checkbox"
                  checked={walkOnlyUncounted}
                  onChange={(e) => { setWalkOnlyUncounted(e.target.checked); setPage(1); }}
                  className="rounded border-slate-300"
                />
                Only items not counted in this walk
              </label>
            ) : (
              <>
                <select
                  value={areaFilter}
                  onChange={(e) => { setAreaFilter(e.target.value); setPage(1); }}
                  aria-label="Filter by area"
                  className="p-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                >
                  <option value="all">All areas</option>
                  {areaOptions.map((area) => (
                    <option key={area.key} value={area.key}>{area.label}</option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => { changeStatus(e.target.value as StatusFilter); }}
                  aria-label="Filter by status"
                  className="p-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                >
                  <option value="all">Any status</option>
                  <option value="low">Low or out</option>
                  <option value="out">Out of stock</option>
                  <option value="stale">Not counted in {staleHours}h</option>
                  <option value="uncounted">Never counted</option>
                  <option value="counted">Counted in {staleHours}h</option>
                </select>
                <select
                  value={sort}
                  onChange={(e) => { setSort(e.target.value as SortKey); setPage(1); }}
                  aria-label="Sort stock"
                  className="p-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                >
                  <option value="shelf">Shelf order</option>
                  <option value="name">Name A to Z</option>
                  <option value="qty">Lowest quantity first</option>
                  <option value="recent">Recently counted first</option>
                  <option value="stale">Oldest count first</option>
                </select>
              </>
            )}
            {categories.length > 1 && (
              <select
                value={categoryFilter}
                onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
                aria-label="Filter by category"
                className="p-2 rounded-xl border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
              >
                <option value="all">All categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading stock...</div>
        ) : loadError && items.length === 0 ? (
          <div className="p-6">
            <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 p-3 rounded-xl" role="alert">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{loadError}</span>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Boxes className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm text-slate-500">
              {summary && summary.items === 0
                ? 'No items in the catalogue yet. Add one, or import a supplier CSV to load the whole shop.'
                : 'No items match these filters.'}
            </p>
            {summary && summary.items === 0 && (
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 border border-blue-100 hover:bg-blue-100"
              >
                <Plus className="w-4 h-4" /> Add the first item
              </button>
            )}
          </div>
        ) : (
          <div className={`divide-y divide-slate-100 transition-opacity ${listLoading ? 'opacity-60' : ''}`} aria-busy={listLoading}>
            {items.map((item) => {
              const area = areaFor(item.factoryId, item.areaId);
              const qty = item.lastQuantity;
              const out = qty === 0;
              const low = qty !== null && (qty === 0 || (item.reorderLevel !== null && qty <= item.reorderLevel));
              const uncounted = item.lastCountedAt === null;
              const stale = item.lastCountedAt !== null && now - item.lastCountedAt > staleHours * 3600 * 1000;
              const countedInWalk = !!activeWalk && item.walkQuantity != null;
              const rowError = rowErrors[item.id];
              const isSaving = savingId === item.id;
              return (
                <div
                  key={item.id}
                  data-testid={`stock-row-${item.id}`}
                  className={`px-5 py-3.5 ${countedInWalk ? 'bg-green-50/50' : ''}`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-slate-900">{item.name}</span>
                        {item.sku && <span className="text-[11px] font-mono text-slate-400">{item.sku}</span>}
                        {uncounted ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">Never counted</span>
                        ) : out ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-100">Out</span>
                        ) : low ? (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200">Low</span>
                        ) : null}
                        {stale && !low && (
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Count is old</span>
                        )}
                        {activeWalk && (
                          countedInWalk ? (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Counted this walk
                            </span>
                          ) : (
                            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white text-slate-500 border border-slate-200">To count</span>
                          )
                        )}
                      </div>
                      <div className="text-xs text-slate-500 flex items-center gap-x-2 gap-y-0.5 flex-wrap mt-1">
                        <span className="flex items-center gap-1 font-medium text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {item.shelf || 'No shelf noted'}
                        </span>
                        <span>· {area.areaName}</span>
                        {item.unit && <span>· {item.unit}</span>}
                        {item.category && item.category !== area.areaName && <span>· {item.category}</span>}
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {uncounted
                            ? 'Never counted'
                            : `Counted ${formatSeen(item.lastCountedAt as number)} (${timeAgo(item.lastCountedAt, now)})`}
                        </span>
                        {item.reorderLevel !== null && <span>· reorder at {item.reorderLevel}</span>}
                        {item.targetLevel !== null && <span>· target {item.targetLevel}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 flex-wrap lg:flex-nowrap">
                      <div className="text-right min-w-[64px]">
                        <div className={`text-2xl font-bold tabular-nums leading-none ${out ? 'text-red-600' : low ? 'text-amber-600' : qty === null ? 'text-slate-300' : 'text-slate-900'}`}>
                          {qty === null ? '–' : qty}
                        </div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-400 mt-1">
                          {qty === null ? 'never counted' : 'last count'}
                        </div>
                      </div>
                      <form
                        onSubmit={(e) => { e.preventDefault(); void submitCount(item); }}
                        className="flex items-center gap-1.5"
                      >
                        <input
                          ref={(el) => { countInputRefs.current[item.id] = el; }}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          step={1}
                          value={drafts[item.id] ?? ''}
                          onChange={(e) => {
                            const value = e.target.value;
                            setDrafts((prev) => ({ ...prev, [item.id]: value }));
                            clearRowError(item.id);
                          }}
                          placeholder="Qty"
                          aria-label={`New count for ${item.name}`}
                          className="w-20 text-sm tabular-nums px-2 py-1.5 rounded-lg border border-slate-200 bg-white focus:border-blue-600 outline-none"
                        />
                        <button
                          type="submit"
                          disabled={isSaving}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 ${
                            savedId === item.id
                              ? 'bg-green-50 text-green-700 border border-green-200'
                              : 'bg-blue-600 text-white hover:bg-blue-700'
                          }`}
                        >
                          {isSaving ? '...' : savedId === item.id ? 'Saved' : 'Save'}
                        </button>
                      </form>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => (editingId === item.id ? setEditingId(null) : startEdit(item))}
                          className="p-1.5 text-slate-400 hover:text-blue-600"
                          aria-label={`Edit ${item.name}`}
                          title="Edit item"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {rowError && (
                    <div className="mt-2 flex items-center gap-1.5 text-xs text-red-700" role="alert">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                      <span>{rowError}</span>
                    </div>
                  )}

                  {canManage && editingId === item.id && (
                    <form
                      onSubmit={(e) => void saveEdit(e, item)}
                      className="mt-3 p-4 rounded-xl border border-slate-200 bg-slate-50 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                      noValidate
                    >
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Name *</span>
                        <input
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                          maxLength={160}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Area</span>
                        <select
                          value={editForm.areaKey}
                          onChange={(e) => setEditForm({ ...editForm, areaKey: e.target.value })}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                        >
                          {areaOptions.map((area) => (
                            <option key={area.key} value={area.key}>{area.label}</option>
                          ))}
                        </select>
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Shelf or spot</span>
                        <input
                          value={editForm.shelf}
                          onChange={(e) => setEditForm({ ...editForm, shelf: e.target.value })}
                          maxLength={120}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">SKU</span>
                        <input
                          value={editForm.sku}
                          onChange={(e) => setEditForm({ ...editForm, sku: e.target.value })}
                          maxLength={80}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Category</span>
                        <input
                          value={editForm.category}
                          onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
                          maxLength={80}
                          list="stock-categories"
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Unit</span>
                        <input
                          value={editForm.unit}
                          onChange={(e) => setEditForm({ ...editForm, unit: e.target.value })}
                          maxLength={40}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reorder level</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={editForm.reorderLevel}
                          onChange={(e) => setEditForm({ ...editForm, reorderLevel: e.target.value })}
                          placeholder="none"
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm tabular-nums focus:border-blue-600 outline-none"
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Target level</span>
                        <input
                          type="number"
                          min={0}
                          step={1}
                          value={editForm.targetLevel}
                          onChange={(e) => setEditForm({ ...editForm, targetLevel: e.target.value })}
                          placeholder="none"
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm tabular-nums focus:border-blue-600 outline-none"
                        />
                      </label>
                      <label className="block space-y-1 sm:col-span-2 lg:col-span-4">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Notes</span>
                        <input
                          value={editForm.notes}
                          onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                          maxLength={500}
                          className="w-full p-2 rounded-lg border border-slate-200 bg-white text-sm focus:border-blue-600 outline-none"
                        />
                      </label>
                      {editError && (
                        <div className="sm:col-span-2 lg:col-span-4 flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-100 p-2.5 rounded-lg" role="alert">
                          <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                          <span>{editError}</span>
                        </div>
                      )}
                      <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-between gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => void deleteItem(item)}
                          disabled={editBusy}
                          className="flex items-center gap-1.5 text-xs font-bold text-red-600 hover:text-red-700 disabled:opacity-50"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete item and history
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 border border-slate-200 bg-white hover:border-slate-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={editBusy}
                            className="px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
                          >
                            {editBusy ? 'Saving...' : 'Save changes'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {items.length > 0 && (
          <div className="p-4 border-t border-slate-100 flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs text-slate-500">
              Showing {rangeStart.toLocaleString('en-GB')} to {rangeEnd.toLocaleString('en-GB')} of {total.toLocaleString('en-GB')}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 border border-slate-200 bg-white hover:border-slate-300 disabled:opacity-40"
              >
                Previous
              </button>
              <span className="text-xs text-slate-500 tabular-nums">Page {page} of {pageCount}</span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                disabled={page >= pageCount}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 border border-slate-200 bg-white hover:border-slate-300 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}

        <div className="px-5 py-4 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-500 leading-relaxed">
          <ShieldCheck className="w-4 h-4 mt-0.5 flex-shrink-0 text-green-600" />
          <span>
            Counts are anonymous like fault reports. No name, device or session is stored with a count.
            Each quantity is the last time someone physically looked at the shelf, so the list is only as fresh as the last walk-round.
            The CSV export and JSON API are there to feed an order list or ordering system.
          </span>
        </div>
      </section>
    </div>
  );
}
