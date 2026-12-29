import { supabase } from '@/integrations/supabase/client';

const SESSION_KEY = 'flowist_onboarding_session_v1';
const QUEUE_KEY = 'flowist_onboarding_events_v1';
const MAX_QUEUE = 300;
const DEVICE_KEY = 'flowist_onboarding_device_v1';
const UNTRACKED_KEY = 'flowist_onboarding_untracked_v1';

/** Lovable preview addresses, where only the owner and builders open the app. */
export function isPreviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  if (/(^|\.)lovableproject(-dev)?\.com$/.test(host)) return true;
  if (!/\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host)) return false;
  const first = host.split('.')[0];
  return /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(first) || /^live--/.test(first) || /^project--.+-dev$/.test(first);
}

/** True when this visit must never be counted: a preview address, an owner test device, or a link opened with ?notrack=1. */
export function onboardingUntracked(location: { hostname: string; search: string }, storage: Pick<Storage, 'getItem' | 'setItem'>): boolean {
  try {
    if (new URLSearchParams(location.search).get('notrack') === '1') storage.setItem(UNTRACKED_KEY, '1');
    if (storage.getItem(UNTRACKED_KEY) === '1') return true;
  } catch {}
  return isPreviewHost(location.hostname);
}

const untracked = () => typeof window === 'undefined' || onboardingUntracked(window.location, localStorage);

let devicePromise: Promise<string | null> | undefined;
/** The phone's own id in the installed app (it survives a reinstall); a per-browser id on the web. */
export function onboardingDeviceId(): Promise<string | null> {
  devicePromise ||= (async () => {
    try {
      const { Capacitor } = await import('@capacitor/core');
      if (Capacitor.isNativePlatform()) {
        const { Device } = await import('@capacitor/device');
        const id = (await Device.getId()).identifier;
        if (id) return `${Capacitor.getPlatform()}:${id}`.slice(0, 80);
      }
    } catch {}
    try {
      let id = localStorage.getItem(DEVICE_KEY);
      if (!id) { id = `web:${crypto.randomUUID()}`; localStorage.setItem(DEVICE_KEY, id); }
      return id;
    } catch { return null; }
  })();
  return devicePromise;
}

/** Marks this device as the owner's test device, so its onboarding is never counted again. Only the owner account can do this. */
export async function registerOwnerTestDevice(): Promise<boolean> {
  try {
    if (localStorage.getItem(UNTRACKED_KEY) === '1') return true;
    const deviceId = await onboardingDeviceId();
    if (!deviceId) return false;
    const { data, error } = await (supabase as any).rpc('register_onboarding_test_device', { p_device_id: deviceId });
    if (error || data !== true) return false;
    localStorage.setItem(UNTRACKED_KEY, '1');
    localStorage.removeItem(QUEUE_KEY);
    return true;
  } catch { return false; }
}

export interface OnboardingEventInput { event: string; screen?: string | null; name?: string | null; ms?: number | null; detail?: Record<string, unknown> | null }
export interface OnboardingEventRow {
  id: string; session_id: string; seq: number; created_at: string; event: string; screen: string | null; name: string | null;
  ms_on_screen: number | null; detail: Record<string, string | number | boolean>; language: string | null; platform: string | null;
}

const short = (value: unknown, max: number): string | null => {
  const text = typeof value === 'string' ? value.trim().slice(0, max) : '';
  return text || null;
};

/** One stored onboarding step. Only short labels, counts and yes/no values are kept — never what a person typed. */
export function buildOnboardingEvent(input: OnboardingEventInput, context: { id: string; sessionId: string; seq: number; now: Date; language?: string; platform?: string }): OnboardingEventRow | null {
  const event = short(input?.event, 40);
  if (!event) return null;
  const detail: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(input.detail || {}).slice(0, 12)) {
    if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) detail[key.slice(0, 30)] = value;
    else if (typeof value === 'string' && value) detail[key.slice(0, 30)] = value.slice(0, 40);
  }
  const ms = typeof input.ms === 'number' && Number.isFinite(input.ms) ? Math.max(0, Math.min(Math.round(input.ms), 86_400_000)) : null;
  return {
    id: context.id, session_id: context.sessionId, seq: context.seq, created_at: context.now.toISOString(), event,
    screen: short(input.screen, 60), name: short(input.name, 120), ms_on_screen: ms, detail,
    language: short(context.language, 20), platform: short(context.platform, 20),
  };
}

const readQueue = (): OnboardingEventRow[] => { try { const rows = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); return Array.isArray(rows) ? rows : []; } catch { return []; } };
const writeQueue = (rows: OnboardingEventRow[]) => { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(rows.slice(-MAX_QUEUE))); } catch {} };

function sessionId(): string {
  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) { id = crypto.randomUUID(); localStorage.setItem(SESSION_KEY, id); }
    return id;
  } catch { return crypto.randomUUID(); }
}

let seq = 0;
let platform: string | undefined;
let sending = false;
let timer: ReturnType<typeof setTimeout> | undefined;

/** Sends waiting steps; anything that cannot be sent now stays on the device and goes with the next attempt. */
export async function flushOnboardingEvents(): Promise<void> {
  if (sending) return;
  if (untracked()) { try { localStorage.removeItem(QUEUE_KEY); } catch {} return; }
  const batch = readQueue().slice(0, 50);
  if (!batch.length) return;
  sending = true;
  try {
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user?.id ?? null;
    const deviceId = await onboardingDeviceId();
    const { error } = await supabase.from('onboarding_events').insert(batch.map((row) => ({ ...row, user_id: userId, device_id: deviceId })) as any);
    // A repeat of rows that already arrived counts as delivered, so a step is never stored twice.
    if (!error || error.code === '23505') {
      const sent = new Set(batch.map((row) => row.id));
      writeQueue(readQueue().filter((row) => !sent.has(row.id)));
    }
  } catch {} finally { sending = false; }
  if (readQueue().length && typeof navigator !== 'undefined' && navigator.onLine) scheduleFlush(4000);
}

function scheduleFlush(delay = 1200) {
  clearTimeout(timer);
  timer = setTimeout(() => { void flushOnboardingEvents(); }, delay);
}

export function trackOnboarding(input: OnboardingEventInput): void {
  try {
    if (untracked()) return;
    if (!seq) seq = readQueue().reduce((max, row) => Math.max(max, row.seq || 0), 0);
    const row = buildOnboardingEvent(input, {
      id: crypto.randomUUID(), sessionId: sessionId(), seq: ++seq, now: new Date(),
      language: document.documentElement.lang || navigator.language, platform,
    });
    if (!row) return;
    writeQueue([...readQueue(), row]);
    scheduleFlush(input.event === 'completed' || input.event === 'left_app' ? 0 : 1200);
  } catch {}
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => scheduleFlush(0));
  import('@capacitor/core').then(({ Capacitor }) => { platform = Capacitor.getPlatform(); }).catch(() => { platform = 'web'; });
  scheduleFlush(3000);
}
