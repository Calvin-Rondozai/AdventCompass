import React from 'react';
import { View } from 'react-native';
import { CloseCircle, X } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { HIGHLIGHT_COLORS, HIGHLIGHT_SWATCH, HighlightColor } from '@/database/highlights';
import { IconTip } from '@/components/ui/IconTip';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body } from '@/components/ui/Typography';

type Props = {
  wordCount: number;
  hasExistingHighlight: boolean;
  onPickColor: (color: HighlightColor) => void;
  onRemove: () => void;
  onCancel: () => void;
};

export function HighlightActionBar({ wordCount, hasExistingHighlight, onPickColor, onRemove, onCancel }: Props) {
  const theme = useTheme();
  const swatch = HIGHLIGHT_SWATCH[theme.scheme];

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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: theme.spacing.md }}>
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
        {hasExistingHighlight ? (
          <IconTip label="Remove highlight" onPress={onRemove}>
            <CloseCircle size={44} color={theme.colors.danger} fill={theme.colors.danger} />
          </IconTip>
        ) : null}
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
