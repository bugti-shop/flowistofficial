import { useCallback, useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Home, Calendar, Settings, BarChart3, User, ListChecks, LayoutGrid, Hourglass, ShoppingCart } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';
import { getSetting, setSetting } from '@/utils/settingsStorage';
import { prefetchRoute, prefetchAllOnIdle } from '@/utils/routePrefetch';
import { NavigationIcon } from './NavigationIcon';
import { HabitMissionIcon } from './HabitMissionIcon';

export interface TodoNavItem {
  id: string;
  label: string;
  customLabel?: string;
  icon: string;
  path: string;
  visible: boolean;
}

// Icon mapping for todo navigation
const ICON_COMPONENTS: Record<string, React.ComponentType<{ className?: string }>> = {
  Home,
  BarChart3,
  User,
  Calendar,
  Settings,
  ListChecks,
  LayoutGrid,
  Hourglass,
  ShoppingCart,
};

export const DEFAULT_TODO_NAV_ITEMS: TodoNavItem[] = [
  { id: 'home', label: 'Home', icon: 'Home', path: '/todo/today', visible: true },
  { id: 'progress', label: 'Progress', icon: 'BarChart3', path: '/todo/progress', visible: true },
  { id: 'matrix', label: 'Matrix', icon: 'LayoutGrid', path: '/todo/matrix', visible: true },
  { id: 'calendar', label: 'Calendar', icon: 'Calendar', path: '/todo/calendar', visible: true },
  { id: 'habits', label: 'Habits', icon: 'ListChecks', path: '/todo/habits', visible: true },
  { id: 'profile', label: 'Profile', icon: 'User', path: '/profile', visible: false },
  { id: 'settings', label: 'Settings', icon: 'Settings', path: '/todo/settings', visible: false },
  { id: 'countdown', label: 'Countdown', icon: 'Hourglass', path: '/todo/countdown', visible: false },
  { id: 'grocery', label: 'Grocery', icon: 'ShoppingCart', path: '/grocery', visible: true },
];


// Apply the requested layout once, including devices with older custom layouts.
// Later intentional customization remains available after this migration.
export const loadTodoNavItems = async (): Promise<TodoNavItem[]> => {
  const version = await getSetting('todoNavLayoutVersion', 0);
  if (version < 2) {
    await setSetting('customTodoNavItems', DEFAULT_TODO_NAV_ITEMS);
    await setSetting('todoNavLayoutVersion', 2, { skipCloudSync: true });
    return DEFAULT_TODO_NAV_ITEMS;
  }
  const saved = await getSetting<TodoNavItem[] | null>('customTodoNavItems', null);
  if (!saved?.length) return DEFAULT_TODO_NAV_ITEMS;
  const savedMap = new Map(saved.map(item => [item.id, item]));
  const merged = DEFAULT_TODO_NAV_ITEMS.map(item => ({ ...item, ...savedMap.get(item.id), path: item.path }));
  const ordered = saved.flatMap(item => {
    const match = merged.find(candidate => candidate.id === item.id);
    return match ? [match] : [];
  });
  return [...ordered, ...merged.filter(item => !ordered.some(existing => existing.id === item.id))];
};

// Hook to access todo nav items
export const useTodoNavigation = () => {
  const [navItems, setNavItems] = useState<TodoNavItem[]>(DEFAULT_TODO_NAV_ITEMS);

  useEffect(() => {
    const loadItems = async () => {
      try { setNavItems(await loadTodoNavItems()); } catch { setNavItems(DEFAULT_TODO_NAV_ITEMS); }
    };
    
    loadItems();
    const handleChange = () => loadItems();
    window.addEventListener('todoNavItemsChanged', handleChange);
    return () => window.removeEventListener('todoNavItemsChanged', handleChange);
  }, []);

  return navItems;
};

