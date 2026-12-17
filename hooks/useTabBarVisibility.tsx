import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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

export function isReaderTabBarPath(pathname: string) {
  const parts = pathname.split('/').filter(Boolean);
  if (parts[0] === 'bible' && parts.length >= 3) return true;
  if (parts[0] === 'hymnal' && parts.length >= 3) return true;
  return false;
}

export function isTabBarShown(pathname: string, scrollVisible: boolean) {
  if (pathname.startsWith('/more') && pathname !== '/more') return false;
  if (isReaderTabBarPath(pathname)) return scrollVisible;
  return true;
}

// Extra list padding so the last row can scroll above the docked tab bar.
export const FLOATING_TAB_SCROLL_PADDING = 96;

export function useFabBottom(): number {
  const insets = useSafeAreaInsets();
  return 56 + insets.bottom + 16;
}

export function useScrollToHideTabBar() {
  const { setVisible } = useTabBarVisibility();
  const lastY = useRef(0);

  const onScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const y = e.nativeEvent.contentOffset.y;
      const delta = y - lastY.current;
      if (delta > 10 && y > 32) setVisible(false);
      else if (delta < -10 || y <= 12) setVisible(true);
      lastY.current = y;
    },
    [setVisible]
  );

  return { onScroll, scrollEventThrottle: 16 as const };
}
