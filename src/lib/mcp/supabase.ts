import { createClient } from '@supabase/supabase-js';
import type { ToolContext } from '@lovable.dev/mcp-js';
type Runtime = typeof globalThis & { Deno?: { env?: { get?: (name: string) => string | undefined } }; process?: { env?: Record<string, string | undefined> } };
function env(name: string) { const runtime = globalThis as Runtime; return runtime.Deno?.env?.get?.(name) ?? runtime.process?.env?.[name]; }
function first(names: string[]) { return names.map(env).find(v => v?.trim())?.trim(); }
function publishableKey() {
  const direct = first(['SUPABASE_PUBLISHABLE_KEY', 'VITE_SUPABASE_PUBLISHABLE_KEY']);
  if (direct) return direct;
  try { const parsed: unknown = JSON.parse(env('SUPABASE_PUBLISHABLE_KEYS') ?? '{}'); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) { const key = Object.values(parsed).find((v): v is string => typeof v === 'string' && v.trim().startsWith('sb_publishable_')); if (key) return key.trim(); } } catch {}
  const key = first(['SUPABASE_ANON_KEY', 'VITE_SUPABASE_ANON_KEY']);
  if (!key) throw new Error('Publishable key is unavailable');
  return key;
}
export function supabaseForUser(ctx: ToolContext) {
  const token = ctx.getToken();
  if (!ctx.isAuthenticated() || !token || !ctx.getUserId()) throw new Error('Sign in through OAuth first');
  const url = first(['SUPABASE_URL', 'VITE_SUPABASE_URL']);
  if (!url) throw new Error('Account service is unavailable');
  return createClient(url, publishableKey(), { global: { headers: { Authorization: `Bearer ${token}` } }, auth: { persistSession: false, autoRefreshToken: false } });
}
