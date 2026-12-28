import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FontSizePreference, useTheme } from '@/theme/ThemeProvider';
import { FONT_FAMILY_OPTIONS, fontFamilies } from '@/theme/typography';
import { AdaptiveContent } from '@/components/ui/AdaptiveContent';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label } from '@/components/ui/Typography';

const FONT_OPTIONS: { value: FontSizePreference; label: string }[] = [
  { value: 'small', label: 'S' },
  { value: 'medium', label: 'M' },
  { value: 'large', label: 'L' },
];

const HAIRLINE = 0.5;

export default function DisplaySettingsScreen() {
  const theme = useTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.sm,
          paddingBottom: theme.spacing.xxl,
        }}
      >
        <AdaptiveContent>
          <Label style={{ marginLeft: 16, marginBottom: 8 }}>Display</Label>
          <View
            style={{
              backgroundColor: theme.colors.surface,
              borderRadius: 12,
              overflow: 'hidden',
            }}
          >
            <View style={{ paddingHorizontal: theme.spacing.md, paddingTop: 14, paddingBottom: 14 }}>
              <Label style={{ marginBottom: 10 }}>Font</Label>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {FONT_FAMILY_OPTIONS.map(({ value, label }) => {
                  const selected = theme.fontFamilyPreference === value;
                  return (
                    <PressableScale
                      key={value}
                      onPress={() => theme.setFontFamilyPreference(value)}
                      scaleTo={0.96}
                      style={{ flexBasis: '47%', flexGrow: 1 }}
                    >
                      <View
                        style={{
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingVertical: 10,
                          paddingHorizontal: 8,
                          borderRadius: 10,
                          backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceMuted,
                        }}
                      >
                        <Body
                          numberOfLines={1}
                          style={{
                            fontFamily: fontFamilies[value].sansSemiBold,
                            fontSize: theme.fontSize.sm,
                            color: selected ? theme.colors.onPrimary : theme.colors.text,
                          }}
                        >
                          {label}
                        </Body>
                      </View>
                    </PressableScale>
                  );
                })}
              </View>
            </View>
            <View
              style={{
                height: HAIRLINE,
                backgroundColor: theme.colors.border,
                marginLeft: theme.spacing.md,
              }}
            />
            <View style={{ paddingHorizontal: theme.spacing.md, paddingTop: 12, paddingBottom: 14 }}>
              <Label style={{ marginBottom: 10 }}>Font size</Label>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {FONT_OPTIONS.map(({ value, label }) => {
                  const selected = theme.fontSizePreference === value;
                  return (
                    <PressableScale
                      key={value}
                      onPress={() => theme.setFontSizePreference(value)}
                      scaleTo={0.96}
                      style={{ flex: 1 }}
                    >
                      <View
                        style={{
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingVertical: 10,
                          borderRadius: 10,
                          backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceMuted,
                        }}
                      >
                        <Body
                          style={{
                            fontFamily: theme.fontFamily.sansSemiBold,
                            fontSize: value === 'small' ? 13 : value === 'large' ? 20 : 16,
                            color: selected ? theme.colors.onPrimary : theme.colors.text,
                          }}
                        >
                          {label}
                        </Body>
                      </View>
                    </PressableScale>
                  );
                })}
              </View>
            </View>
          </View>
        </AdaptiveContent>
      </ScrollView>
    </SafeAreaView>
  );
}
