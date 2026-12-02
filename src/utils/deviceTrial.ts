import { supabase } from '@/lib/supabase';
import { Preferences } from '@capacitor/preferences';
import { trialRemainingMs, type ProTrialSnapshot } from './proTrialRules';

const TOKEN_KEY = 'flowist_pro_trial_install_token';
let installPromise: Promise<string> | null = null;
let snapshot: ProTrialSnapshot | null = null;
let verifiedAt = 0;
let latestRequest = 0;

/** Installation capability is random, private, and persisted in native Preferences. */
async function installationToken(): Promise<string> {
  const { value } = await Preferences.get({ key: TOKEN_KEY });
  if (value && /^[a-f0-9]{64}$/.test(value)) return value;
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  await Preferences.set({ key: TOKEN_KEY, value: token });
  return token;
}
export async function getDeviceFingerprint(): Promise<string> {
  installPromise ??= installationToken().catch(error => { installPromise = null; throw error; });
  return installPromise;
}
export async function checkProTrial(ack?: 'welcome' | 'expired' | 'friday'): Promise<ProTrialSnapshot | null> {
  const request = ++latestRequest;
  try {
    const token = await getDeviceFingerprint();
    const { value: legacy } = await Preferences.get({ key: 'flowist_device_fp' });
    const { data, error } = await supabase.rpc('check_pro_trial', {
      p_install_token: token,
      p_legacy_device: legacy || undefined,
      p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
      p_ack: ack,
    });
    if (error || !data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Trial check unavailable');
    const result = data as unknown as ProTrialSnapshot;
    if (!Number.isFinite(Date.parse(result.expiresAt)) || !Number.isFinite(Date.parse(result.serverNow))) throw new Error('Invalid trial dates');
    if (request !== latestRequest) return snapshot;
    snapshot = result;
    verifiedAt = performance.now();
    return snapshot;
  } catch {
    // An outage never creates or resets a trial. Only this session's verified window survives.
    return snapshot;
  }
}
export const getVerifiedTrial = () => snapshot;
export const getTrialElapsedMs = () => Math.max(0, performance.now() - verifiedAt);
export const initOrCheckTrial = async () => (await checkProTrial())?.startedAt ?? null;
export const getTrialMs = () => 72 * 60 * 60 * 1000;
export const isTrialActive = (_startedAt?: string | null) => trialRemainingMs(snapshot, getTrialElapsedMs()) > 0;
export const getTrialDaysRemaining = (_startedAt?: string | null) => Math.ceil(trialRemainingMs(snapshot, getTrialElapsedMs()) / 86400000);
