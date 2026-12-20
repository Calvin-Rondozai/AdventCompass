import React from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { BarChart2, Bell, ChevronRight, FileText, HeartPulse, Moon, Monitor, ShieldCheck, Sun } from '@/components/ui/Icon';

import { FontSizePreference, ThemePreference, useTheme } from '@/theme/ThemeProvider';
import { AdaptiveContent } from '@/components/ui/AdaptiveContent';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label } from '@/components/ui/Typography';

const THEME_OPTIONS: { value: ThemePreference; label: string; Icon: typeof Sun }[] = [
  { value: 'system', label: 'System', Icon: Monitor },
  { value: 'light', label: 'Light', Icon: Sun },
  { value: 'dark', label: 'Dark', Icon: Moon },
];

const FONT_OPTIONS: { value: FontSizePreference; label: string }[] = [
  { value: 'small', label: 'S' },
  { value: 'medium', label: 'M' },
  { value: 'large', label: 'L' },
];

function Group({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View
      style={{
        backgroundColor: theme.colors.surface,
        borderRadius: 12,
        overflow: 'hidden',
      }}
    >
      {children}
    </View>
  );
}

function GroupRow({
  children,
  last,
  onPress,
}: {
  children: React.ReactNode;
  last?: boolean;
  onPress?: () => void;
}) {
  const theme = useTheme();
  const inner = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: theme.spacing.md,
        paddingVertical: 14,
        borderBottomWidth: last ? 0 : StyleSheetHairline,
        borderBottomColor: theme.colors.border,
      }}
    >
      {children}
    </View>
  );
  if (!onPress) return inner;
  return (
    <PressableScale onPress={onPress} scaleTo={0.99}>
      {inner}
    </PressableScale>
  );
}

const StyleSheetHairline = 0.5;

export default function SettingsScreen() {
  const theme = useTheme();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}>
        <AdaptiveContent>
        <Label style={{ marginLeft: 16, marginBottom: 8 }}>Display</Label>
        <Group>
          <View style={{ paddingHorizontal: theme.spacing.md, paddingTop: 14, paddingBottom: 10 }}>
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
              height: StyleSheetHairline,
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
        </Group>

        <Label style={{ marginLeft: 16, marginBottom: 8, marginTop: 22 }}>Notifications</Label>
        <Group>
          <GroupRow last onPress={() => router.push('/more/notifications')}>
            <Bell size={22} color={theme.colors.primary} strokeWidth={1.75} />
            <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
              <Body>Reminders</Body>
            </View>
            <ChevronRight size={16} color={theme.colors.textFaint} />
          </GroupRow>
        </Group>

        <Label style={{ marginLeft: 16, marginBottom: 8, marginTop: 22 }}>Health</Label>
        <Group>
          <GroupRow last onPress={() => router.push('/more/health')}>
            <HeartPulse size={22} color={theme.colors.primary} strokeWidth={1.75} />
            <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
              <Body>Health & Wellness</Body>
            </View>
            <ChevronRight size={16} color={theme.colors.textFaint} />
          </GroupRow>
        </Group>

        <Label style={{ marginLeft: 16, marginBottom: 8, marginTop: 22 }}>Report</Label>
        <Group>
          <GroupRow last onPress={() => router.push('/more/report')}>
            <BarChart2 size={22} color={theme.colors.primary} strokeWidth={1.75} />
            <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
              <Body>Progress Report</Body>
            </View>
            <ChevronRight size={16} color={theme.colors.textFaint} />
          </GroupRow>
        </Group>

        <Label style={{ marginLeft: 16, marginBottom: 8, marginTop: 22 }}>Legal</Label>
        <Group>
          <GroupRow onPress={() => router.push('/more/privacy-policy')}>
            <ShieldCheck size={22} color={theme.colors.primary} strokeWidth={1.75} />
            <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
              <Body>Privacy Policy</Body>
            </View>
            <ChevronRight size={16} color={theme.colors.textFaint} />
          </GroupRow>
          <GroupRow last onPress={() => router.push('/more/terms-of-use')}>
            <FileText size={22} color={theme.colors.primary} strokeWidth={1.75} />
            <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
              <Body>Terms of Use</Body>
            </View>
            <ChevronRight size={16} color={theme.colors.textFaint} />
          </GroupRow>
        </Group>
        </AdaptiveContent>
      </ScrollView>
    </SafeAreaView>
  );
}
