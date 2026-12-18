import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSQLiteContext } from 'expo-sqlite';
import { HandCoins } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { getVerseRange, Verse } from '@/database/bible';
import { formatOffertoryRef, getOffertoryReferenceOfDay, OFFERTORY_REFERENCES, OffertoryReference } from '@/database/offertory';
import { getLocalizedBookName } from '@/database/bookNames';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';
import { AnimatedCard } from '@/components/ui/AnimatedCard';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label, ScriptureQuote } from '@/components/ui/Typography';

export default function OffertoryReadingScreen() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const { translation } = useBibleTranslation();
  const [selected, setSelected] = useState<OffertoryReference>(() => getOffertoryReferenceOfDay());
  const [verses, setVerses] = useState<Verse[]>([]);

  const load = useCallback(
    (ref: OffertoryReference) => {
      getVerseRange(db, translation, ref.book, ref.chapter, ref.verseStart, ref.verseEnd).then(setVerses);
    },
    [db, translation]
  );

  useEffect(() => {
    load(selected);
  }, [load, selected]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}>
        <AnimatedCard>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: theme.spacing.sm }}>
            <HandCoins size={16} color={theme.colors.accent} strokeWidth={2} />
            <Label style={{ color: theme.colors.accent }}>Offertory Reading</Label>
          </View>
          <ScrollView
            nestedScrollEnabled
            style={{ maxHeight: 168 }}
            showsVerticalScrollIndicator
          >
            {verses.length > 0 ? (
              <ScriptureQuote>
                “
                {verses.map((v) => (
                  <Body key={v.id} style={{ fontFamily: theme.fontFamily.serifRegular, fontSize: theme.fontSize.lg, lineHeight: theme.lineHeight.xl }}>
                    <Body style={{ fontFamily: theme.fontFamily.sansSemiBold, color: theme.colors.primary, fontSize: theme.fontSize.lg }}>
                      {v.verse}.{' '}
                    </Body>
                    {v.text}{' '}
                  </Body>
                ))}
                ”
              </ScriptureQuote>
            ) : (
              <Body style={{ color: theme.colors.textMuted }}>Loading…</Body>
            )}
          </ScrollView>
          <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold, marginTop: theme.spacing.sm }}>
            {getLocalizedBookName(translation, selected.book)} {selected.chapter}:{selected.verseStart}
            {selected.verseEnd ? `-${selected.verseEnd}` : ''}
          </Body>
          <Label style={{ marginTop: theme.spacing.md, marginBottom: theme.spacing.xs }}>Talking points</Label>
          {selected.talkPoints.map((point) => (
            <View key={point} style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
              <Body style={{ color: theme.colors.accent, fontFamily: theme.fontFamily.sansSemiBold }}>•</Body>
              <Body style={{ flex: 1, fontSize: theme.fontSize.sm, lineHeight: theme.lineHeight.sm }}>{point}</Body>
            </View>
          ))}
        </AnimatedCard>
      </View>

      <Label style={{ marginHorizontal: theme.spacing.lg, marginTop: theme.spacing.md, marginBottom: theme.spacing.sm }}>
        All Readings
      </Label>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: theme.spacing.lg,
          gap: theme.spacing.sm,
          paddingBottom: theme.spacing.xxl,
        }}
      >
        {OFFERTORY_REFERENCES.map((ref, index) => {
          const isSelected = formatOffertoryRef(ref) === formatOffertoryRef(selected);
          return (
            <PressableScale key={formatOffertoryRef(ref)} onPress={() => setSelected(ref)} scaleTo={0.99}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: theme.spacing.sm,
                  backgroundColor: theme.colors.surface,
                  borderRadius: theme.radius.md,
                  borderWidth: 1,
                  borderColor: isSelected ? theme.colors.primary : theme.colors.border,
                  padding: theme.spacing.md,
                }}
              >
                <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold, minWidth: 24 }}>
                  {index + 1}.
                </Body>
                <Body style={{ flex: 1, fontFamily: theme.fontFamily.sansSemiBold }}>
                  {getLocalizedBookName(translation, ref.book)} {ref.chapter}:{ref.verseStart}
                  {ref.verseEnd ? `-${ref.verseEnd}` : ''}
                </Body>
              </View>
            </PressableScale>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
