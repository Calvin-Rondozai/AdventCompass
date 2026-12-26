import React from 'react';
import { Image, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Matches expo-splash-screen's backgroundColor in app.json so the hand-off from the
// native OS splash to this JS-rendered one is seamless.
const SPLASH_BG = '#1A3449';

type Props = {
  // Fired on first layout so the root layout can hide the native OS splash once this
  // screen is actually on screen (it carries the tagline the native splash can't).
  onReady?: () => void;
};

export function AppSplash({ onReady }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // A bit larger than the old 200dp image, capped so it never crowds the tagline on
  // short screens or gets oversized on tablets.
  const imageSize = Math.min(width * 0.62, height * 0.34, 320);
  const tagFontSize = Math.max(12, Math.min(15, width * 0.036));

  return (
    <View
      onLayout={onReady}
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 999,
        backgroundColor: SPLASH_BG,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
      }}
    >
      <Image
        source={require('@/assets/splash-mark-square.png')}
        resizeMode="contain"
        style={{ width: imageSize, height: imageSize }}
      />
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          paddingBottom: insets.bottom + 28,
          alignItems: 'center',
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
      </View>
    </View>
  );
}
