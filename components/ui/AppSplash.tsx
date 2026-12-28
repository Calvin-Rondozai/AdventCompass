import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Matches expo-splash-screen's backgroundColor in app.json so the hand-off from the
// native OS splash to this JS-rendered one is seamless.
const SPLASH_BG = '#1A3449';
// Brand palette: accent is gold (#D4AF37); "Advent" is white, "Compass" is gold.
const WORDMARK_ADVENT = '#FFFFFF';
const WORDMARK_COMPASS = '#D4AF37';

// Must match expo-splash-screen's imageWidth in app.json per platform. The native
// splash draws this square image centered at this size; rendering it at the same
// size and screen-center here keeps the icon visually stationary at hand-off.
const NATIVE_ICON_SIZE = Platform.select({ ios: 260, android: 240, default: 240 });

// Keep the splash on screen long enough for the words to register even on a fast
// start, then fade out into the app.
const MIN_VISIBLE_MS = 550;
const FADE_OUT_MS = 220;
const WORDS_FADE_MS = 160;

type Props = {
  ready: boolean;
  // First layout: hides the native OS splash. May return a promise (hideAsync) so the
  // words only appear once the native splash is actually gone.
  onReady?: () => void | Promise<void>;
  // Fired once the fade-out finishes so the parent can unmount this splash.
  onHidden?: () => void;
};

export function AppSplash({ ready, onReady, onHidden }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const iconSize = NATIVE_ICON_SIZE;
  const wordmarkFontSize = Math.max(14, Math.min(20, width * 0.05));
  const tagFontSize = Math.max(12, Math.min(15, width * 0.036));

  const [revealed, setRevealed] = useState(false);
  const laidOut = useRef(false);
  const revealedAt = useRef(0);
  const finished = useRef(false);
  const wordsOpacity = useRef(new Animated.Value(0)).current;
  const rootOpacity = useRef(new Animated.Value(1)).current;

  const handleLayout = useCallback(() => {
    if (laidOut.current) return;
    laidOut.current = true;
    Promise.resolve(onReady?.()).then(() => {
      requestAnimationFrame(() => {
        revealedAt.current = Date.now();
        setRevealed(true);
        // Both wordmark and tagline fade in together as one unit, with no stagger.
        Animated.timing(wordsOpacity, {
          toValue: 1,
          duration: WORDS_FADE_MS,
          useNativeDriver: true,
        }).start();
      });
    });
  }, [onReady, wordsOpacity]);

  useEffect(() => {
    if (!ready || !revealed || finished.current) return;
    const wait = Math.max(0, MIN_VISIBLE_MS - (Date.now() - revealedAt.current));
    const timer = setTimeout(() => {
      Animated.timing(rootOpacity, {
        toValue: 0,
        duration: FADE_OUT_MS,
        useNativeDriver: true,
      }).start(() => {
        if (finished.current) return;
        finished.current = true;
        onHidden?.();
      });
    }, wait);
    return () => clearTimeout(timer);
  }, [ready, revealed, rootOpacity, onHidden]);

  return (
    <Animated.View
      onLayout={handleLayout}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
        backgroundColor: SPLASH_BG,
        opacity: rootOpacity,
      }}
    >
      {/* Icon is absolutely centered at the exact native splash size/position so it
          never shifts when the words appear beneath it. */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: iconSize,
          height: iconSize,
          left: (width - iconSize) / 2,
          top: (height - iconSize) / 2,
        }}
      >
        <Image
          source={require('@/assets/splash-mark-square.png')}
          resizeMode="contain"
          style={{ width: iconSize, height: iconSize }}
        />
      </View>

      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: height / 2 + iconSize * 0.3,
          alignItems: 'center',
          opacity: wordsOpacity,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            color: WORDMARK_ADVENT,
            fontSize: wordmarkFontSize,
            fontWeight: '700',
            letterSpacing: 1.5,
          }}
        >
          Advent
          <Text style={{ color: WORDMARK_COMPASS }}>Compass</Text>
        </Text>
      </Animated.View>

      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          paddingBottom: insets.bottom + 28,
          alignItems: 'center',
          opacity: wordsOpacity,
        }}
      >
        <Text
          style={{
            color: 'rgba(255,255,255,0.72)',
            fontSize: tagFontSize,
            fontWeight: '600',
            letterSpacing: 1.2,
          }}
        >
          Powered by Hello C
        </Text>
      </Animated.View>
    </Animated.View>
  );
}
