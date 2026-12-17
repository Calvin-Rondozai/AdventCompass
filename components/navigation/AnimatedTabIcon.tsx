import React, { ComponentType, useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

type IconComponent = ComponentType<{ size?: number; color?: string; strokeWidth?: number; fill?: string }>;

type Props = {
  Icon: IconComponent;
  focused: boolean;
  color: string;
  dotColor: string;
  showDot?: boolean;
  haloColor?: string;
};

export function AnimatedTabIcon({ Icon, focused, color }: Props) {
  const scale = useSharedValue(focused ? 1.06 : 1);

  useEffect(() => {
    scale.value = withSpring(focused ? 1.12 : 1, { damping: 14, stiffness: 220, mass: 0.6 });
  }, [focused, scale]);

  const iconStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={iconStyle}>
      <Icon
        size={focused ? 30 : 22}
        color={color}
        strokeWidth={focused ? 2.4 : 1.8}
        fill={focused ? color : 'transparent'}
      />
    </Animated.View>
  );
}
