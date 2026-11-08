/**
 * accountStore — account-backed, cloud-first data layer.
 *
 * The signed-in user's cloud account is the single source of truth. This
 * device keeps a local cache (the existing IndexedDB stores) so screens stay
 * fast, but every change is written to the account with a version check, and
 * account data always wins when it differs. Devices never exchange data with
 * each other.
 */
import { supabase } from '@/integrations/supabase/client';

export type AccountKind = 'note' | 'task' | 'habit' | 'setting';
export type SaveStatus = 'idle' | 'saving' | 'saved' | 'offline' | 'error';

interface PendingWrite {
  kind: AccountKind;
  client_id: string;
  payload?: Record<string, unknown>;
  deleted?: boolean;
  merge?: boolean;
  import?: boolean;
}

interface AccountRow {
  kind: AccountKind;
  client_id: string;
  payload: any;
  version: number;
  is_deleted: boolean;
  updated_at: string;
}

const OWNER_KEY = 'flowist_account_owner';
const DEVICE_KEY = 'flowist_device_id';
const MAX_BATCH_BYTES = 3_000_000;
const MAX_BATCH_ITEMS = 100;

let uid: string | null = null;
let applying = 0;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;
let status: SaveStatus = 'idle';
let savedTimer: ReturnType<typeof setTimeout> | null = null;
const pending = new Map<string, PendingWrite>();
let versions = new Map<string, number>();
const listeners = new Set<(s: SaveStatus) => void>();

const k = (kind: AccountKind, id: string) => `${kind}:${id}`;

/* ------------------------------------------------------------------ status */

const setStatus = (next: SaveStatus) => {
  if (savedTimer) { clearTimeout(savedTimer); savedTimer = null; }
  status = next;
  listeners.forEach((l) => l(next));
  if (next === 'saved') {
    savedTimer = setTimeout(() => { if (status === 'saved') setStatus('idle'); }, 2000);
  }
};

export const getSaveStatus = () => status;
export const subscribeSaveStatus = (fn: (s: SaveStatus) => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};
export const isAccountActive = () => uid !== null;
export const getAccountUserId = () => uid;

// Native apps report connectivity through the Network plugin (navigator.onLine is unreliable in WebViews).
let nativeOnline: boolean | null = null;
export const isOnline = () =>
  nativeOnline !== null ? nativeOnline : (typeof navigator === 'undefined' || navigator.onLine !== false);
const onConnectivity = (online: boolean) => {
  if (!uid) return;
  if (online) {
    setStatus(pending.size ? 'saving' : 'idle');
    void flush(); void refreshFromAccount();
    void import('@/utils/accountFiles').then((m) => m.flushFileUploads());
  } else setStatus('offline');
};

/* ---------------------------------------------------------- persistence */

const versionsKey = (u: string) => `flowist_acct_versions_${u}`;
const queueKey = (u: string) => `flowist_acct_queue_${u}`;
const cursorKey = (u: string) => `flowist_acct_cursor_${u}`;

const persistVersions = () => {
  if (!uid) return;
  try { localStorage.setItem(versionsKey(uid), JSON.stringify(Array.from(versions.entries()))); } catch {}
};
const persistQueue = () => {
  if (!uid) return;
  try { localStorage.setItem(queueKey(uid), JSON.stringify(Array.from(pending.values()))); } catch {
    // Too large for localStorage — the in-memory queue still holds it.
  }
};
const loadPersisted = (u: string) => {
  try { versions = new Map(JSON.parse(localStorage.getItem(versionsKey(u)) || '[]')); } catch { versions = new Map(); }
  pending.clear();
  try {
    const q = JSON.parse(localStorage.getItem(queueKey(u)) || '[]') as PendingWrite[];
    q.forEach((w) => pending.set(k(w.kind, w.client_id), w));
  } catch {}
};

