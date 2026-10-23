import { defineTool } from '@lovable.dev/mcp-js';
import { z } from 'zod';
import { listRecords } from '../records';
export default defineTool({
  name: 'list_habits', title: 'List habits', description: 'List your active habits, excluding hidden, protected, archived and deleted records.',
  inputSchema: { limit: z.number().int().min(1).max(50).default(20).describe('Maximum records per page.'), offset: z.number().int().min(0).max(10000).default(0).describe('Offset returned by the previous page.') },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ limit, offset }, ctx) => listRecords(ctx, 'habit', limit, offset),
});
