import { describe, expect, it, vi } from 'vitest';
const maybeSingle = vi.fn(async () => ({ data: null, error: null }));
const rpc = vi.fn(() => ({ maybeSingle }));
const select = vi.fn(() => ({ eq: vi.fn(() => ({ maybeSingle })) }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, from: vi.fn(() => ({ select, upsert: vi.fn(() => ({ select: vi.fn(() => ({ single: vi.fn(async () => ({ data: {}, error: null })) })) })) })), auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'owner' } } })) } } }));
describe('Shared-note access', () => {
  it('checks slug collisions through the exact-link lookup, not public table listing', async () => {
    const { publishNote } = await import('@/utils/publishNote');
    await publishNote({ id: 'note-1', title: 'Shared recipe', content: 'Recipe' } as any);
    expect(rpc).toHaveBeenCalledWith('get_public_note', { p_slug: 'shared-recipe' });
    expect(select).not.toHaveBeenCalledWith('note_id');
  });
});
