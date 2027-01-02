import React from 'react';
import { Platform, ToastAndroid, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { CloseCircle, Copy, X } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { HIGHLIGHT_COLORS, HIGHLIGHT_SWATCH, HighlightColor } from '@/database/highlights';
import { IconTip } from '@/components/ui/IconTip';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body } from '@/components/ui/Typography';
import { withPlayStoreLink } from '@/constants/legal';

type Props = {
  wordCount: number;
  selectedText?: string;
  reference?: string;
  hasExistingHighlight: boolean;
  onPickColor: (color: HighlightColor) => void;
  onRemove: () => void;
  onCancel: () => void;
};

export function HighlightActionBar({
  wordCount,
  selectedText,
  reference,
  hasExistingHighlight,
  onPickColor,
  onRemove,
  onCancel,
}: Props) {
  const theme = useTheme();
  const swatch = HIGHLIGHT_SWATCH[theme.scheme];

  const handleCopy = async () => {
    const text = selectedText?.trim();
    if (!text) return;
    const payload = withPlayStoreLink(reference ? `"${text}"\n\n${reference}` : text);
    await Clipboard.setStringAsync(payload);
    if (Platform.OS === 'android') ToastAndroid.show('Copied', ToastAndroid.SHORT);
  };

  return (
    <View
      style={{
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
        backgroundColor: theme.colors.surface,
        paddingHorizontal: theme.spacing.md,
        paddingVertical: theme.spacing.lg,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: theme.spacing.md, flexWrap: 'wrap' }}>
        {HIGHLIGHT_COLORS.map((c) => (
          <PressableScale key={c} onPress={() => onPickColor(c)} scaleTo={0.85}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: swatch[c],
                borderWidth: 2,
                borderColor: theme.colors.surface,
              }}
            />
          </PressableScale>
        ))}
        <IconTip label="Remove highlight" onPress={onRemove}>
          <CloseCircle
            size={44}
            color={hasExistingHighlight ? theme.colors.danger : theme.colors.textFaint}
            fill={hasExistingHighlight ? theme.colors.danger : 'transparent'}
          />
        </IconTip>
        <IconTip label="Copy" onPress={handleCopy}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: theme.colors.surfaceMuted,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Copy size={20} color={theme.colors.primary} />
          </View>
        </IconTip>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Body style={{ flex: 1, fontSize: theme.fontSize.base }}>
          {wordCount} word{wordCount === 1 ? '' : 's'} selected
        </Body>
        <IconTip label="Cancel" onPress={onCancel} style={{ padding: theme.spacing.xs }}>
          <X size={24} color={theme.colors.textMuted} strokeWidth={1.75} />
        </IconTip>
      </View>
    </View>
  );
}
