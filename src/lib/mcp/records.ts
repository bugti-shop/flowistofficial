import { ToolError, type ToolContext } from '@lovable.dev/mcp-js';
import { supabaseForUser } from './supabase';
export type RecordKind = 'task' | 'note' | 'habit';
const string = (v: unknown) => typeof v === 'string' ? v : '';
const number = (v: unknown) => typeof v === 'number' && Number.isFinite(v) ? v : 0;
export function recordSummary(kind: RecordKind, id: string, raw: unknown, detail = false) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const p = raw as Record<string, unknown>;
  if (p.isDeleted || p.isHidden || p.isProtected || p.isArchived) return null;
  const base = { id, kind, title: string(kind === 'task' ? p.text : kind === 'habit' ? p.name : p.title).slice(0, 1000) };
  if (kind === 'task') { const g = p.goal && typeof p.goal === 'object' ? p.goal as Record<string, unknown> : {}; return { ...base, completed: p.completed === true, priority: string(p.priority), dueDate: string(p.dueDate), deadline: string(p.deadline), goal: { current: number(g.current), target: number(g.target), unit: string(g.unit) } }; }
  if (kind === 'habit') return { ...base, emoji: string(p.emoji), frequency: string(p.frequency), goalAmount: number(p.goalAmount), goalUnit: string(p.goalUnit), currentStreak: number(p.currentStreak) };
  // No media URLs, snapshots, hidden content or account settings are exposed.
  return { ...base, type: string(p.type), ...(detail ? { content: string(p.content).replace(/<[^>]*>/g, ' ').slice(0, 12000) } : {}) };
}
export async function listRecords(ctx: ToolContext, kind: RecordKind, limit: number, offset: number) {
  const { data, error } = await supabaseForUser(ctx).from('account_records').select('client_id,payload').eq('user_id', ctx.getUserId()).eq('kind', kind).eq('is_deleted', false).order('client_id').range(offset, offset + limit - 1);
  if (error) throw new ToolError('Could not read your account records. Please try again.');
  const records = (data ?? []).map(r => recordSummary(kind, r.client_id, r.payload)).filter(r => r !== null);
  return { content: [{ type: 'text' as const, text: JSON.stringify(records) }], structuredContent: { records, nextOffset: (data?.length ?? 0) === limit ? offset + limit : null } };
}