export const getDeviceId = (): string => {
  try {
    let id = localStorage.getItem(DEVICE_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    return 'unknown-device';
  }
};

/* --------------------------------------------------------- setting rules */

const DEVICE_ONLY_SETTING = /token|session|device|cache|perf|migrat|googleUser|admin_bypass|signout|trial|onboarding|new_user|lock|safe_?top|zoom|install|fcm|push|alarm|_ts$|lastDashboard|tour|flowist_acct/i;

export const isAccountSetting = (key: string) => !!key && !DEVICE_ONLY_SETTING.test(key);

/* ---------------------------------------------------------------- writes */

const toJson = (value: unknown): Record<string, unknown> =>
  JSON.parse(JSON.stringify(value ?? {}));

const enqueue = (w: PendingWrite) => {
  if (!uid || applying > 0) return;
  const key = k(w.kind, w.client_id);
  const existing = pending.get(key);
  if (w.merge && existing && !existing.deleted) {
    existing.payload = { ...(existing.payload || {}), ...(w.payload || {}) };
  } else {
    pending.set(key, w);
  }
  persistQueue();
  setStatus(isOnline() ? 'saving' : 'offline');
  scheduleFlush(700);
};

export const accountPut = (kind: AccountKind, id: string, value: unknown, opts?: { merge?: boolean }) => {
  if (!uid || applying > 0 || !id) return;
  try {
    enqueue({ kind, client_id: String(id), payload: toJson(value), merge: !!opts?.merge });
  } catch (e) {
    console.warn('[account] could not prepare record', kind, id, e);
  }
};

export const accountDelete = (kind: AccountKind, id: string) => {
  if (!uid || applying > 0 || !id) return;
  enqueue({ kind, client_id: String(id), deleted: true });
};

export const accountPutSetting = (key: string, value: unknown) => {
  if (!isAccountSetting(key)) return;
  accountPut('setting', key, { value });
};
export const accountDeleteSetting = (key: string) => {
  if (!isAccountSetting(key)) return;
  accountDelete('setting', key);
};

/** Diff a full-list save against the previous cache and write only changes. */
export const accountDiffList = <T extends { id: string }>(
  kind: 'note' | 'task',
  prev: T[] | null | undefined,
  next: T[],
  signature: (item: T) => string,
) => {
  if (!uid || applying > 0) return;
  const run = () => {
    const prevMap = new Map((prev || []).map((p) => [p.id, p]));
    const nextIds = new Set<string>();
    for (const item of next) {
      nextIds.add(item.id);
      const before = prevMap.get(item.id);
      if (!before || (before !== item && signature(before) !== signature(item))) {
        accountPut(kind, item.id, item);
      }
    }
    if (kind === 'task' && prev && prev.length > 0 && next.length > 0) {
      for (const p of prev) if (!nextIds.has(p.id)) accountDelete(kind, p.id);
    }
  };
  const w = typeof window !== 'undefined' ? (window as any) : null;
  if (w?.requestIdleCallback) w.requestIdleCallback(run, { timeout: 1500 });
  else setTimeout(run, 0);
};

const scheduleFlush = (ms: number) => {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => { void flush(); }, ms);
};

const takeBatch = (): PendingWrite[] => {
  const batch: PendingWrite[] = [];
  let bytes = 0;
  for (const w of pending.values()) {
    const size = w.payload ? JSON.stringify(w.payload).length : 64;
    if (batch.length > 0 && (bytes + size > MAX_BATCH_BYTES || batch.length >= MAX_BATCH_ITEMS)) break;
    batch.push(w);
    bytes += size;
  }
  return batch;
};

const sendBatch = async (batch: PendingWrite[]) => {
  const items = batch.map((w) => ({
    kind: w.kind,
    client_id: w.client_id,
    payload: w.payload ?? {},
    deleted: !!w.deleted,
    merge: !!w.merge,
    import: !!w.import,
    base_version: w.merge || w.import ? null : versions.get(k(w.kind, w.client_id)) ?? null,
    activity_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  }));
  const { data, error } = await supabase.rpc('account_write' as any, { p_items: items } as any);
  if (error) throw error;
  void import('@/utils/activityStreak').then(m => m.refreshActivityStreak()).catch(() => {});
  return (data as any[]) || [];
};

