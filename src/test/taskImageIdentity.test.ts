import { describe, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
vi.stubGlobal('crypto', webcrypto);
vi.mock('@/utils/unlimitedStorage', () => ({
  requestUnlimitedStorage: async () => false,
  LRUCache: class { get() { return undefined; } set() {} delete() {} },
}));
import { taskImageIdentity } from '@/utils/taskMediaStorage';

describe('account task photos use immutable identities', () => {
  it('reuses the same identity when retrying the same picture', async () => {
    expect(await taskImageIdentity('a', 'picture')).toBe(await taskImageIdentity('a', 'picture'));
  });
  it('uses a new identity for an updated picture even with the same length', async () => {
    expect(await taskImageIdentity('a', 'first')).not.toBe(await taskImageIdentity('a', 'other'));
  });
});
