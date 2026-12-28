import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronDown, ChevronUp, HandCoins } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { getVerseRange, Verse } from '@/database/bible';
import { formatOffertoryRef, getOffertoryReferenceOfDay, OFFERTORY_REFERENCES, OffertoryReference } from '@/database/offertory';
import { getLocalizedBookName } from '@/database/bookNames';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label, ScriptureQuote } from '@/components/ui/Typography';

export default function OffertoryReadingScreen() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const { translation } = useBibleTranslation();
  const todayRef = useMemo(() => getOffertoryReferenceOfDay(), []);
  const [expandedKey, setExpandedKey] = useState<string | null>(() => formatOffertoryRef(todayRef));
  const [versesKey, setVersesKey] = useState<string | null>(null);
  const [verses, setVerses] = useState<Verse[]>([]);

  const expandedRef = useMemo<OffertoryReference | null>(
    () => OFFERTORY_REFERENCES.find((ref) => formatOffertoryRef(ref) === expandedKey) ?? null,
    [expandedKey]
  );

  useEffect(() => {
    if (!expandedRef || !expandedKey) return;
    let cancelled = false;
    // Pass a concrete end verse: expo-sqlite rejects `undefined` bind params, which
    // previously threw for every single-verse reading and left it stuck on "Loading…".
    getVerseRange(
      db,
      translation,
      expandedRef.book,
      expandedRef.chapter,
      expandedRef.verseStart,
      expandedRef.verseEnd ?? expandedRef.verseStart
    )
      .then((result) => {
        if (cancelled) return;
        setVerses(result);
        setVersesKey(expandedKey);
      })
      .catch(() => {
        if (cancelled) return;
        setVerses([]);
        setVersesKey(expandedKey);
      });
    return () => {
      cancelled = true;
    };
  }, [db, translation, expandedRef, expandedKey]);

  const toggle = (ref: OffertoryReference) => {
    const key = formatOffertoryRef(ref);
    setExpandedKey((current) => (current === key ? null : key));
  };

  // Build the accordion as flat ScrollView children so the expanded card's header can
  // be a sticky header: tapping a verse expands its card, and that header stays pinned
  // to the top while the rest of the reading and list scroll underneath it.
  const children: React.ReactNode[] = [];
  const stickyIndices: number[] = [];

  OFFERTORY_REFERENCES.forEach((ref, index) => {
    const key = formatOffertoryRef(ref);
    const isExpanded = expandedKey === key;
    const isToday = key === formatOffertoryRef(todayRef);
    const headerIndex = children.length;
    if (isExpanded) stickyIndices.push(headerIndex);

    children.push(
      <PressableScale key={`${key}-header`} onPress={() => toggle(ref)} scaleTo={0.995}>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderColor: isExpanded ? theme.colors.primary : theme.colors.border,
            borderTopLeftRadius: theme.radius.md,
            borderTopRightRadius: theme.radius.md,
            borderBottomLeftRadius: isExpanded ? 0 : theme.radius.md,
            borderBottomRightRadius: isExpanded ? 0 : theme.radius.md,
            padding: theme.spacing.md,
            marginTop: index === 0 ? 0 : theme.spacing.sm,
          }}
        >
          <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold, minWidth: 24 }}>
            {index + 1}.
          </Body>
          <Body style={{ flex: 1, fontFamily: theme.fontFamily.sansSemiBold }}>
            {getLocalizedBookName(translation, ref.book)} {ref.chapter}:{ref.verseStart}
            {ref.verseEnd ? `-${ref.verseEnd}` : ''}
          </Body>
          {isToday ? (
            <Label style={{ color: theme.colors.accent, fontSize: 10 }}>Today</Label>
          ) : null}
          {isExpanded ? (
            <ChevronUp size={18} color={theme.colors.primary} />
          ) : (
            <ChevronDown size={18} color={theme.colors.textFaint} />
          )}
        </View>
      </PressableScale>
    );

    if (isExpanded) {
      const loaded = versesKey === key;
      children.push(
        <View
          key={`${key}-body`}
          style={{
            backgroundColor: theme.colors.surface,
            borderWidth: 1,
            borderTopWidth: 0,
            borderColor: theme.colors.primary,
            borderBottomLeftRadius: theme.radius.md,
            borderBottomRightRadius: theme.radius.md,
            paddingHorizontal: theme.spacing.md,
            paddingTop: theme.spacing.sm,
            paddingBottom: theme.spacing.md,
          }}
        >
          {loaded ? (
            verses.length > 0 ? (
              <ScriptureQuote style={{ fontSize: theme.fontSize.md, lineHeight: theme.lineHeight.md }}>
                “{verses.map((v, i) => (
                  <Body key={v.id} style={{ fontFamily: theme.fontFamily.serifRegular, fontSize: theme.fontSize.md, lineHeight: theme.lineHeight.md }}>
                    <Body style={{ fontFamily: theme.fontFamily.sansSemiBold, color: theme.colors.primary }}>{v.verse}. </Body>
                    {v.text}{i < verses.length - 1 ? ' ' : ''}
                  </Body>
                ))}”
              </ScriptureQuote>
            ) : (
              <Body style={{ color: theme.colors.textMuted }}>
                This passage isn’t available in the current Bible translation.
              </Body>
            )
          ) : (
            <Body style={{ color: theme.colors.textMuted }}>Loading…</Body>
          )}

          {ref.comment ? (
            <Body style={{ color: theme.colors.textMuted, marginTop: theme.spacing.sm, fontStyle: 'italic' }}>
              {ref.comment}
            </Body>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: theme.spacing.md, marginBottom: theme.spacing.xs }}>
            <HandCoins size={14} color={theme.colors.accent} strokeWidth={2} />
            <Label style={{ color: theme.colors.accent }}>Talking points</Label>
          </View>
          {ref.talkPoints.map((point) => (
            <View key={point} style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
              <Body style={{ color: theme.colors.accent, fontFamily: theme.fontFamily.sansSemiBold }}>•</Body>
              <Body style={{ flex: 1, fontSize: theme.fontSize.sm, lineHeight: theme.lineHeight.sm }}>{point}</Body>
            </View>
          ))}
        </View>
      );
    }
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <ScrollView
        style={{ flex: 1 }}
        stickyHeaderIndices={stickyIndices}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.lg,
          paddingBottom: theme.spacing.xxl,
        }}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
