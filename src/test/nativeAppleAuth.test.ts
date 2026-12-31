import { beforeEach, describe, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';

const mocks = vi.hoisted(() => ({ initialize: vi.fn(), login: vi.fn(), exchange: vi.fn(), setSetting: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'ios', isNativePlatform: () => true } }));
vi.mock('@capgo/capacitor-social-login', () => ({ SocialLogin: { initialize: mocks.initialize, login: mocks.login } }));
vi.mock('@/lib/supabase', () => ({ supabase: { auth: { signInWithIdToken: mocks.exchange } } }));
vi.mock('@/utils/settingsStorage', () => ({ setSetting: mocks.setSetting }));
vi.mock('@/hooks/useUserProfile', () => ({ loadUserProfile: vi.fn().mockResolvedValue({ name: 'Existing' }), saveUserProfile: vi.fn() }));

describe('native Apple sign-in', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
    mocks.initialize.mockResolvedValue(undefined);
    mocks.exchange.mockResolvedValue({ data: { user: { id: 'apple-test-user', email: 'test@example.test', user_metadata: {} } }, error: null });
    mocks.setSetting.mockResolvedValue(undefined);
  });
  it('initializes the bundled plugin and exchanges the Apple token with the matching raw nonce', async () => {
    const token = `header.${btoa(JSON.stringify({ aud: 'com.flowist.app' }))}.signature`;
    mocks.login.mockResolvedValue({ result: { idToken: token, profile: {} } });
    const { signInWithAppleNative } = await import('@/utils/nativeAppleAuth');
    expect((await signInWithAppleNative())?.id).toBe('apple-test-user');
    expect(mocks.initialize).toHaveBeenCalledWith({ apple: {} });
    const request = mocks.exchange.mock.calls[0][0];
    const digest = await webcrypto.subtle.digest('SHA-256', new TextEncoder().encode(request.nonce));
    const hash = Array.from(new Uint8Array(digest)).map(value => value.toString(16).padStart(2, '0')).join('');
    expect(mocks.login).toHaveBeenCalledWith({ provider: 'apple', options: { scopes: ['email', 'name'], nonce: hash } });
    expect(request).toMatchObject({ provider: 'apple', token });
    expect(mocks.setSetting).toHaveBeenCalledWith('googleUser', expect.objectContaining({ uid: 'apple-test-user' }));
  });
  it('retries initialization after failure rather than marking a failed plugin ready', async () => {
    mocks.initialize.mockRejectedValueOnce(new Error('Initialization unavailable'));
    mocks.login.mockResolvedValue({ result: { idToken: null } });
    const { signInWithAppleNative } = await import('@/utils/nativeAppleAuth');
    await expect(signInWithAppleNative()).rejects.toThrow('Initialization unavailable');
    await expect(signInWithAppleNative()).rejects.toThrow('No identity token');
    expect(mocks.initialize).toHaveBeenCalledTimes(2);
    expect(mocks.exchange).not.toHaveBeenCalled();
  });
});