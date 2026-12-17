import React, { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Heading, Label } from '@/components/ui/Typography';

const RATES = [0.75, 1.0, 1.25, 1.5, 1.75, 2.0];

type Props = {
  visible: boolean;
  rate: number;
  onSelectRate: (rate: number) => void;
  onClose: () => void;
};

// Same plain-overlay pattern as TranslationSheet.tsx (not RN's <Modal>) — a separate
// native Window redraws the host window on open/close, which reads as the tab bar
// "flicking".
export function VoiceSettingsSheet({ visible, rate, onSelectRate, onClose }: Props) {
  const theme = useTheme();

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeIn.duration(150)}
      exiting={FadeOut.duration(150)}
      style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]}
    >
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} onPress={onClose}>
        <Pressable
          style={{
            marginTop: 'auto',
            backgroundColor: theme.colors.background,
            borderTopLeftRadius: theme.radius.xl,
            borderTopRightRadius: theme.radius.xl,
            padding: theme.spacing.lg,
            paddingBottom: theme.spacing.xl,
          }}
        >
          <Heading style={{ fontSize: theme.fontSize.md, marginBottom: theme.spacing.sm }}>Read Aloud</Heading>

          <Label style={{ marginBottom: theme.spacing.xs }}>Speed</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs }}>
            {RATES.map((r) => {
              const isSelected = r === rate;
              return (
                <PressableScale key={r} onPress={() => onSelectRate(r)} scaleTo={0.95}>
                  <View
                    style={{
                      paddingVertical: theme.spacing.xs,
                      paddingHorizontal: theme.spacing.sm + 2,
                      borderRadius: theme.radius.pill,
                      borderWidth: 1,
                      borderColor: isSelected ? theme.colors.primary : theme.colors.border,
                      backgroundColor: isSelected ? theme.colors.primarySoft : 'transparent',
                    }}
                  >
                    <Body style={{ fontSize: theme.fontSize.sm, color: isSelected ? theme.colors.primary : theme.colors.text }}>
                      {r}x
                    </Body>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}
