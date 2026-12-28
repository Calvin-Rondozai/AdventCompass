import React from 'react';
import { Pressable, Switch } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

type Props = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  trackColor?: { false?: string; true?: string };
  thumbColor?: string;
};

// Native Switch has no press feedback, so wrap it in a squash animation while making
// the Switch itself non-interactive — the Pressable handles the single toggle.
export function SquashSwitch({ value, onValueChange, trackColor, thumbColor }: Props) {
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        onPressIn={() => {
          scale.value = withSpring(0.86, { damping: 12, stiffness: 320 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 12, stiffness: 320 });
        }}
        onPress={() => onValueChange(!value)}
      >
        <Switch
          pointerEvents="none"
          value={value}
          onValueChange={onValueChange}
          trackColor={trackColor}
          thumbColor={thumbColor}
        />
      </Pressable>
    </Animated.View>
  );
}