export const TodoBottomNavigation = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useTranslation();
  const allNavItems = useTodoNavigation();
  const visibleItems = allNavItems.filter(item => item.visible);
  const [countdownBadge, setCountdownBadge] = useState(0);
  const pendingPathRef = useRef<string | null>(null);

  // Prefetch all lazy routes on idle so tab switches are instant
  useEffect(() => { prefetchAllOnIdle(); }, []);

  // Warm every visible tab immediately (bypassing idle/network gating) so each
  // tab switch has the same instant timing instead of waiting on a chunk load.
  const visiblePathsKey = visibleItems.map(i => i.path).join('|');
  useEffect(() => {
    const timer = window.setTimeout(() => {
      visiblePathsKey.split('|').forEach(p => { if (p) void prefetchRoute(p, 'hover'); });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [visiblePathsKey]);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const { countUpcomingWithin } = await import('@/utils/countdownStorage');
        const n = await countUpcomingWithin(7);
        if (!cancelled) setCountdownBadge(n);
      } catch {}
    };
    refresh();
    const onUpdate = () => refresh();
    window.addEventListener('countdownsUpdated', onUpdate);
    const onVis = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      window.removeEventListener('countdownsUpdated', onUpdate);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const getDisplayLabel = (item: TodoNavItem) => {
    return item.customLabel || t(`nav.${item.id}`, item.label);
  };

  // Match Notes: navigate on pointer-down rather than waiting for a click or
  // an animation frame. Keep the origin for Profile's dashboard selection.
  const handleNavigation = useCallback((path: string) => {
    if (path === location.pathname || pendingPathRef.current === path) return;
    pendingPathRef.current = path;
    void prefetchRoute(path);
    navigate(path, { state: { from: location.pathname } });
  }, [navigate, location.pathname]);

  useEffect(() => {
    pendingPathRef.current = null;
  }, [location.pathname]);


  const gridCols = visibleItems.length <= 3 ? 'grid-cols-3' 
    : visibleItems.length === 4 ? 'grid-cols-4' 
    : 'grid-cols-5';

  return (
    <nav 
      className="fixed bottom-0 left-0 right-0 bg-background z-40 md:hidden"
      style={{
        paddingBottom: 'var(--safe-bottom, 0px)',
        WebkitTransform: 'translateZ(0)',
        transform: 'translateZ(0)',
      }}
    >
      <div className={cn("grid h-16 max-w-screen-lg mx-auto", gridCols)}>
        {visibleItems.map((item) => {
          const Icon = ICON_COMPONENTS[item.icon] || Home;
          const isActive = location.pathname === item.path;
          const badge = item.id === 'countdown' ? countdownBadge : 0;

          return (
            <button
              key={item.id}
              type="button"
              data-tour={`todo-${item.id}-link`}
              onPointerDown={(e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                handleNavigation(item.path);
              }}
              onClick={(e) => {
                // Keyboard activation (detail === 0) still navigates; taps already did on pointer-down.
                if (e.detail === 0) handleNavigation(item.path);
              }}
              onPointerEnter={() => void prefetchRoute(item.path)}
              onTouchStart={() => void prefetchRoute(item.path)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 min-w-0 px-1 touch-manipulation select-none rounded-lg",
                "min-h-[52px] min-w-[52px]",
                isActive ? "text-primary" : "text-muted-foreground"
              )}
              aria-label={getDisplayLabel(item) + (badge ? ` (${badge} upcoming)` : '')}
              aria-current={isActive ? 'page' : undefined}
            >
                <div className={cn(
                  "relative flex h-8 min-w-14 items-center justify-center rounded-full",
                  isActive ? "text-primary" : "text-muted-foreground active:text-primary"
                )}>
                  {isActive && (
                    <motion.span
                      layoutId="todo-nav-pill"
                      className="absolute inset-0 rounded-full bg-primary/15"
                      transition={{ type: "tween", duration: 0.16, ease: "easeOut" }}
                    />
                  )}
                  {item.id === 'habits' ? <HabitMissionIcon className="relative z-10 h-5 w-5 shrink-0" /> : <NavigationIcon iconName={item.icon} Icon={Icon} isActive={isActive} />}
                  {badge > 0 && (
                    <span
                      className="absolute -top-1.5 -right-2 z-20 min-w-[16px] h-[16px] px-1 rounded-full bg-destructive text-destructive-foreground text-[9px] font-bold leading-[16px] text-center"
                      aria-hidden="true"
                    >
                      {badge > 99 ? '99+' : badge}
                    </span>
                  )}
                </div>
              <span className="text-[10px] sm:text-xs font-medium truncate max-w-full">
                {getDisplayLabel(item)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
