import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { usePathname, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { TABLET_RAIL_WIDTH, useIsTablet } from '@/hooks/useBreakpoint';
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

export const FLOATING_TAB_BAR_HEIGHT = 56;

export function FloatingTabBar({ state, descriptors, navigation }: FloatingTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const tablet = useIsTablet();
  const { visible: scrollVisible } = useTabBarVisibility();
  const visible = isTabBarShown(pathname, scrollVisible, segments as string[], tablet);
  const chapterRoute = isBibleChapterRoute(pathname, segments as string[]);

  const railWidth = TABLET_RAIL_WIDTH + insets.left;
  const hidePhone = FLOATING_TAB_BAR_HEIGHT + insets.bottom + 8;
  const hideTablet = railWidth + 8;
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
    const options = descriptors[route.key]?.options;
    if (!options) return null;
    const focused = state.index === index;
    const color = focused ? theme.colors.primary : theme.colors.textFaint;
    const icon = options.tabBarIcon?.({ focused, color, size: 20 });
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
                borderRadius: theme.radius.pill,
                overflow: 'hidden',
                backgroundColor: focused ? theme.colors.primarySoft : 'transparent',
              }
            : {
                flex: focused ? 1.8 : 1,
                height: '100%',
                alignItems: 'center',
                justifyContent: 'center',
                paddingVertical: 4,
                paddingHorizontal: 2,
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
          style={
            tablet
              ? {
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 4,
                  paddingVertical: 10,
                  gap: 4,
                }
              : {
                  flex: 1,
                  width: '100%',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 999,
                  backgroundColor: focused ? theme.colors.primarySoft : 'transparent',
                  gap: 2,
                }
          }
        >
          {icon}
          <Text
            numberOfLines={1}
            style={{
              fontFamily: theme.fontFamily.sansSemiBold,
              fontSize: 10,
              color,
            }}
          >
            {label}
          </Text>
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
            left: 0,
            top: 0,
            bottom: 0,
            width: railWidth,
            backgroundColor: theme.colors.surface,
            paddingLeft: insets.left,
            paddingTop: insets.top + 12,
            paddingBottom: insets.bottom + 12,
            paddingRight: 0,
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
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
          left: 0,
          right: 0,
          bottom: 0,
          paddingBottom: Math.max(insets.bottom, 10),
        },
        phoneStyle,
      ]}
    >
      <View
        style={{
          height: FLOATING_TAB_BAR_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 6,
          marginHorizontal: 36,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.surface,
          ...theme.shadow.card,
        }}
      >
        {items}
      </View>
    </Animated.View>
  );
}