export const flush = async (): Promise<void> => {
  if (!uid || flushing) return;
  if (pending.size === 0) { if (status === 'saving') setStatus('saved'); return; }
  if (!isOnline()) { setStatus('offline'); return; }
  flushing = true;
  setStatus('saving');
  const conflicts: AccountRow[] = [];
  const acknowledgedHistory = new Map<string, Set<string>>();
  try {
    while (uid && pending.size > 0) {
      const batch = takeBatch();
      const results = await sendBatch(batch);
      batch.forEach((sent, i) => {
        const r = results[i] || {};
        const key = k(sent.kind, sent.client_id);
        if (typeof r.version === 'number') versions.set(key, r.version);
        if (sent.kind === 'task' && ['created', 'updated', 'ok'].includes(r.status) && Array.isArray(sent.payload?.historyPending)) {
          const ids = acknowledgedHistory.get(sent.client_id) ?? new Set<string>();
          sent.payload.historyPending.forEach((event: { id: string }) => ids.add(event.id));
          acknowledgedHistory.set(sent.client_id, ids);
        }
        if (pending.get(key) === sent) pending.delete(key);
        if (r.status === 'conflict') {
          conflicts.push({ kind: sent.kind, client_id: sent.client_id, payload: r.payload,
            version: r.version, is_deleted: !!r.is_deleted, updated_at: r.updated_at });
        } else if (r.status === 'invalid') {
          console.warn('[account] record rejected by server', sent.kind, sent.client_id);
        }
      });
      persistVersions();
      persistQueue();
    }
    if (acknowledgedHistory.size) {
      const storage = await import("@/utils/taskStorage");
      for (const task of await storage.loadTasksFromDB()) {
        const ids = acknowledgedHistory.get(task.id);
        if (ids && task.historyPending?.length) await storage.putTaskInDB({ ...task, historyPending: task.historyPending.filter(event => !ids.has(event.id)) }, true);
      }
    }
    if (conflicts.length) await applyRows(conflicts);
    setStatus(pending.size ? 'saving' : 'saved');
  } catch (e) {
    console.warn('[account] save failed', e);
    setStatus(isOnline() ? 'error' : 'offline');
  } finally {
    flushing = false;
    if (uid && pending.size > 0 && status === 'saving') scheduleFlush(500);
  }
};

export const retrySaving = () => { void flush(); };

/* --------------------------------------------------------- apply to cache */

const reviveSetting = async (key: string, payload: any, deleted: boolean) => {
  const settings = await import('@/utils/settingsStorage');
  if (key === '__tags') {
    const { saveAllTags } = await import('@/utils/tagStorage');
    const tags = (payload?.value || []).map((t: any) => ({ ...t, createdAt: new Date(t.createdAt || Date.now()) }));
    await saveAllTags(deleted ? [] : tags);
    window.dispatchEvent(new Event('tagsUpdated'));
    return;
  }
  if (key === '__habitSections') {
    const { _applyCloudHabitSections } = await import('@/utils/habitSectionsStorage');
    if (!deleted && Array.isArray(payload?.value)) _applyCloudHabitSections(payload.value);
    return;
  }
  if (deleted) await settings.removeSetting(key);
  else await settings.setSetting(key, payload?.value, { skipCloudSync: true });
};

