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

function cleanSegments(segments: readonly string[]) {
  return segments.filter((segment) => {
    if (!segment) return false;
    if (segment.startsWith('(') && segment.endsWith(')')) return false;
    return segment !== 'index';
  });
}

// The chapter reader lives at /bible/<book>/<chapter>. It is a full-screen reading
// surface, so the floating tab bar must never be visible on it, regardless of which
// screen opened it (Home, Devotions, Reading Plans, Search, a note, etc.).
export function isBibleChapterRoute(pathname: string, routeSegments?: readonly string[]) {
  const pathSegs = cleanSegments(pathname.split('/'));
  if (pathSegs[0] === 'bible' && pathSegs.length >= 3) return true;

  // Fallback for the raw navigator segments, which use the dynamic route tokens.
  const rawSegs = routeSegments ? cleanSegments(routeSegments) : [];
  return rawSegs[0] === 'bible' && rawSegs.length >= 3;
}

export function isTabBarShown(
  pathname: string,
  _scrollVisible?: boolean,
  routeSegments?: string[],
  _tablet = false
) {
  if (isBibleChapterRoute(pathname, routeSegments)) return false;

  const path = pathname.replace(/\/+$/, '') || '/';
  const segs = cleanSegments(path.split('/'));
  if (segs.length === 0) return true;

  const root = segs[0];
  if (root === 'bible') {
    if (segs.length <= 1) return true;
    return segs[1] !== 'search' && segs[1] !== 'bookmarks';
  }
  if (root === 'hymnal') return segs.length <= 2;
  if (root === 'bible-scroll') return false;
  return segs.length <= 1;
}

// Extra scroll room for content under the docked tab bar (64dp tall plus the
// bottom safe-area inset). Generous enough for gesture-nav insets on tall phones.
export const FLOATING_TAB_SCROLL_PADDING = 128;

export function useFabBottom(): number {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const tablet = useIsTablet();
  const { visible: scrollVisible } = useTabBarVisibility();
  if (tablet || !isTabBarShown(pathname, scrollVisible, segments as string[], tablet)) {
    return insets.bottom + 32;
  }
  // Docked tab bar: 64 tall and flush to the bottom edge, with its content padded
  // above the safe-area inset. Leave a clear gap so the FAB floats above it.
  return 64 + insets.bottom + 20;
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
