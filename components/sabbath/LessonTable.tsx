import React from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { Body } from '@/components/ui/Typography';
import type { ParsedTable } from '@/utils/markdownTable';

export function LessonTable({ header, rows }: ParsedTable) {
  const theme = useTheme();
  const columns = Math.max(header.length, ...rows.map((r) => r.length), 1);

  const cellWrap = (ci: number, headerCell?: boolean) => ({
    flex: 1,
    minWidth: 0,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRightWidth: ci < columns - 1 ? 1 : 0,
    borderRightColor: theme.colors.border,
    justifyContent: 'flex-start' as const,
    backgroundColor: headerCell ? theme.colors.primarySoft : undefined,
  });

  return (
    <View
      style={{
        width: '100%',
        marginBottom: theme.spacing.md,
        borderWidth: 1,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.sm,
        overflow: 'hidden',
        backgroundColor: theme.colors.surface,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        {Array.from({ length: columns }).map((_, ci) => (
          <View key={`h-${ci}`} style={cellWrap(ci, true)}>
            <Body
              style={{
                fontFamily: theme.fontFamily.sansSemiBold,
                fontSize: 11,
                lineHeight: 15,
                color: theme.colors.text,
              }}
            >
              {header[ci] ?? ''}
            </Body>
          </View>
        ))}
      </View>
      {rows.map((row, ri) => (
        <View
          key={ri}
          style={{
            flexDirection: 'row',
            alignItems: 'stretch',
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
            backgroundColor: ri % 2 === 1 ? theme.colors.surfaceMuted : theme.colors.surface,
          }}
        >
          {Array.from({ length: columns }).map((_, ci) => (
            <View key={ci} style={cellWrap(ci)}>
              <Body style={{ fontSize: 11, lineHeight: 15, color: theme.colors.text }}>{row[ci] ?? ''}</Body>
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