const applyRows = async (rows: AccountRow[], opts?: { replaceAll?: boolean }) => {
  applying++;
  try {
    const notes = rows.filter((r) => r.kind === 'note');
    const tasks = rows.filter((r) => r.kind === 'task');
    const habits = rows.filter((r) => r.kind === 'habit');
    const settings = rows.filter((r) => r.kind === 'setting');

    const noteStorage = await import('@/utils/noteStorage');
    const taskStorage = await import('@/utils/taskStorage');
    const habitStorage = await import('@/utils/habitStorage');

    // Notes
    const liveNotes = notes.filter((r) => !r.is_deleted).map((r) => ({ ...r.payload, id: r.client_id }));
    if (liveNotes.length) await noteStorage.bulkPutNotesInDB(liveNotes as any, true, false);
    let deadNotes = notes.filter((r) => r.is_deleted).map((r) => r.client_id);
    if (opts?.replaceAll) {
      const keep = new Set(liveNotes.map((n: any) => n.id));
      const local = await noteStorage.loadNotesMetadataFromDB();
      deadNotes = Array.from(new Set([...deadNotes, ...local.filter((n) => !keep.has(n.id)).map((n) => n.id)]));
    }
    if (deadNotes.length) await noteStorage.bulkDeleteNotesFromDB(deadNotes, true);

    // Tasks
    const liveTasks = tasks.filter((r) => !r.is_deleted).map((r) => ({ ...r.payload, id: r.client_id, historyPending: [] }));
    if (opts?.replaceAll) {
      await taskStorage.clearAllTasksFromDB();
      if (liveTasks.length) await taskStorage.bulkPutTasksInDB(liveTasks as any, true);
    } else {
      if (liveTasks.length) await taskStorage.bulkPutTasksInDB(liveTasks as any, true);
      const deadTasks = tasks.filter((r) => r.is_deleted).map((r) => r.client_id);
      if (deadTasks.length) await taskStorage.bulkDeleteTasksFromDB(deadTasks, true);
    }

    // Habits
    const liveHabits = habits.filter((r) => !r.is_deleted).map((r) => ({ ...r.payload, id: r.client_id }));
    if (liveHabits.length) await habitStorage.saveHabitsBatch(liveHabits as any);
    let deadHabits = habits.filter((r) => r.is_deleted).map((r) => r.client_id);
    if (opts?.replaceAll) {
      const keep = new Set(liveHabits.map((h: any) => h.id));
      const local = await habitStorage.loadHabits();
      deadHabits = Array.from(new Set([...deadHabits, ...local.filter((h) => !keep.has(h.id)).map((h) => h.id)]));
    }
    for (const id of deadHabits) await habitStorage.deleteHabit(id);

    // Settings, folders, tags, sections
    for (const r of settings) await reviveSetting(r.client_id, r.payload, r.is_deleted);

    for (const r of rows) versions.set(k(r.kind, r.client_id), r.version);
    persistVersions();
  } finally {
    applying--;
  }
  if (rows.length) {
    ['notesRestored', 'notesUpdated', 'tasksUpdated', 'habitsUpdated', 'foldersUpdated', 'tagsUpdated', 'settingsUpdated']
      .forEach((e) => window.dispatchEvent(new Event(e)));
  }
};

/* --------------------------------------------------------------- reading */

const fetchRows = async (since: string | null): Promise<AccountRow[]> => {
  const all: AccountRow[] = [];
  const PAGE = 500;
  for (let from = 0; ; from += PAGE) {
    let q = supabase
      .from('account_records' as any)
      .select('kind, client_id, payload, version, is_deleted, updated_at')
      .order('updated_at', { ascending: true })
      .range(from, from + PAGE - 1);
    if (since) q = q.gte('updated_at', since);
    const { data, error } = await q;
    if (error) throw error;
    const rows = (data as unknown as AccountRow[]) || [];
    all.push(...rows);
    if (rows.length < PAGE) break;
  }
  return all;
};

let refreshing = false;
/** Load what changed in the account since this device last looked. */
export const refreshFromAccount = async () => {
  if (!uid || refreshing || !isOnline()) return;
  refreshing = true;
  try {
    const since = localStorage.getItem(cursorKey(uid));
    const rows = await fetchRows(since);
    const fresh = rows.filter((r) => {
      const key = k(r.kind, r.client_id);
      if (pending.has(key)) return false;
      return (versions.get(key) ?? 0) < r.version;
    });
    if (fresh.length) await applyRows(fresh);
    const last = rows[rows.length - 1]?.updated_at;
    if (last && uid) localStorage.setItem(cursorKey(uid), last);
  } catch (e) {
    console.warn('[account] could not load account data', e);
  } finally {
    refreshing = false;
  }
};

