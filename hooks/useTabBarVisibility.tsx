import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { usePathname, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsTablet } from '@/hooks/useBreakpoint';

type TabBarVisibility = { visible: boolean; setVisible: (visible: boolean) => void };

const TabBarVisibilityContext = createContext<TabBarVisibility | null>(null);

export function TabBarVisibilityProvider({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(true);
  return (
    <TabBarVisibilityContext.Provider value={{ visible, setVisible }}>{children}</TabBarVisibilityContext.Provider>
  );
}

export function useTabBarVisibility(): TabBarVisibility {
  const ctx = useContext(TabBarVisibilityContext);
  if (!ctx) throw new Error('useTabBarVisibility must be used within TabBarVisibilityProvider');
  return ctx;
}

const TAB_ROOTS = new Set(['/', '/bible', '/hymnal', '/notes', '/more']);

export function isTabBarShown(
  pathname: string,
  _scrollVisible?: boolean,
  routeSegments?: string[],
  tablet = false
) {
  const parts = (routeSegments ?? []).filter((s) => !s.startsWith('('));
  if (tablet) {
    const root = parts[0] === 'index' ? '' : parts[0];
    if (root === 'bible-scroll') return false;
    const path = pathname.replace(/\/+$/, '') || '/';
    if (path === '/bible-scroll' || path.startsWith('/bible-scroll/')) return false;
    return true;
  }
  if (parts.length) {
    const root = parts[0] === 'index' ? '' : parts[0];
    if (root === 'bible') {
      if (parts.length <= 1) return true;
      if (parts.length >= 3) return false;
      return parts[1] !== 'search' && parts[1] !== 'bookmarks';
    }
    if (root === 'hymnal') return parts.length <= 2;
    if (root === 'bible-scroll') return false;
    return parts.length <= 1;
  }

  const path = pathname.replace(/\/+$/, '') || '/';
  if (TAB_ROOTS.has(path)) return true;
  if (path.startsWith('/hymnal/')) {
    const segments = path.split('/').filter(Boolean);
    return segments.length <= 2;
  }
  if (path.startsWith('/bible/')) {
    const segs = path.split('/').filter(Boolean);
    if (segs.length >= 3) return false;
    if (segs[1] === 'search' || segs[1] === 'bookmarks') return false;
    return true;
  }
  return false;
}

export const FLOATING_TAB_SCROLL_PADDING = 96;

export function useFabBottom(): number {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const tablet = useIsTablet();
  const { visible: scrollVisible } = useTabBarVisibility();
  if (tablet || !isTabBarShown(pathname, scrollVisible, segments as string[], tablet)) {
    return insets.bottom + 32;
  }
  // Floating tab bar: 64 tall, sits 6 above the safe-area bottom. Leave a clear gap
  // above it so the FAB is raised well clear of the bar.
  return 64 + insets.bottom + 6 + 20;
}

export function useScrollToHideTabBar() {
  const { setVisible } = useTabBarVisibility();
  const tablet = useIsTablet();
  const lastY = useRef(0);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (tablet) return;
      const y = e.nativeEvent.contentOffset.y;
      const delta = y - lastY.current;
      if (delta > 10 && y > 32) setVisible(false);
      else if (delta < -10 || y <= 12) setVisible(true);
      lastY.current = y;
    },
    [setVisible, tablet]
  );

  return { onScroll, scrollEventThrottle: 16 as const };
}
