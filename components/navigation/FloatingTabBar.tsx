import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { usePathname, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { TABLET_RAIL_MARGIN, TABLET_RAIL_WIDTH, useIsTablet } from '@/hooks/useBreakpoint';
import { isBibleChapterRoute, isTabBarShown, useTabBarVisibility } from '@/hooks/useTabBarVisibility';

type TabBarRoute = { key: string; name: string };
type FloatingTabBarProps = {
  state: { index: number; routes: TabBarRoute[] };
  descriptors: Record<
    string,
    {
      options: {
        title?: string;
        tabBarAccessibilityLabel?: string;
        tabBarIcon?: (props: { focused: boolean; color: string; size: number }) => React.ReactNode;
      };
    }
  >;
  navigation: {
    emit: (event: { type: 'tabPress' | 'tabLongPress'; target: string; canPreventDefault?: boolean }) => unknown;
    navigate: (name: string) => void;
  };
};

export const FLOATING_TAB_BAR_HEIGHT = 64;

export function FloatingTabBar({ state, descriptors, navigation }: FloatingTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const tablet = useIsTablet();
  const { visible: scrollVisible } = useTabBarVisibility();
  const visible = isTabBarShown(pathname, scrollVisible, segments as string[], tablet);
  const chapterRoute = isBibleChapterRoute(pathname, segments as string[]);

  const hidePhone = FLOATING_TAB_BAR_HEIGHT + insets.bottom + 30;
  const hideTablet = TABLET_RAIL_WIDTH + TABLET_RAIL_MARGIN + insets.left + 24;
  const hidden = useSharedValue(visible ? 0 : 1);

  useEffect(() => {
    // On a chapter reader drop the bar immediately instead of letting it slide down
    // during the navigation transition.
    if (chapterRoute) {
      hidden.value = 1;
      return;
    }
    hidden.value = withSpring(visible ? 0 : 1, {
      damping: 22,
      stiffness: 160,
      mass: 0.85,
      overshootClamping: true,
    });
  }, [visible, chapterRoute, hidden]);

  const phoneStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: hidden.value * hidePhone }],
  }));
  const tabletStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: hidden.value * -hideTablet }],
  }));

  if (chapterRoute) return null;

  const items = state.routes.map((route, index) => {
    if (route.name === 'bible-scroll') return null;
    const { options } = descriptors[route.key];
    const focused = state.index === index;
    const color = focused ? theme.colors.primary : theme.colors.textFaint;
    const icon = options.tabBarIcon?.({ focused, color, size: focused ? 30 : 22 });
    const label = options.title ?? route.name;

    const onPress = () => {
      const event = navigation.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      }) as { defaultPrevented?: boolean } | undefined;
      if (!focused && !event?.defaultPrevented) {
        navigation.navigate(route.name);
      }
    };

    return (
      <View
        key={`${route.key}-${focused ? 'on' : 'off'}`}
        collapsable={false}
        style={
          tablet
            ? {
                width: 60,
                borderRadius: 18,
                overflow: 'hidden',
                backgroundColor: focused ? theme.colors.primarySoft : 'transparent',
              }
            : {
                flex: focused ? 1.8 : 1,
                height: 50,
                marginHorizontal: 2,
                borderRadius: 25,
                overflow: 'hidden',
                backgroundColor: focused ? theme.colors.primarySoft : 'transparent',
              }
        }
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={focused ? { selected: true } : {}}
          accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
          onPress={onPress}
          onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          android_ripple={{ color: 'transparent' }}
          style={{
            flex: tablet ? undefined : 1,
            flexDirection: tablet ? 'column' : 'row',
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: tablet ? 4 : focused ? 10 : 4,
            paddingVertical: tablet ? 10 : 0,
            gap: tablet ? 4 : 6,
          }}
        >
          {icon}
          {tablet || focused ? (
            <Text
              numberOfLines={1}
              style={{
                fontFamily: theme.fontFamily.sansSemiBold,
                fontSize: tablet ? 11 : 13,
                color,
              }}
            >
              {label}
            </Text>
          ) : null}
        </Pressable>
      </View>
    );
  });

  if (tablet) {
    return (
      <Animated.View
        pointerEvents={visible ? 'auto' : 'none'}
        style={[
          {
            position: 'absolute',
            left: insets.left + TABLET_RAIL_MARGIN,
            top: insets.top + 12,
            bottom: insets.bottom + 12,
            width: TABLET_RAIL_WIDTH,
            borderRadius: 28,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: theme.colors.border,
            paddingVertical: 12,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            ...theme.shadow.floating,
          },
          tabletStyle,
        ]}
      >
        {items}
      </Animated.View>
    );
  }

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        {
          position: 'absolute',
          left: 16,
          right: 16,
          bottom: insets.bottom + 6,
          borderRadius: 32,
          backgroundColor: theme.colors.surface,
          borderWidth: 1.5,
          borderColor: theme.colors.border,
          ...theme.shadow.floating,
        },
        phoneStyle,
      ]}
    >
      <View
        style={{
          height: FLOATING_TAB_BAR_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 8,
          borderRadius: 30,
          overflow: 'hidden',
        }}
      >
        {items}
      </View>
    </Animated.View>
  );
}