/** Replace this device's cache with the full account data. */
const loadEntireAccount = async (u: string) => {
  const rows = await fetchRows(null);
  versions = new Map();
  await applyRows(rows, { replaceAll: true });
  const last = rows[rows.length - 1]?.updated_at;
  if (last) localStorage.setItem(cursorKey(u), last);
  else localStorage.removeItem(cursorKey(u));
};

/* ------------------------------------------------------------- migration */

export interface LocalDataSummary { notes: number; tasks: number; habits: number }

export const summarizeLocalData = async (): Promise<LocalDataSummary> => {
  const [{ loadNotesMetadataFromDB }, { loadTasksFromDB }, { loadHabits }] = await Promise.all([
    import('@/utils/noteStorage'), import('@/utils/taskStorage'), import('@/utils/habitStorage'),
  ]);
  const [notes, tasks, habits] = await Promise.all([
    loadNotesMetadataFromDB().catch(() => []),
    loadTasksFromDB().catch(() => []),
    loadHabits().catch(() => []),
  ]);
  return { notes: notes.length, tasks: tasks.length, habits: habits.length };
};

let pendingDecisionUser: string | null = null;
export const getPendingMoveUser = () => pendingDecisionUser;

/**
 * Upload everything on this device into the signed-in account once.
 * The server skips records it already has and exact duplicates.
 */
export const moveDeviceDataToAccount = async (onProgress?: (done: number, total: number) => void) => {
  const u = pendingDecisionUser;
  if (!u) return;
  const [noteStorage, taskStorage, habitStorage, settings, tags, habitSections] = await Promise.all([
    import('@/utils/noteStorage'), import('@/utils/taskStorage'), import('@/utils/habitStorage'),
    import('@/utils/settingsStorage'), import('@/utils/tagStorage'), import('@/utils/habitSectionsStorage'),
  ]);
  const items: PendingWrite[] = [];
  (await noteStorage.loadNotesFromDB()).forEach((n) => items.push({ kind: 'note', client_id: n.id, payload: toJson(n), import: true }));
  (await taskStorage.loadTasksFromDB()).forEach((t) => items.push({ kind: 'task', client_id: t.id, payload: toJson(t), import: true }));
  (await habitStorage.loadHabits()).forEach((h) => items.push({ kind: 'habit', client_id: h.id, payload: toJson(h), import: true }));
  const all = await settings.getAllSettings();
  Object.entries(all).forEach(([key, value]) => {
    if (isAccountSetting(key)) items.push({ kind: 'setting', client_id: key, payload: toJson({ value }), import: true });
  });
  items.push({ kind: 'setting', client_id: '__tags', payload: toJson({ value: await tags.getAllTags() }), import: true });
  items.push({ kind: 'setting', client_id: '__habitSections', payload: toJson({ value: habitSections.loadHabitSections() }), import: true });

  setStatus('saving');
  let done = 0;
  const queue = [...items];
  while (queue.length) {
    const batch: PendingWrite[] = [];
    let bytes = 0;
    while (queue.length) {
      const size = JSON.stringify(queue[0].payload).length;
      if (batch.length && (bytes + size > MAX_BATCH_BYTES || batch.length >= MAX_BATCH_ITEMS)) break;
      batch.push(queue.shift()!); bytes += size;
    }
    await sendBatch(batch);
    done += batch.length;
    onProgress?.(done, items.length);
  }
  await supabase.rpc('account_mark_device_imported' as any, { p_device_id: getDeviceId() } as any);
  await finishBinding(u);
};

/** Use the account's data on this device without moving local items. */
export const useAccountDataOnly = async () => {
  const u = pendingDecisionUser;
  if (!u) return;
  await finishBinding(u);
};

const finishBinding = async (u: string) => {
  localStorage.setItem(OWNER_KEY, u);
  pendingDecisionUser = null;
  window.dispatchEvent(new Event('accountMoveDecided'));
  await activate(u, { full: true });
  setStatus('saved');
  void import('@/utils/accountFiles').then((m) => m.moveDeviceFilesToAccount());
};

