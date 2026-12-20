import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Shortest side ≥ 600 covers iPad mini and typical Android tablets, not phones in landscape. */
export const TABLET_MIN_SHORTEST = 600;
export const TABLET_RAIL_WIDTH = 76;
export const TABLET_RAIL_MARGIN = 12;
export const CONTENT_MAX_WIDTH = 840;

export function useIsTablet() {
  const { width, height } = useWindowDimensions();
  return Math.min(width, height) >= TABLET_MIN_SHORTEST;
}

export function useTabletRailInset() {
  const tablet = useIsTablet();
  const insets = useSafeAreaInsets();
  if (!tablet) return 0;
  return insets.left + TABLET_RAIL_MARGIN + TABLET_RAIL_WIDTH + TABLET_RAIL_MARGIN;
}
