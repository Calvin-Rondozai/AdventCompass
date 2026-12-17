import React, { useMemo } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ChevronRight } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { getChildrensSermons } from '@/database/childrensSermons';
import { useHeaderSearch } from '@/components/navigation/useHeaderSearch';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label } from '@/components/ui/Typography';

export default function ChildrensSermonsListScreen() {
  const theme = useTheme();
  const allSermons = getChildrensSermons();
  const query = useHeaderSearch('Search sermons');

  const sermons = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allSermons;
    return allSermons.filter(
      (s) => s.title.toLowerCase().includes(q) || s.theme.toLowerCase().includes(q) || s.scriptureRef.toLowerCase().includes(q)
    );
  }, [allSermons, query]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <FlatList
        data={sermons}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}
        ListEmptyComponent={
          <Body style={{ color: theme.colors.textMuted, textAlign: 'center', marginTop: theme.spacing.lg }}>
            No sermons match "{query}".
          </Body>
        }
        renderItem={({ item, index }) => (
          <PressableScale onPress={() => router.push({ pathname: '/more/childrens-sermons/[id]', params: { id: item.id } })} scaleTo={0.99}>
            <View
              style={{
                paddingVertical: theme.spacing.sm + 2,
                borderBottomWidth: index === sermons.length - 1 ? 0 : 1,
                borderBottomColor: theme.colors.border,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Body style={{ flex: 1, fontFamily: theme.fontFamily.sansSemiBold }} numberOfLines={1}>
                  {item.title}
                </Body>
                <ChevronRight size={16} color={theme.colors.textFaint} />
              </View>
              {!!item.theme && (
                <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginTop: 4 }} numberOfLines={2}>
                  {item.theme}
                </Body>
              )}
              <Label style={{ marginTop: theme.spacing.xs, color: theme.colors.primary }}>{item.scriptureRef}</Label>
            </View>
          </PressableScale>
        )}
      />
    </SafeAreaView>
  );
}