const activate = async (u: string, opts: { full: boolean }) => {
  loadPersisted(u);
  if (opts.full) {
    pending.clear();
    persistQueue();
    await loadEntireAccount(u);
  }
  uid = u;
  void import('@/utils/activityStreak').then(m => m.retryFocusActivity()).catch(() => {});
  if (!opts.full) await refreshFromAccount();
  if (pending.size) void flush();
  void import('@/utils/accountFiles').then((m) => m.moveDeviceFilesToAccount());
};

/* ----------------------------------------------------------- lifecycle */

let currentAuthUser: string | null = null;

const onSignedIn = async (u: string) => {
  if (currentAuthUser === u) return;
  currentAuthUser = u;
  const owner = localStorage.getItem(OWNER_KEY);
  try {
    if (owner === u) {
      await activate(u, { full: false });
      return;
    }
    if (owner && owner !== u) {
      // This device held another account's data — show this account's data.
      localStorage.setItem(OWNER_KEY, u);
      await activate(u, { full: true });
      return;
    }
    const summary = await summarizeLocalData();
    const { data: imported } = await supabase
      .from('account_device_imports' as any)
      .select('device_id')
      .eq('device_id', getDeviceId())
      .maybeSingle();
    if (summary.notes + summary.tasks + summary.habits === 0 || imported) {
      localStorage.setItem(OWNER_KEY, u);
      await activate(u, { full: true });
      return;
    }
    pendingDecisionUser = u;
    window.dispatchEvent(new CustomEvent('accountMoveNeeded', { detail: summary }));
  } catch (e) {
    console.warn('[account] could not open account data', e);
    currentAuthUser = null;
    setStatus(isOnline() ? 'error' : 'offline');
  }
};

const onSignedOut = () => {
  currentAuthUser = null;
  pendingDecisionUser = null;
  uid = null;
  pending.clear();
  setStatus('idle');
};

let started = false;
export const startAccountStore = () => {
  if (started || typeof window === 'undefined') return;
  started = true;
  supabase.auth.getSession().then(({ data }) => {
    const id = data.session?.user?.id;
    if (id) void onSignedIn(id);
  });
  supabase.auth.onAuthStateChange((event, session) => {
    const id = session?.user?.id;
    if (id) setTimeout(() => { void onSignedIn(id); }, 0);
    else if (event === 'SIGNED_OUT') onSignedOut();
  });
  window.addEventListener('online', () => { if (nativeOnline === null) onConnectivity(true); });
  window.addEventListener('online', () => {
    void import('@/utils/activityStreak').then(m => m.retryFocusActivity()).catch(() => {});
  });
  window.addEventListener('offline', () => { if (nativeOnline === null) onConnectivity(false); });
  void (async () => {
    try {
      const { Capacitor } = await import('@capacitor/core');
      if (!Capacitor.isNativePlatform()) return;
      const { Network } = await import('@capacitor/network');
      nativeOnline = (await Network.getStatus()).connected;
      Network.addListener('networkStatusChange', (s) => {
        const was = nativeOnline;
        nativeOnline = s.connected;
        if (was !== s.connected) onConnectivity(s.connected);
      });
    } catch { /* plugin unavailable: fall back to browser events */ }
  })();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && uid) void refreshFromAccount();
  });
  setInterval(() => { if (uid && document.visibilityState === 'visible') void refreshFromAccount(); }, 60_000);
};

/** Note signature for diffing full-list saves without serializing bodies. */
export const noteSignature = (n: any) =>
  [n.updatedAt instanceof Date ? n.updatedAt.getTime() : n.updatedAt, n.title, typeof n.content === 'string' ? n.content.length : -1,
   n.isDeleted, n.isArchived, n.isPinned, n.isFavorite, n.folderId, n.color, n.customColor, n.isHidden].join('|');

export const taskSignature = (t: any) => {
  try { return JSON.stringify(t); } catch { return String(Math.random()); }
};
