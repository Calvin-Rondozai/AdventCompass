import React, { useEffect } from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, Path, RadialGradient, Stop } from 'react-native-svg';
import { router } from 'expo-router';

import { useTheme } from '@/theme/ThemeProvider';
import { useFabBottom } from '@/hooks/useTabBarVisibility';
import { IconTip } from '@/components/ui/IconTip';

const FAB_SIZE = 62;
const FLAME_SIZE = 34;

const OUTER =
  'M12 1.6c.55 2.7 1.35 4.5-.7 7.15 3.7-.2 7.2 2.55 7.2 6.95A6.5 6.5 0 0 1 5.5 15.7c0-3.5 1.9-5.75 3.95-7.35C7.7 6.3 8.7 3.85 12 1.6Z';
const MID =
  'M12 4c.35 2.05 1 3.45-.4 5.5 2.75-.1 5.35 2 5.35 5.4A5 5 0 0 1 7.15 14.85c0-2.7 1.45-4.45 3-5.7C8.85 7.5 9.55 5.65 12 4Z';
const CORE =
  'M12 7.1c.22 1.3.55 2.15-.25 3.45 1.7 0 3.3 1.25 3.3 3.35A3.2 3.2 0 0 1 8.9 13.85c0-1.65.9-2.7 1.85-3.45C10.05 9.4 10.5 8.2 12 7.1Z';

function loopFlicker(
  value: ReturnType<typeof useSharedValue<number>>,
  sequence: { to: number; ms: number }[],
  delayMs = 0
) {
  const steps = sequence.map((s) =>
    withTiming(s.to, { duration: s.ms, easing: Easing.inOut(Easing.quad) })
  );
  value.value = withDelay(delayMs, withRepeat(withSequence(...steps), -1, false));
}

function Ember({ delay, x }: { delay: number; x: number }) {
  const y = useSharedValue(10);
  const opacity = useSharedValue(0);

  useEffect(() => {
    y.value = withDelay(
      delay,
      withRepeat(
        withSequence(withTiming(10, { duration: 1 }), withTiming(-26, { duration: 780 + delay })),
        -1,
        false
      )
    );
    opacity.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(0.9, { duration: 70 }),
          withTiming(0, { duration: 710 + delay })
        ),
        -1,
        false
      )
    );
  }, [delay, opacity, y]);

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x }, { translateY: y.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: 3,
          height: 3,
          borderRadius: 1.5,
          backgroundColor: '#FDE68A',
        },
        style,
      ]}
    />
  );
}

function LiveFlame({ size }: { size: number }) {
  const outer = useSharedValue(1);
  const mid = useSharedValue(1);
  const core = useSharedValue(1);
  const sway = useSharedValue(0);
  const glow = useSharedValue(0.45);

  useEffect(() => {
    loopFlicker(outer, [
      { to: 1.16, ms: 90 },
      { to: 0.88, ms: 70 },
      { to: 1.1, ms: 120 },
      { to: 0.82, ms: 55 },
      { to: 1.2, ms: 140 },
      { to: 0.94, ms: 80 },
    ]);
    loopFlicker(
      mid,
      [
        { to: 0.9, ms: 80 },
        { to: 1.18, ms: 95 },
        { to: 0.84, ms: 60 },
        { to: 1.12, ms: 110 },
        { to: 0.92, ms: 75 },
      ],
      40
    );
    loopFlicker(
      core,
      [
        { to: 1.22, ms: 55 },
        { to: 0.78, ms: 45 },
        { to: 1.15, ms: 80 },
        { to: 0.86, ms: 50 },
        { to: 1.28, ms: 70 },
      ],
      20
    );
    loopFlicker(sway, [
      { to: 9, ms: 180 },
      { to: -7, ms: 160 },
      { to: 5, ms: 140 },
      { to: -10, ms: 200 },
      { to: 3, ms: 120 },
    ]);
    loopFlicker(glow, [
      { to: 0.95, ms: 160 },
      { to: 0.35, ms: 90 },
      { to: 0.8, ms: 140 },
      { to: 0.28, ms: 70 },
      { to: 1, ms: 180 },
    ]);
  }, [core, glow, mid, outer, sway]);

  const outerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${sway.value}deg` }, { scaleY: outer.value }, { scaleX: 2 - outer.value }],
  }));
  const midStyle = useAnimatedStyle(() => ({
    transform: [
      { rotate: `${-sway.value * 0.7}deg` },
      { scaleY: mid.value },
      { scaleX: 2.05 - mid.value },
    ],
  }));
  const coreStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: core.value }, { scaleX: 1.9 - core.value * 0.9 }],
    opacity: 0.75 + glow.value * 0.25,
  }));
  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
    transform: [{ scale: 0.85 + glow.value * 0.35 }],
  }));

  return (
    <View style={{ width: size, height: size + 10, alignItems: 'center', justifyContent: 'flex-end' }}>
      <Animated.View
        pointerEvents="none"
        style={[{ position: 'absolute', width: size * 1.35, height: size * 1.35, bottom: -4 }, glowStyle]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 24 24">
          <Defs>
            <RadialGradient id="flameGlow" cx="50%" cy="70%" r="50%">
              <Stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.85" />
              <Stop offset="55%" stopColor="#FDE68A" stopOpacity="0.35" />
              <Stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Path d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z" fill="url(#flameGlow)" />
        </Svg>
      </Animated.View>

      <Animated.View style={[{ position: 'absolute', bottom: 0 }, outerStyle]}>
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path d={OUTER} fill="#FDE68A" />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', bottom: 1 }, midStyle]}>
        <Svg width={size * 0.78} height={size * 0.78} viewBox="0 0 24 24">
          <Path d={MID} fill="#FBBF24" />
        </Svg>
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', bottom: 3 }, coreStyle]}>
        <Svg width={size * 0.46} height={size * 0.46} viewBox="0 0 24 24">
          <Path d={CORE} fill="#FFFFFF" />
        </Svg>
      </Animated.View>

      <Ember delay={0} x={-6} />
      <Ember delay={220} x={2} />
      <Ember delay={480} x={8} />
      <Ember delay={710} x={-2} />
    </View>
  );
}

export function LiveFlameFab() {
  const theme = useTheme();
  const fabBottom = useFabBottom();

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        right: theme.spacing.lg,
        bottom: fabBottom,
        zIndex: 30,
        alignItems: 'center',
      }}
    >
      <IconTip label="Bible Scroll" onPress={() => router.push('/bible-scroll')}>
        <View
          style={{
            width: FAB_SIZE,
            height: FAB_SIZE,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: FAB_SIZE + 8,
              height: FAB_SIZE + 8,
              borderRadius: (FAB_SIZE + 8) / 2,
              backgroundColor: 'rgba(249,115,22,0.18)',
            }}
          />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: FAB_SIZE,
              height: FAB_SIZE,
              borderRadius: 22,
              overflow: 'hidden',
              borderWidth: 1.5,
              borderColor: 'rgba(255,255,255,0.35)',
              shadowColor: '#EA580C',
              shadowOpacity: 0.45,
              shadowRadius: 14,
              shadowOffset: { width: 0, height: 6 },
              elevation: 10,
            }}
          >
            <LinearGradient
              colors={['#FB923C', '#F97316', '#C2410C']}
              start={{ x: 0.15, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            />
            <LinearGradient
              colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 0.55 }}
              style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            />
          </View>
          <LiveFlame size={FLAME_SIZE} />
        </View>
      </IconTip>
    </View>
  );
}
