import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { useTheme } from '@/theme/ThemeProvider';
import { TOPICS, TopicalVerseRef } from '@/database/topicalVerses';
import { getVerseRange } from '@/database/bible';
import { getLocalizedBookName } from '@/database/bookNames';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label } from '@/components/ui/Typography';

type Resolved = TopicalVerseRef & { text: string };

export default function TopicalVerseListScreen() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const params = useLocalSearchParams<{ topic?: string | string[] }>();
  const rawTopic = Array.isArray(params.topic) ? params.topic[0] : params.topic;
  let decodedTopic = rawTopic ?? '';
  try {
    decodedTopic = decodeURIComponent(decodedTopic);
  } catch {
    // Keep the raw value if it was not valid percent-encoding.
  }
  const topicKey = decodedTopic;
  const { translation } = useBibleTranslation();
  const topic = useMemo(
    () => TOPICS.find((t) => t.key === topicKey || t.label.toLowerCase() === topicKey.toLowerCase()),
    [topicKey]
  );
  const [resolved, setResolved] = useState<Resolved[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useLayoutEffect(() => {
    navigation.setOptions({ title: topic?.label ?? 'Topical Verses' });
  }, [navigation, topic]);

  useEffect(() => {
    let cancelled = false;
    if (!topic) {
      setResolved([]);
      setLoading(false);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    Promise.all(
      topic.verses.map(async (ref) => {
        try {
          const verses = await getVerseRange(
            db,
            translation,
            ref.book,
            ref.chapter,
            ref.verseStart,
            ref.verseEnd
          );
          return { ...ref, text: verses.map((v) => v.text).join(' ').trim() };
        } catch {
          return { ...ref, text: '' };
        }
      })
    )
      .then((results) => {
        if (cancelled) return;
        setResolved(results);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setResolved([]);
        setError('These verses could not be loaded. Please try again.');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [db, translation, topic, reloadToken]);

  if (!topic) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg }}>
          <Body style={{ color: theme.colors.textMuted, textAlign: 'center', marginBottom: theme.spacing.md }}>
            This topic could not be found.
          </Body>
          <PressableScale onPress={() => router.replace('/more/topical-verses')} scaleTo={0.97}>
            <View
              style={{
                backgroundColor: theme.colors.primary,
                borderRadius: theme.radius.md,
                paddingVertical: theme.spacing.sm + 2,
                paddingHorizontal: theme.spacing.lg,
              }}
            >
              <Body style={{ color: theme.colors.onPrimary, fontFamily: theme.fontFamily.sansSemiBold }}>
                Browse Topics
              </Body>
            </View>
          </PressableScale>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <FlatList
        data={resolved}
        style={{ flex: 1 }}
        keyExtractor={(item, i) => `${item.book}-${item.chapter}-${item.verseStart}-${i}`}
        contentContainerStyle={{
          padding: theme.spacing.lg,
          paddingBottom: theme.spacing.xxl,
          flexGrow: resolved.length === 0 ? 1 : undefined,
        }}
        ListEmptyComponent={
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: theme.spacing.xl }}>
            {loading ? (
              <ActivityIndicator color={theme.colors.primary} />
            ) : (
              <>
                <Body style={{ color: theme.colors.textMuted, textAlign: 'center' }}>
                  {error ?? 'No verses are available for this topic.'}
                </Body>
                <PressableScale onPress={() => setReloadToken((n) => n + 1)} scaleTo={0.97} style={{ marginTop: theme.spacing.md }}>
                  <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold }}>Reload</Body>
                </PressableScale>
              </>
            )}
          </View>
        }
        renderItem={({ item, index }) => (
          <PressableScale
            onPress={() =>
              router.push({
                pathname: '/bible/[book]/[chapter]',
                params: { book: item.book, chapter: String(item.chapter), verse: String(item.verseStart) },
              })
            }
            scaleTo={0.99}
          >
            <View
              style={{
                paddingVertical: theme.spacing.md,
                borderBottomWidth: index === resolved.length - 1 ? 0 : 1,
                borderBottomColor: theme.colors.border,
              }}
            >
              <Label style={{ color: theme.colors.primary, marginBottom: 4 }}>
                {getLocalizedBookName(translation, item.book)} {item.chapter}:{item.verseStart}
                {item.verseEnd && item.verseEnd !== item.verseStart ? `-${item.verseEnd}` : ''}
              </Label>
              <Body style={{ fontFamily: theme.fontFamily.serifRegular, fontSize: theme.fontSize.md, lineHeight: theme.lineHeight.lg }}>
                {item.text || 'Verse text is not available in this translation.'}
              </Body>
            </View>
          </PressableScale>
        )}
      />
    </SafeAreaView>
  );
}
