import React, { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { BookMarked, BookOpen, ChevronLeft, ChevronRight, HeartHandshake, Moon, Sunrise } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { goBackFromMore } from '@/utils/moreNavigation';
import { getDevotionalOfDay, getPromptOfDay, MORNING_PROMPTS, EVENING_PROMPTS } from '@/database/devotionals';
import { parseReference } from '@/database/bibleBooks';
import { getVerseRange } from '@/database/bible';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';
import { AnimatedCard } from '@/components/ui/AnimatedCard';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Heading, Label, ScriptureQuote } from '@/components/ui/Typography';

function SectionHeading({
  Icon,
  color,
  children,
}: {
  Icon: typeof BookOpen;
  color: string;
  children: string;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
      <Icon size={20} color={color} strokeWidth={1.75} />
      <Label style={{ color }}>{children}</Label>
    </View>
  );
}

export default function DevotionsScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const db = useSQLiteContext();
  const { translation } = useBibleTranslation();
  const devotional = getDevotionalOfDay();
  const morningPrompt = getPromptOfDay(MORNING_PROMPTS);
  const eveningPrompt = getPromptOfDay(EVENING_PROMPTS);
  const parsedRef = useMemo(() => parseReference(devotional.reference), [devotional.reference]);
  const [verseText, setVerseText] = useState('');

  useEffect(() => {
    if (!parsedRef) {
      setVerseText('');
      return;
    }
    let cancelled = false;
    getVerseRange(db, translation, parsedRef.book, parsedRef.chapter, parsedRef.verse ?? 1, parsedRef.verse ?? 1)
      .then((verses) => {
        if (!cancelled) setVerseText(verses.map((v) => v.text).join(' ').trim());
      })
      .catch(() => {
        if (!cancelled) setVerseText('');
      });
    return () => {
      cancelled = true;
    };
  }, [db, translation, parsedRef]);

  const goBack = useCallback(() => {
    goBackFromMore(navigation);
  }, [navigation]);

  // Reached both from the More menu (which has this screen underneath in its own
  // stack) and directly from the Home tab's teaser card (a cross-tab push, which
  // lands here with no screen beneath it in the More stack) — the default back
  // button only covers the first case, so provide one explicitly for both. The
  // hardware back button is wired to the same goBack() so it always matches the arrow.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => sub.remove();
  }, [goBack]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <PressableScale onPress={goBack} style={{ paddingVertical: theme.spacing.xs, paddingRight: theme.spacing.sm }}>
          <ChevronLeft size={28} color={theme.colors.primary} />
        </PressableScale>
      ),
    });
  }, [navigation, theme, goBack]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.md, paddingBottom: theme.spacing.xxl }}>
        <Heading>{devotional.title}</Heading>
        <Label style={{ color: theme.colors.accent, marginTop: -theme.spacing.sm }}>Today's Devotional</Label>

        <AnimatedCard>
          <SectionHeading Icon={BookOpen} color={theme.colors.primary}>
            Scripture
          </SectionHeading>
          {verseText ? (
            <ScriptureQuote style={{ fontSize: theme.fontSize.md, marginBottom: theme.spacing.sm }}>
              “{verseText}”
            </ScriptureQuote>
          ) : null}
          <PressableScale
            disabled={!parsedRef}
            onPress={() =>
              parsedRef &&
              router.push({
                pathname: '/bible/[book]/[chapter]',
                params: {
                  book: parsedRef.book,
                  chapter: String(parsedRef.chapter),
                  ...(parsedRef.verse ? { verse: String(parsedRef.verse) } : {}),
                },
              })
            }
            scaleTo={0.97}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
              <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold }}>
                {devotional.reference}
              </Body>
              {parsedRef ? <ChevronRight size={14} color={theme.colors.primary} /> : null}
            </View>
          </PressableScale>
        </AnimatedCard>

        <AnimatedCard delay={50}>
          <SectionHeading Icon={BookMarked} color={theme.colors.accent}>
            Explanation
          </SectionHeading>
          <Body style={{ marginBottom: theme.spacing.md }}>{devotional.body}</Body>
          <Body>{devotional.reflection}</Body>
        </AnimatedCard>

        <AnimatedCard delay={90}>
          <SectionHeading Icon={HeartHandshake} color={theme.colors.primary}>
            Prayer Points
          </SectionHeading>
          {devotional.prayerPoints.map((point, i) => (
            <View
              key={i}
              style={{ marginBottom: i < devotional.prayerPoints.length - 1 ? theme.spacing.md : 0 }}
            >
              <Body style={{ fontFamily: theme.fontFamily.sansSemiBold, marginBottom: 4 }}>{i + 1}.</Body>
              <Body>{point}</Body>
            </View>
          ))}
        </AnimatedCard>

        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <AnimatedCard delay={120} style={{ flex: 1 }}>
            <Sunrise size={18} color={theme.colors.accent} strokeWidth={1.75} />
            <Label style={{ marginTop: theme.spacing.sm, marginBottom: 4 }}>Morning</Label>
            <Body style={{ fontSize: theme.fontSize.sm }}>{morningPrompt}</Body>
          </AnimatedCard>
          <AnimatedCard delay={180} style={{ flex: 1 }}>
            <Moon size={18} color={theme.colors.primary} strokeWidth={1.75} />
            <Label style={{ marginTop: theme.spacing.sm, marginBottom: 4 }}>Evening</Label>
            <Body style={{ fontSize: theme.fontSize.sm }}>{eveningPrompt}</Body>
          </AnimatedCard>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
