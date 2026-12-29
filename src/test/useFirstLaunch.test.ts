import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FIRST_LAUNCH_KEY } from '@/lib/firstLaunchRules';
const mock = vi.hoisted(() => ({ user: null as any, callback: null as any }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: {
  getSession: vi.fn(async () => ({ data: { session: mock.user ? { user: mock.user } : null } })),
  onAuthStateChange: vi.fn((callback) => { mock.callback = callback; return { data: { subscription: { unsubscribe: vi.fn() } } }; }),
} } }));
vi.mock('@/utils/settingsStorage', () => ({ setSetting: vi.fn(async () => {}) }));
import { useFirstLaunch } from '@/hooks/useFirstLaunch';
describe('First launch flow', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); mock.user = null; });
  it('new installation opens welcome, offline opens focus and completion persists across launches', async () => {
    const first = renderHook(() => useFirstLaunch());
    await waitFor(() => expect(first.result.current.step).toBe('welcome'));
    act(() => first.result.current.continueOffline());
    expect(first.result.current.step).toBe('focus');
    await act(() => first.result.current.complete());
    expect(first.result.current.step).toBe('done');
    first.unmount();
    const second = renderHook(() => useFirstLaunch());
    await waitFor(() => expect(second.result.current.step).toBe('done'));
  });
  it('existing signed-in account skips both screens on a new installation', async () => {
    mock.user = { id: 'existing', created_at: '2025-01-01T00:00:00Z' };
    const hook = renderHook(() => useFirstLaunch());
    await waitFor(() => expect(hook.result.current.step).toBe('done'));
  });
  it('new account after welcome login opens focus and resumes it on reload', async () => {
    const first = renderHook(() => useFirstLaunch());
    await waitFor(() => expect(first.result.current.step).toBe('welcome'));
    act(() => first.result.current.startAuth());
    mock.user = { id: 'new', created_at: new Date().toISOString() };
    act(() => mock.callback('SIGNED_IN', { user: mock.user }));
    expect(first.result.current.step).toBe('focus');
    first.unmount();
    const second = renderHook(() => useFirstLaunch());
    await waitFor(() => expect(second.result.current.step).toBe('focus'));
  });
  it('an existing account chosen on welcome goes directly to the app', async () => {
    const hook = renderHook(() => useFirstLaunch());
    await waitFor(() => expect(hook.result.current.step).toBe('welcome'));
    act(() => hook.result.current.startAuth());
    mock.user = { id: 'existing', created_at: '2025-01-01T00:00:00Z' };
    act(() => mock.callback('SIGNED_IN', { user: mock.user }));
    expect(hook.result.current.step).toBe('done');
  });
  it('a different account cannot inherit unfinished onboarding', async () => {
    localStorage.setItem(FIRST_LAUNCH_KEY, JSON.stringify({ step: 'focus', accountId: 'old' }));
    mock.user = { id: 'other', created_at: '2025-01-01T00:00:00Z' };
    const hook = renderHook(() => useFirstLaunch());
    await waitFor(() => expect(hook.result.current.step).toBe('done'));
  });
});
