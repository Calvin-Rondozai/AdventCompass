import React, { useMemo } from 'react';
import { SectionList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ChevronRight } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { BIBLE_BOOKS } from '@/database/bibleBooks';
import { volumeCodeForBook } from '@/database/sdaCommentary';
import { useHeaderSearch } from '@/components/navigation/useHeaderSearch';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label } from '@/components/ui/Typography';

export default function CommentaryBookListScreen() {
  const theme = useTheme();
  const query = useHeaderSearch('Search books');

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const available = BIBLE_BOOKS.filter((b) => volumeCodeForBook(b.name)).filter((b) =>
      q ? b.name.toLowerCase().includes(q) : true
    );
    return [
      { title: 'Old Testament', data: available.filter((b) => b.testament === 'old') },
      { title: 'New Testament', data: available.filter((b) => b.testament === 'new') },
    ].filter((s) => s.data.length > 0);
  }, [query]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.name}
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}
        ListEmptyComponent={
          <Body style={{ color: theme.colors.textMuted, textAlign: 'center', marginTop: theme.spacing.lg }}>
            No books match "{query}".
          </Body>
        }
        renderSectionHeader={({ section }) => (
          <Label style={{ marginTop: theme.spacing.md, marginBottom: theme.spacing.sm }}>{section.title}</Label>
        )}
        renderItem={({ item, index, section }) => (
          <PressableScale
            onPress={() => router.push({ pathname: '/more/commentary/[book]', params: { book: item.name } })}
            scaleTo={0.99}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: theme.spacing.sm + 2,
                borderBottomWidth: index === section.data.length - 1 ? 0 : 1,
                borderBottomColor: theme.colors.border,
              }}
            >
              <Body style={{ flex: 1 }}>{item.name}</Body>
              <ChevronRight size={16} color={theme.colors.textFaint} />
            </View>
          </PressableScale>
        )}
        stickySectionHeadersEnabled={false}
      />
    </SafeAreaView>
  );
}
