import { describe, it, expect, vi } from 'vitest';
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { getSession: vi.fn(), onAuthStateChange: vi.fn() } } }));
import { accountFilePath, findMediaRefs, mergeFileOp } from '@/utils/accountFiles';

describe('account files', () => {
  it('stores files under the owner folder', () => {
    expect(accountFilePath('u1', 'audio', 'abc')).toBe('u1/audio/abc');
  });
  it('finds each device file once', () => {
    const refs = findMediaRefs('{"a":"idb:image:x1","b":"idb:image:x1","c":"idb:audio:y2"}');
    expect(refs).toEqual([{ kind: 'image', id: 'x1' }, { kind: 'audio', id: 'y2' }]);
  });
  it('keeps only the latest operation per file', () => {
    const q = mergeFileOp([{ op: 'up', kind: 'image', id: 'x' }], { op: 'del', kind: 'image', id: 'x' });
    expect(q).toEqual([{ op: 'del', kind: 'image', id: 'x' }]);
  });
});
