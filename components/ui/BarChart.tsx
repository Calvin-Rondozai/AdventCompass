import React from 'react';
import { View } from 'react-native';
import { MotiView } from 'moti';
import { useTheme } from '@/theme/ThemeProvider';
import { Body, Label } from '@/components/ui/Typography';

export type BarChartPoint = { label: string; value: number };

type Props = {
  data: BarChartPoint[];
  color?: string;
  formatValue?: (value: number) => string;
  height?: number;
  animateKey?: number;
};

export function BarChart({ data, color, formatValue, height = 140, animateKey = 0 }: Props) {
  const theme = useTheme();
  const barColor = color ?? theme.colors.primary;
  const max = Math.max(1, ...data.map((d) => d.value));
  const plotHeight = height - 36;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', width: '100%', gap: 8, minHeight: height }}>
      {data.map((point, index) => {
        const ratio = point.value / max;
        const barHeight = Math.max(point.value > 0 ? 8 : 3, Math.round(ratio * plotHeight));
        return (
          <View key={`${point.label}-${index}`} style={{ flex: 1, alignItems: 'center', minWidth: 0 }}>
            <Body style={{ fontSize: 10, color: theme.colors.textMuted, marginBottom: 4 }} numberOfLines={1}>
              {formatValue ? formatValue(point.value) : point.value || ''}
            </Body>
            <View style={{ width: '100%', height: plotHeight, justifyContent: 'flex-end' }}>
              <MotiView
                key={`${animateKey}-${index}`}
                from={{ height: 0, opacity: 0.3 }}
                animate={{ height: barHeight, opacity: 1 }}
                transition={{ type: 'timing', duration: 520, delay: 80 + index * 55 }}
                style={{
                  width: '100%',
                  borderRadius: 8,
                  backgroundColor: point.value > 0 ? barColor : theme.colors.surfaceMuted,
                }}
              />
            </View>
            <Label style={{ marginTop: 6, fontSize: 10 }}>{point.label}</Label>
          </View>
        );
      })}
    </View>
  );
}
