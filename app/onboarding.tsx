import React, { useMemo, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { MotiView } from 'moti';
import { BookMarked, BookOpen, Music, Sparkles } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { setKv } from '@/database/kv';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Heading } from '@/components/ui/Typography';

type Page = {
  title: string;
  body: string;
  visual: 'logo' | 'bible' | 'library' | 'ai';
};

const PAGES: Page[] = [
  {
    visual: 'logo',
    title: 'Welcome to AdventCompass',
    body: 'A quiet place for Scripture, the Spirit of Prophecy, and daily Adventist life — designed to feel at home on your phone.',
  },
  {
    visual: 'bible',
    title: 'The Word, already with you',
    body: 'The Shona Bible is on your device from the first open. Other translations fill in quietly in the background, then stay offline.',
  },
  {
    visual: 'library',
    title: 'Open it, and it’s yours',
    body: 'Ellen White’s writings, hymn tunes, and sheet music download the moment you reach for them. After that, they work with no signal.',
  },
  {
    visual: 'ai',
    title: 'Study that connects',
    body: 'Ask Hello C. Follow commentary and cross-references. Everything is built to stay out of your way so the text can lead.',
  },
];

export default function OnboardingScreen() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const [page, setPage] = useState(0);
  const current = PAGES[page];
  const last = page === PAGES.length - 1;

  const finish = async () => {
    await setKv(db, 'onboarding_complete', '1');
    router.replace('/(tabs)');
  };

  const iconWell = useMemo(
    () => ({
      width: 96,
      height: 96,
      borderRadius: 28,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      backgroundColor: theme.colors.primarySoft,
    }),
    [theme.colors.primarySoft]
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <View style={{ flex: 1, paddingHorizontal: 28, paddingTop: 8, paddingBottom: 12 }}>
        <View style={{ minHeight: 44, alignItems: 'flex-end' }}>
          {!last ? (
            <Pressable
              onPress={finish}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Skip onboarding"
              style={{ paddingVertical: 10, paddingHorizontal: 4 }}
            >
              <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansMedium }}>Skip</Body>
            </Pressable>
          ) : (
            <View style={{ height: 44 }} />
          )}
        </View>

        <View style={{ flex: 1, justifyContent: 'center' }}>
          <MotiView
            key={page}
            from={{ opacity: 0, translateY: 16 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: 280 }}
            style={{ alignItems: 'center' }}
          >
            {current.visual === 'logo' ? (
              <View
                style={{
                  width: 120,
                  height: 120,
                  borderRadius: 32,
                  backgroundColor: theme.colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                  ...theme.shadow.card,
                }}
              >
                <Image source={require('@/assets/ico.png')} resizeMode="contain" style={{ width: 92, height: 92 }} />
              </View>
            ) : (
              <View style={iconWell}>
                {current.visual === 'bible' ? (
                  <BookOpen size={40} color={theme.colors.primary} strokeWidth={1.75} />
                ) : null}
                {current.visual === 'library' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <BookMarked size={34} color={theme.colors.primary} strokeWidth={1.75} />
                    <Music size={34} color={theme.colors.primary} strokeWidth={1.75} />
                  </View>
                ) : null}
                {current.visual === 'ai' ? (
                  <Sparkles size={40} color={theme.colors.primary} strokeWidth={1.75} />
                ) : null}
              </View>
            )}

            <Heading
              style={{
                fontSize: theme.fontSize.display,
                lineHeight: theme.lineHeight.display,
                textAlign: 'center',
                marginTop: 36,
                letterSpacing: -0.6,
              }}
            >
              {current.title}
            </Heading>
            <Body
              style={{
                color: theme.colors.textMuted,
                textAlign: 'center',
                marginTop: 14,
                fontSize: theme.fontSize.md,
                lineHeight: 26,
                maxWidth: 340,
              }}
            >
              {current.body}
            </Body>
          </MotiView>
        </View>

        <View style={{ gap: 20, paddingBottom: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8 }}>
            {PAGES.map((_, i) => (
              <View
                key={i}
                style={{
                  width: i === page ? 22 : 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: i === page ? theme.colors.primary : theme.colors.surfaceMuted,
                }}
              />
            ))}
          </View>

          <PressableScale onPress={() => (last ? finish() : setPage(page + 1))} scaleTo={0.98}>
            <View
              style={{
                backgroundColor: theme.colors.primary,
                borderRadius: 16,
                minHeight: 52,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Body
                style={{
                  color: theme.colors.onPrimary,
                  fontFamily: theme.fontFamily.sansSemiBold,
                  fontSize: theme.fontSize.md,
                }}
              >
                {last ? 'Get Started' : 'Continue'}
              </Body>
            </View>
          </PressableScale>
        </View>
      </View>
    </SafeAreaView>
  );
}
