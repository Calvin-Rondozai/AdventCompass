import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** Shortest side ≥ 600 covers iPad mini and typical Android tablets, not phones in landscape. */
export const TABLET_MIN_SHORTEST = 600;
export const TABLET_RAIL_WIDTH = 76;
// Kept at 0 for compatibility with callers that still add it: the rail is now
// docked flush to the left screen edge with no floating gap.
export const TABLET_RAIL_MARGIN = 0;
export const CONTENT_MAX_WIDTH = 840;

export function useIsTablet() {
  const { width, height } = useWindowDimensions();
  return Math.min(width, height) >= TABLET_MIN_SHORTEST;
}

export function useTabletRailInset() {
  const tablet = useIsTablet();
  const insets = useSafeAreaInsets();
  if (!tablet) return 0;
  return insets.left + TABLET_RAIL_WIDTH;
}
