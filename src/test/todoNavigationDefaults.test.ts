import { describe, expect, it, vi, beforeEach } from 'vitest';
vi.mock('@/utils/routePrefetch', () => ({ prefetchRoute: vi.fn(), prefetchAllOnIdle: vi.fn() }));
vi.mock('@/utils/settingsStorage', () => ({ getSetting: vi.fn(), setSetting: vi.fn() }));
import { DEFAULT_TODO_NAV_ITEMS, loadTodoNavItems } from '@/components/TodoBottomNavigation';
import { getSetting, setSetting } from '@/utils/settingsStorage';

describe('To-do default navigation', () => {
  beforeEach(() => vi.resetAllMocks());
  it('shows Home, Progress, Matrix, Calendar and Habits in that order', () => {
    expect(DEFAULT_TODO_NAV_ITEMS.filter(item => item.visible).map(item => item.path)).toEqual([
      '/todo/today', '/todo/progress', '/todo/matrix', '/todo/calendar', '/todo/habits',
    ]);
  });
  it('replaces older saved layouts, including the screenshot layout with Settings', async () => {
    vi.mocked(getSetting).mockResolvedValueOnce(0);
    const result = await loadTodoNavItems();
    expect(result.filter(item => item.visible).map(item => item.id)).toEqual(['home', 'progress', 'matrix', 'calendar', 'habits']);
    expect(setSetting).toHaveBeenCalledWith('customTodoNavItems', DEFAULT_TODO_NAV_ITEMS);
    expect(setSetting).toHaveBeenCalledWith('todoNavLayoutVersion', 2, { skipCloudSync: true });
  });
  it('retains intentional customization after the migration', async () => {
    const saved = [...DEFAULT_TODO_NAV_ITEMS].reverse();
    vi.mocked(getSetting).mockResolvedValueOnce(2).mockResolvedValueOnce(saved);
    expect((await loadTodoNavItems()).map(item => item.id)).toEqual(saved.map(item => item.id));
    expect(setSetting).not.toHaveBeenCalled();
  });
  it('removes the retired Grocery tab from an existing customized layout', async () => {
    const saved = [...DEFAULT_TODO_NAV_ITEMS, { id: 'grocery', label: 'Grocery', icon: 'ShoppingCart', path: '/grocery', visible: true }];
    vi.mocked(getSetting).mockResolvedValueOnce(2).mockResolvedValueOnce(saved);
    expect((await loadTodoNavItems()).some(item => item.id === 'grocery')).toBe(false);
  });
  it('keeps Profile and Settings available without making them default tabs', () => {
    expect(DEFAULT_TODO_NAV_ITEMS.find(item => item.id === 'settings')?.visible).toBe(false);
    expect(DEFAULT_TODO_NAV_ITEMS.find(item => item.id === 'profile')?.visible).toBe(false);
  });
});