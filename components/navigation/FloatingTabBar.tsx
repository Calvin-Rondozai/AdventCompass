import React, { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { usePathname, useSegments } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { isTabBarShown, useTabBarVisibility } from '@/hooks/useTabBarVisibility';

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
    emit: (event: { type: 'tabPress' | 'tabLongPress'; target: string; canPreventDefault?: boolean }) => {
      defaultPrevented: boolean;
    };
    navigate: (name: string) => void;
  };
};

export const FLOATING_TAB_BAR_HEIGHT = 56;

export function FloatingTabBar({ state, descriptors, navigation }: FloatingTabBarProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const { visible: scrollVisible } = useTabBarVisibility();
  const visible = isTabBarShown(pathname, scrollVisible, segments as string[]);

  const hideDistance = FLOATING_TAB_BAR_HEIGHT + insets.bottom + 12;
  const hidden = useSharedValue(visible ? 0 : 1);

  useEffect(() => {
    hidden.value = withSpring(visible ? 0 : 1, {
      damping: 22,
      stiffness: 160,
      mass: 0.85,
      overshootClamping: true,
    });
  }, [visible, hidden]);

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: hidden.value * hideDistance }],
  }));

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingBottom: insets.bottom,
          backgroundColor: theme.colors.surface,
          borderTopWidth: 1,
          borderTopColor: theme.colors.border,
        },
        barStyle,
      ]}
    >
      <View
        style={{
          height: FLOATING_TAB_BAR_HEIGHT,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 6,
        }}
      >
        {state.routes.map((route, index) => {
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
            });
            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <View
              key={`${route.key}-${focused ? 'on' : 'off'}`}
              collapsable={false}
              style={{
                flex: focused ? 1.8 : 1,
                height: 44,
                marginHorizontal: 2,
                borderRadius: 22,
                overflow: 'hidden',
                backgroundColor: focused ? theme.colors.primarySoft : 'transparent',
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={focused ? { selected: true } : {}}
                accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
                onPress={onPress}
                onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
                android_ripple={{ color: 'transparent' }}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: focused ? 10 : 4,
                  gap: 6,
                }}
              >
                {icon}
                {focused ? (
                  <Text
                    numberOfLines={1}
                    style={{
                      fontFamily: theme.fontFamily.sansSemiBold,
                      fontSize: 13,
                      color,
                    }}
                  >
                    {label}
                  </Text>
                ) : null}
              </Pressable>
            </View>
          );
        })}
      </View>
    </Animated.View>
  );
}
