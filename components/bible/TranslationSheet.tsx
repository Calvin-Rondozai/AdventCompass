import React, { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { MotiView } from 'moti';
import { Check } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { BIBLE_TRANSLATIONS } from '@/database/translations';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Heading } from '@/components/ui/Typography';

export type SheetAnchor = { x: number; y: number; width: number; height: number };

type Props = {
  visible: boolean;
  selected: string;
  onSelect: (code: string) => void;
  onClose: () => void;
  anchor?: SheetAnchor | null;
};

export function TranslationSheet({ visible, selected, onSelect, onClose, anchor }: Props) {
  const theme = useTheme();
  const win = useWindowDimensions();

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [visible, onClose]);

  if (!visible) return null;

  const destX = win.width / 2;
  const destY = win.height / 2;
  const fromX = (anchor?.x ?? destX) + (anchor?.width ?? 0) / 2;
  const fromY = (anchor?.y ?? destY) + (anchor?.height ?? 0) / 2;

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]} pointerEvents="box-none">
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
        <MotiView
          from={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ type: 'timing', duration: 180 }}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15, 18, 28, 0.45)' }]}
        />
      </Pressable>
      <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 28 }}>
        <MotiView
          from={{
            opacity: 0.9,
            scale: 0.12,
            translateX: fromX - destX,
            translateY: fromY - destY,
          }}
          animate={{ opacity: 1, scale: 1, translateX: 0, translateY: 0 }}
          transition={{ type: 'spring', damping: 16, stiffness: 240, mass: 0.7 }}
          style={{
            backgroundColor: theme.colors.surface,
            borderRadius: 18,
            paddingTop: theme.spacing.lg,
            paddingBottom: theme.spacing.md,
            overflow: 'hidden',
            ...theme.shadow.floating,
          }}
        >
          <Heading style={{ fontSize: theme.fontSize.lg, textAlign: 'center', marginBottom: 4 }}>Bible Version</Heading>
          <Body style={{ textAlign: 'center', color: theme.colors.textMuted, marginBottom: theme.spacing.sm }}>
            Choose a translation
          </Body>
          {BIBLE_TRANSLATIONS.map((item, index) => {
            const isSelected = item.code === selected;
            return (
              <PressableScale
                key={item.code}
                onPress={() => {
                  onSelect(item.code);
                  onClose();
                }}
                scaleTo={0.98}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 14,
                    paddingHorizontal: theme.spacing.lg,
                    borderTopWidth: index === 0 ? StyleSheet.hairlineWidth : 0,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderColor: theme.colors.border,
                    backgroundColor: isSelected ? theme.colors.primarySoft : 'transparent',
                    gap: theme.spacing.sm,
                  }}
                >
                  <View style={{ width: 22, alignItems: 'center' }}>
                    {isSelected ? <Check size={18} color={theme.colors.primary} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Body
                      style={{
                        fontFamily: theme.fontFamily.sansSemiBold,
                        color: isSelected ? theme.colors.primary : theme.colors.text,
                      }}
                    >
                      {item.code}
                    </Body>
                    <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>{item.name}</Body>
                  </View>
                </View>
              </PressableScale>
            );
          })}
        </MotiView>
      </View>
    </View>
  );
}
