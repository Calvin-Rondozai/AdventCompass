import React from 'react';
import { View } from 'react-native';
import { MotiView } from 'moti';

import { Flame } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Heading, Label } from '@/components/ui/Typography';
import { useTheme } from '@/theme/ThemeProvider';

type Props = {
  visible: boolean;
  onClose: () => void;
};

const POINTS = [
  'Swipe up for the next blessing',
  'Double-tap to love. Bookmark to keep.',
  'Tap a reference to read it in context',
];

export function BibleScrollIntro({ visible, onClose }: Props) {
  const theme = useTheme();
  if (!visible) return null;

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 10,
        backgroundColor: 'rgba(5,7,14,0.86)',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 24,
      }}
    >
      <MotiView
        from={{ opacity: 0, scale: 0.94, translateY: 18 }}
        animate={{ opacity: 1, scale: 1, translateY: 0 }}
        transition={{ type: 'spring', damping: 18, stiffness: 180, mass: 0.9 }}
        style={{
          width: '100%',
          maxWidth: 360,
          borderRadius: 32,
          backgroundColor: 'rgba(26,28,40,0.97)',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.08)',
          paddingHorizontal: 24,
          paddingTop: 28,
          paddingBottom: 22,
          alignItems: 'center',
          shadowColor: '#000',
          shadowOpacity: 0.45,
          shadowRadius: 32,
          shadowOffset: { width: 0, height: 18 },
          elevation: 18,
        }}
      >
        <Flame size={52} color="#FB923C" style={{ marginBottom: 14 }} />

        <Label style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, letterSpacing: 1.6, marginBottom: 8 }}>
          Bible Scroll
        </Label>
        <Heading
          style={{
            color: '#fff',
            fontSize: theme.fontSize.xl,
            lineHeight: theme.fontSize.xl + 6,
            textAlign: 'center',
          }}
        >
          Scripture, chosen for you.
        </Heading>
        <Body
          style={{
            color: 'rgba(255,255,255,0.65)',
            fontSize: 14,
            lineHeight: 21,
            textAlign: 'center',
            marginTop: 10,
            marginBottom: 22,
          }}
        >
          Verses, promises, and quotes picked for this moment.
        </Body>

        <View style={{ gap: 10, marginBottom: 24, alignSelf: 'stretch' }}>
          {POINTS.map((point) => (
            <View key={point} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#FB923C' }} />
              <Body style={{ color: 'rgba(255,255,255,0.82)', fontSize: 14, lineHeight: 19, flex: 1 }}>
                {point}
              </Body>
            </View>
          ))}
        </View>

        <PressableScale onPress={onClose} scaleTo={0.97} style={{ alignSelf: 'stretch' }}>
          <View
            style={{
              backgroundColor: '#fff',
              borderRadius: 999,
              paddingVertical: 15,
              alignItems: 'center',
            }}
          >
            <Body style={{ color: '#0B1220', fontFamily: theme.fontFamily.sansSemiBold, fontSize: 16 }}>
              Start Scrolling
            </Body>
          </View>
        </PressableScale>

        <Body
          style={{
            color: 'rgba(255,255,255,0.38)',
            fontSize: 12,
            textAlign: 'center',
            marginTop: 14,
          }}
        >
          Works offline.
        </Body>
      </MotiView>
    </View>
  );
}
