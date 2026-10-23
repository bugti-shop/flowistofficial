import { defineTool, ToolError } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { supabaseForUser } from '../supabase';
import { recordSummary } from '../records';
export default defineTool({
  name: 'get_record', title: 'Read a record', description: 'Read an active task, note or habit using its ID from a list tool; note text is bounded and media is omitted.',
  inputSchema: { kind: z.enum(['task', 'note', 'habit']).describe('Record category.'), id: z.string().min(1).max(200).describe('Exact record ID returned by a list tool.') },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ kind, id }, ctx) => {
    const { data, error } = await supabaseForUser(ctx).from('account_records').select('client_id,payload').eq('user_id', ctx.getUserId()).eq('kind', kind).eq('client_id', id).eq('is_deleted', false).maybeSingle();
    if (error) throw new ToolError('Could not read this record.');
    const record = data ? recordSummary(kind, data.client_id, data.payload, true) : null;
    if (!record) throw new ToolError('Record not found or unavailable.');
    return { content: [{ type: 'text', text: JSON.stringify(record) }], structuredContent: { record } };
  },
});
