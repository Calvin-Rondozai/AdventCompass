import React, { useMemo } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { BookMarked, ChevronRight, Download } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { EGW_BOOK_LIST } from '@/database/egwBooks';
import { useAssetDownloads } from '@/hooks/useAssetDownloads';
import { useHeaderSearch } from '@/components/navigation/useHeaderSearch';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body } from '@/components/ui/Typography';

export default function EgwBookListScreen() {
  const theme = useTheme();
  const query = useHeaderSearch('Search books');
  const assets = useAssetDownloads();

  const books = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return EGW_BOOK_LIST;
    return EGW_BOOK_LIST.filter((b) => b.title.toLowerCase().includes(q));
  }, [query]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <FlatList
        data={books}
        keyExtractor={(item) => item.code}
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}
        ListEmptyComponent={
          <Body style={{ color: theme.colors.textMuted, textAlign: 'center', marginTop: theme.spacing.lg }}>
            No books match "{query}".
          </Body>
        }
        renderItem={({ item, index }) => {
          const ready = !assets.hydrated || assets.isEgwReady(item.code);
          const busy = assets.isQueued(`egw:${item.code}`) || assets.current?.id === `egw:${item.code}`;
          const percent = assets.progressFor(`egw:${item.code}`);
          return (
            <PressableScale
              onPress={() => {
                if (!ready) {
                  assets.enqueueEgwBook(item.code);
                  return;
                }
                router.push({ pathname: '/more/egw/[code]', params: { code: item.code } });
              }}
              scaleTo={0.99}
            >
              <View
                style={{
                  paddingVertical: theme.spacing.md,
                  borderBottomWidth: index === books.length - 1 ? 0 : 1,
                  borderBottomColor: theme.colors.border,
                  opacity: ready ? 1 : 0.45,
                  gap: theme.spacing.xs,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <BookMarked size={22} color={theme.colors.primary} strokeWidth={1.75} />
                  <Body style={{ flex: 1, marginLeft: theme.spacing.sm }}>{item.title}</Body>
                  {busy ? (
                    <Body
                      style={{
                        color: theme.colors.primary,
                        fontFamily: theme.fontFamily.sansSemiBold,
                        fontSize: theme.fontSize.xs,
                        minWidth: 42,
                        textAlign: 'right',
                      }}
                    >
                      {percent === null ? 'Queued' : `${percent}%`}
                    </Body>
                  ) : null}
                  {!ready && !busy ? (
                    <Download size={16} color={theme.colors.primary} strokeWidth={2} />
                  ) : null}
                  {ready ? <ChevronRight size={16} color={theme.colors.textFaint} /> : null}
                </View>
                {!ready && busy && percent !== null ? (
                  <ProgressBar
                    progress={percent / 100}
                    color={theme.colors.primary}
                    trackColor={theme.colors.border}
                    height={3}
                  />
                ) : null}
              </View>
            </PressableScale>
          );
        }}
      />
    </SafeAreaView>
  );
}
