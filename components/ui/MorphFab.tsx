import React, { useCallback, useRef } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { Plus } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { useFabBottom } from '@/hooks/useTabBarVisibility';

const FAB_SIZE = 56;
const MORPH_DURATION = 240;

type Props = {
  onAction: () => void;
  color?: string;
  iconColor?: string;
};

export function MorphFab({ onAction, color, iconColor }: Props) {
  const theme = useTheme();
  const fabBottom = useFabBottom();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const scale = useSharedValue(1);
  const iconOpacity = useSharedValue(1);
  const iconRotate = useSharedValue(0);
  const busyRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  // Enough expansion from the FAB's bottom-right corner to cover the whole screen, so
  // the blue circle visibly sweeps across the screen before the editor pushes in.
  const fabCenterX = screenWidth - theme.spacing.lg - FAB_SIZE / 2;
  const fabCenterY = screenHeight - fabBottom - FAB_SIZE / 2;
  const farthestCorner = Math.hypot(fabCenterX, fabCenterY);
  const coverScale = Math.max(12, Math.ceil(farthestCorner / (FAB_SIZE / 2)) + 1);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // Whenever the list regains focus (returning from the editor or switching tabs), put
  // the FAB back at rest. This intentionally never calls onAction — only an actual tap
  // may open the editor.
  useFocusEffect(
    useCallback(() => {
      clearTimer();
      busyRef.current = false;
      scale.value = 1;
      iconOpacity.value = 1;
      iconRotate.value = 0;
      return () => {
        clearTimer();
      };
    }, [clearTimer, scale, iconOpacity, iconRotate])
  );

  const handlePress = useCallback(() => {
    if (busyRef.current) return;
    busyRef.current = true;
    iconOpacity.value = withTiming(0, { duration: 120 });
    iconRotate.value = withTiming(45, { duration: 160 });
    scale.value = withTiming(coverScale, {
      duration: MORPH_DURATION,
      easing: Easing.out(Easing.cubic),
    });
    clearTimer();
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (busyRef.current) onActionRef.current();
    }, MORPH_DURATION);
  }, [clearTimer, coverScale, iconOpacity, iconRotate, scale]);

  const fabStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    opacity: iconOpacity.value,
    transform: [{ rotate: `${iconRotate.value}deg` }],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          right: theme.spacing.lg,
          bottom: fabBottom,
          zIndex: 30,
          width: FAB_SIZE,
          height: FAB_SIZE,
          borderRadius: FAB_SIZE / 2,
          backgroundColor: color ?? theme.colors.primary,
          ...theme.shadow.floating,
        },
        fabStyle,
      ]}
    >
      <Pressable
        onPress={handlePress}
        accessibilityRole="button"
        accessibilityLabel="Add note"
        style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}
      >
        <Animated.View style={iconStyle}>
          <View>
            <Plus size={24} color={iconColor ?? theme.colors.onPrimary} strokeWidth={2.4} />
          </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}
