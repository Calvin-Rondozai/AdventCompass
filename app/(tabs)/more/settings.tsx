import React from 'react';
import { Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import {
  BarChart2,
  Bell,
  ChevronRight,
  Grid3x3,
  HeartPulse,
  Monitor,
  Moon,
  Palette,
  Sun,
} from '@/components/ui/Icon';

import { ThemePreference, useTheme } from '@/theme/ThemeProvider';
import { AdaptiveContent } from '@/components/ui/AdaptiveContent';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label } from '@/components/ui/Typography';

const THEME_OPTIONS: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

const HAIRLINE = 0.5;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ marginTop: theme.spacing.lg }}>
      <Label style={{ marginLeft: 16, marginBottom: 8 }}>{title}</Label>
      <View
        style={{
          backgroundColor: theme.colors.surface,
          borderRadius: 12,
          overflow: 'hidden',
        }}
      >
        {children}
      </View>
    </View>
  );
}

function SettingsRow({
  title,
  subtitle,
  Icon,
  onPress,
  last,
}: {
  title: string;
  subtitle?: string;
  Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;
  onPress: () => void;
  last?: boolean;
}) {
  const theme = useTheme();
  return (
    <PressableScale onPress={onPress} scaleTo={0.99}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: theme.spacing.md,
          paddingVertical: 14,
          borderBottomWidth: last ? 0 : HAIRLINE,
          borderBottomColor: theme.colors.border,
        }}
      >
        <Icon size={22} color={theme.colors.primary} strokeWidth={1.75} />
        <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
          <Body style={{ fontFamily: theme.fontFamily.sansMedium }}>{title}</Body>
          {subtitle ? (
            <Body style={{ marginTop: 1, fontSize: theme.fontSize.sm, color: theme.colors.textMuted }}>
              {subtitle}
            </Body>
          ) : null}
        </View>
        <ChevronRight size={16} color={theme.colors.textFaint} />
      </View>
    </PressableScale>
  );
}

export default function SettingsScreen() {
  const theme = useTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.sm,
          paddingBottom: theme.spacing.xxl,
        }}
      >
        <AdaptiveContent>
          <Section title="Display">
            <View style={{ paddingHorizontal: theme.spacing.md, paddingTop: 14, paddingBottom: 14 }}>
              <Label style={{ marginBottom: 10 }}>Theme</Label>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {THEME_OPTIONS.map(({ value, label, Icon }) => {
                  const selected = theme.preference === value;
                  return (
                    <PressableScale key={value} onPress={() => theme.setPreference(value)} scaleTo={0.96} style={{ flex: 1 }}>
                      <View
                        style={{
                          alignItems: 'center',
                          gap: 6,
                          paddingVertical: 10,
                          borderRadius: 10,
                          backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceMuted,
                        }}
                      >
                        <Icon size={18} color={selected ? theme.colors.onPrimary : theme.colors.textMuted} strokeWidth={1.75} />
                        <Body
                          style={{
                            fontSize: theme.fontSize.xs,
                            color: selected ? theme.colors.onPrimary : theme.colors.textMuted,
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
            <SettingsRow
              title="Font & Text Size"
              Icon={Palette}
              last
              onPress={() => router.push('/more/display')}
            />
          </Section>

          <Section title="Notifications">
            <SettingsRow
              title="Reminders"
              Icon={Bell}
              last
              onPress={() => router.push('/more/notifications')}
            />
          </Section>

          <Section title="Others">
            <SettingsRow
              title="Health & Wellness"
              Icon={HeartPulse}
              onPress={() => router.push('/more/health')}
            />
            <SettingsRow
              title="Progress Report"
              Icon={BarChart2}
              last={Platform.OS !== 'android'}
              onPress={() => router.push('/more/report')}
            />
            {Platform.OS === 'android' ? (
              <SettingsRow
                title="Home Screen Widgets"
                Icon={Grid3x3}
                last
                onPress={() => router.push('/more/widgets')}
              />
            ) : null}
          </Section>

          <View
            style={{
              marginTop: 'auto',
              paddingTop: theme.spacing.xxl,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
            }}
          >
            <PressableScale onPress={() => router.push('/more/privacy-policy')} scaleTo={0.96}>
              <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansMedium }}>
                Privacy Policy
              </Body>
            </PressableScale>
            <Body style={{ color: theme.colors.textFaint }}>|</Body>
            <PressableScale onPress={() => router.push('/more/terms-of-use')} scaleTo={0.96}>
              <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansMedium }}>
                Terms Of Use
              </Body>
            </PressableScale>
          </View>
        </AdaptiveContent>
      </ScrollView>
    </SafeAreaView>
  );
}
