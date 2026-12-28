import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight, Download } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { EGW_BOOK_LIST, EgwBook, getEgwBook } from '@/database/egwBooks';
import { useAssetDownloads } from '@/hooks/useAssetDownloads';
import { enqueueEgwBook } from '@/services/assetDownloads';
import { useHeaderSearch } from '@/components/navigation/useHeaderSearch';
import { PageLoader } from '@/components/ui/PageLoader';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Body, Label } from '@/components/ui/Typography';

export default function EgwChapterListScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const db = useSQLiteContext();
  const { code } = useLocalSearchParams<{ code: string }>();
  const [book, setBook] = useState<EgwBook | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState(false);
  const query = useHeaderSearch('Search chapters');
  const [retryToken, setRetryToken] = useState(0);
  const assets = useAssetDownloads();
  const ready = !assets.hydrated || assets.isEgwReady(code ?? '');
  const busy = assets.isQueued(`egw:${code}`) || assets.current?.id === `egw:${code}`;
  const percent = assets.progressFor(`egw:${code}`);
  const title = EGW_BOOK_LIST.find((b) => b.code === code)?.title ?? '';

  useEffect(() => {
    if (!code || !assets.hydrated || ready) return;
    enqueueEgwBook(code);
  }, [code, ready, assets.hydrated]);

  useEffect(() => {
    let cancelled = false;
    setBook(undefined);
    setFailed(false);
    setMissing(false);
    getEgwBook(db, code ?? '')
      .then((b) => {
        if (cancelled) return;
        if (b) setBook(b);
        else setMissing(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [db, code, retryToken, ready]);

  const chapters = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || !book) return book?.chapters ?? [];
    return book.chapters.filter((c) => c.title.toLowerCase().includes(q));
  }, [book, query]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: book?.title ?? title });
  }, [navigation, book, title]);

  if (failed) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg }}>
        <Body style={{ color: theme.colors.textMuted, textAlign: 'center', marginBottom: theme.spacing.md }}>
          This book couldn't be loaded.
        </Body>
        <PressableScale onPress={() => setRetryToken((n) => n + 1)}>
          <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold }}>Try again</Body>
        </PressableScale>
      </SafeAreaView>
    );
  }

  if (missing && !book) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg }}>
        <Body style={{ color: theme.colors.textMuted, textAlign: 'center', marginBottom: theme.spacing.md }}>
          {busy
            ? `Downloading this book for offline reading… ${percent === null ? '' : `${percent}%`}`
            : 'This book is not on your device yet.'}
        </Body>
        {busy ? (
          <View style={{ width: '72%', maxWidth: 260 }}>
            <ProgressBar
              progress={percent === null ? 0 : percent / 100}
              color={theme.colors.primary}
              trackColor={theme.colors.border}
              height={6}
            />
          </View>
        ) : (
          <PressableScale
            onPress={() => {
              if (code) assets.enqueueEgwBook(code);
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}
          >
            <Download size={18} color={theme.colors.primary} strokeWidth={2} />
            <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold }}>Download</Body>
          </PressableScale>
        )}
      </SafeAreaView>
    );
  }

  if (!book) return <PageLoader />;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <FlatList
        data={chapters}
        keyExtractor={(item) => String(item.number)}
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}
        ListEmptyComponent={
          <Body style={{ color: theme.colors.textMuted, textAlign: 'center', marginTop: theme.spacing.lg }}>
            No chapters match "{query}".
          </Body>
        }
        renderItem={({ item, index }) => (
          <PressableScale
            onPress={() =>
              router.push({ pathname: '/more/egw/[code]/[number]', params: { code: code ?? '', number: String(item.number) } })
            }
            scaleTo={0.99}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: theme.spacing.sm + 2,
                borderBottomWidth: index === chapters.length - 1 ? 0 : 1,
                borderBottomColor: theme.colors.border,
              }}
            >
              <Label style={{ width: 28 }}>{item.number}</Label>
              <Body style={{ flex: 1 }}>{item.title}</Body>
              <ChevronRight size={16} color={theme.colors.textFaint} />
            </View>
          </PressableScale>
        )}
      />
    </SafeAreaView>
  );
}
