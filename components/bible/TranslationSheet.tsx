import React, { useEffect } from 'react';
import { BackHandler, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { MotiView } from 'moti';
import { Check, Download } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { BIBLE_TRANSLATIONS } from '@/database/translations';
import { useAssetDownloads } from '@/hooks/useAssetDownloads';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body } from '@/components/ui/Typography';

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
  const assets = useAssetDownloads();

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
          transition={{ type: 'timing', duration: 160 }}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(15, 18, 28, 0.4)' }]}
        />
      </Pressable>
      <View pointerEvents="box-none" style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 40 }}>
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
            borderRadius: 14,
            overflow: 'hidden',
            ...theme.shadow.floating,
          }}
        >
          {BIBLE_TRANSLATIONS.map((item) => {
            const isSelected = item.code === selected;
            const ready = !assets.hydrated || assets.isBibleReady(item.code);
            const busy = assets.isQueued(`bible:${item.code}`) || assets.current?.id === `bible:${item.code}`;
            const percent = assets.progressFor(`bible:${item.code}`);
            return (
              <PressableScale
                key={item.code}
                onPress={() => {
                  if (!ready) {
                    assets.enqueueBible(item.code);
                    return;
                  }
                  onSelect(item.code);
                  onClose();
                }}
                scaleTo={0.98}
              >
                <View
                  style={{
                    backgroundColor: isSelected ? theme.colors.primarySoft : 'transparent',
                    opacity: ready ? 1 : 0.45,
                  }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingVertical: 10,
                      paddingHorizontal: 14,
                      gap: 10,
                    }}
                  >
                    <Body
                      style={{
                        width: 40,
                        fontFamily: theme.fontFamily.sansSemiBold,
                        color: isSelected ? theme.colors.primary : theme.colors.text,
                      }}
                    >
                      {item.code}
                    </Body>
                    <Body style={{ flex: 1, color: theme.colors.textMuted, fontSize: theme.fontSize.sm }} numberOfLines={2}>
                      {item.name}
                    </Body>
                    {isSelected && ready ? <Check size={16} color={theme.colors.primary} /> : null}
                    {!ready && busy ? (
                      <Body
                        style={{
                          color: theme.colors.primary,
                          fontFamily: theme.fontFamily.sansSemiBold,
                          fontSize: theme.fontSize.xs,
                          minWidth: 38,
                          textAlign: 'right',
                        }}
                      >
                        {percent === null ? 'Queued' : `${percent}%`}
                      </Body>
                    ) : null}
                    {!ready && !busy ? <Download size={16} color={theme.colors.primary} strokeWidth={2} /> : null}
                  </View>
                  {!ready && busy && percent !== null ? (
                    <View style={{ paddingHorizontal: 14, paddingBottom: 6 }}>
                      <ProgressBar
                        progress={percent / 100}
                        color={theme.colors.primary}
                        trackColor={theme.colors.border}
                        height={3}
                      />
                    </View>
                  ) : null}
                </View>
              </PressableScale>
            );
          })}
        </MotiView>
      </View>
    </View>
  );
}
