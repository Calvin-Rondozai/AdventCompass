import React, { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarChart2, BookMarked, BookOpen, Droplets, Plus } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { AdaptiveContent } from '@/components/ui/AdaptiveContent';
import { PressableScale } from '@/components/ui/PressableScale';
import { showAlert } from '@/components/ui/AppAlert';
import { Body, Label } from '@/components/ui/Typography';
import { pinHomeWidget, type HomeWidgetName } from '@/services/widgetPin';

const WIDGETS: {
  name: HomeWidgetName;
  title: string;
  description: string;
  Icon: typeof Droplets;
}[] = [
  {
    name: 'VerseOfTheDay',
    title: 'Verse of the Day',
    description: 'Today\'s verse on a picture background with its reference.',
    Icon: BookOpen,
  },
  {
    name: 'SabbathSchool',
    title: 'Sabbath School',
    description: 'This week\'s Sabbath School lesson title on a picture background.',
    Icon: BookMarked,
  },
  {
    name: 'WaterTank',
    title: 'Water Tank',
    description: 'Track today\'s water intake on your home screen with a one-tap + cup button.',
    Icon: Droplets,
  },
  {
    name: 'WeeklyProgress',
    title: 'Weekly Progress',
    description: 'See this week\'s Bible study, prayer, workout and water habits at a glance.',
    Icon: BarChart2,
  },
];

export default function WidgetsScreen() {
  const theme = useTheme();
  const [busy, setBusy] = useState<HomeWidgetName | null>(null);

  const handleAdd = async (name: HomeWidgetName) => {
    if (busy) return;
    setBusy(name);
    try {
      const accepted = await pinHomeWidget(name);
      if (!accepted) {
        showAlert(
          'Add widget',
          'Your launcher does not support adding widgets from inside an app. Long-press an empty area on your home screen, tap Widgets, then choose AdventCompass.'
        );
      }
    } catch (error) {
      console.error('Failed to add widget', error);
    } finally {
      setBusy(null);
    }
  };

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
          <Label style={{ marginLeft: 4, marginBottom: 8 }}>Home Screen Widgets</Label>
          <Body style={{ marginLeft: 4, marginBottom: theme.spacing.md, color: theme.colors.textMuted }}>
            {Platform.OS === 'android'
              ? 'Add a widget to your phone\'s home screen.'
              : 'Home screen widgets are available on Android.'}
          </Body>

          <View style={{ gap: theme.spacing.md }}>
            {WIDGETS.map(({ name, title, description, Icon }) => (
              <View
                key={name}
                style={{
                  backgroundColor: theme.colors.surface,
                  borderRadius: 14,
                  padding: theme.spacing.md,
                  borderWidth: 0.5,
                  borderColor: theme.colors.border,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      backgroundColor: theme.colors.primarySoft ?? theme.colors.surfaceMuted,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Icon size={22} color={theme.colors.primary} strokeWidth={1.75} />
                  </View>
                  <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
                    <Body style={{ fontFamily: theme.fontFamily.sansSemiBold }}>{title}</Body>
                  </View>
                </View>
                <Body style={{ marginTop: theme.spacing.sm, color: theme.colors.textMuted, fontSize: theme.fontSize.sm }}>
                  {description}
                </Body>
                <PressableScale
                  onPress={() => handleAdd(name)}
                  disabled={Platform.OS !== 'android' || busy !== null}
                  scaleTo={0.98}
                  style={{ marginTop: theme.spacing.md }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      paddingVertical: 11,
                      borderRadius: 10,
                      backgroundColor: theme.colors.primary,
                      opacity: Platform.OS !== 'android' || busy !== null ? 0.65 : 1,
                    }}
                  >
                    {busy === name ? (
                      <ActivityIndicator size="small" color={theme.colors.onPrimary} />
                    ) : (
                      <Plus size={18} color={theme.colors.onPrimary} strokeWidth={2.2} />
                    )}
                    <Body style={{ color: theme.colors.onPrimary, fontFamily: theme.fontFamily.sansSemiBold }}>
                      Add to Home Screen
                    </Body>
                  </View>
                </PressableScale>
              </View>
            ))}
          </View>
        </AdaptiveContent>
      </ScrollView>
    </SafeAreaView>
  );
}
