import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { ChevronRight, Heart, Library, Search as SearchIcon, X } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { getHymns, HYMNAL_LAST_LANGUAGE_KEY, HYMNALS, HymnalLanguage } from '@/database/hymnal';
import { getFavoriteHymnNumbers, toggleHymnFavorite } from '@/database/hymnFavorites';
import { setKv } from '@/database/kv';
import { HymnNumberJump } from '@/components/bible/HymnNumberJump';
import { HymnalLanguageSheet, HymnalLanguageSheetHandle } from '@/components/hymnal/HymnalLanguageSheet';
import { PressableScale } from '@/components/ui/PressableScale';
import { AdaptiveContent } from '@/components/ui/AdaptiveContent';
import { FLOATING_TAB_SCROLL_PADDING } from '@/hooks/useTabBarVisibility';
import { Body } from '@/components/ui/Typography';

export default function HymnalListScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const db = useSQLiteContext();
  const { language } = useLocalSearchParams<{ language?: string }>();
  const lang = (HYMNALS.find((h) => h.code === language)?.code) ?? 'english';
  const info = HYMNALS.find((h) => h.code === lang);
  const hymns = getHymns(lang);

  const languageSheetRef = useRef<HymnalLanguageSheetHandle>(null);

  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<Set<number>>(new Set());

  useEffect(() => {
    setKv(db, HYMNAL_LAST_LANGUAGE_KEY, lang).catch(() => {});
  }, [db, lang]);

  useFocusEffect(
    useCallback(() => {
      getFavoriteHymnNumbers(db).then(setFavorites).catch(() => {});
    }, [db])
  );

  // Favorite-ness is global by hymn number, shared across every language, but favoriting
  // from here remembers THIS language as the one it was marked in — see
  // database/hymnFavorites.ts and the dedicated cross-language Favorites screen.
  const handleToggleFavorite = (number: number) => {
    toggleHymnFavorite(db, lang, number)
      .then((isFavorite) => {
        setFavorites((prev) => {
          const next = new Set(prev);
          if (isFavorite) next.add(number);
          else next.delete(number);
          return next;
        });
      })
      .catch(() => {});
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return hymns;
    return hymns.filter((h) => h.title.toLowerCase().includes(q) || h.lyrics.toLowerCase().includes(q));
  }, [hymns, query]);

  const goToHymn = (number: number) => {
    router.push({ pathname: '/hymnal/[language]/[number]', params: { language: lang, number: String(number) } });
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitleAlign: 'left',
      headerTitle: () => (
        <View style={{ alignItems: 'flex-start' }}>
          <Text style={{ color: theme.colors.text, fontFamily: theme.fontFamily.serifBold, fontSize: theme.fontSize.lg }}>
            {info?.label ?? 'Hymnal'}
          </Text>
          <View style={{ width: 40, height: 3, borderRadius: 2, backgroundColor: theme.colors.accent, marginTop: 4 }} />
        </View>
      ),
      headerRight: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <PressableScale
            onPress={() => {
              setShowSearch((v) => !v);
              setQuery('');
            }}
            style={{ padding: theme.spacing.xs }}
          >
            {showSearch ? (
              <X size={24} color={theme.colors.text} strokeWidth={2} />
            ) : (
              <SearchIcon size={24} color={theme.colors.text} strokeWidth={2} />
            )}
          </PressableScale>
          <PressableScale onPress={() => languageSheetRef.current?.open()} style={{ padding: theme.spacing.xs }}>
            <Library size={24} color={theme.colors.text} strokeWidth={2} />
          </PressableScale>
        </View>
      ),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, theme, showSearch, info]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['left', 'right', 'bottom']}>
      {showSearch && (
        <View style={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.sm }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: theme.colors.surface,
              borderRadius: theme.radius.lg,
              paddingHorizontal: theme.spacing.sm,
              ...theme.shadow.subtle,
            }}
          >
            <SearchIcon size={16} color={theme.colors.textFaint} />
            <TextInput
              autoFocus
              value={query}
              onChangeText={setQuery}
              placeholder="Search by title or words"
              placeholderTextColor={theme.colors.textFaint}
              style={{
                flex: 1,
                padding: theme.spacing.sm,
                color: theme.colors.text,
                fontFamily: theme.fontFamily.sansRegular,
                fontSize: theme.fontSize.base,
              }}
            />
          </View>
        </View>
      )}

      <AdaptiveContent style={{ flex: 1 }}>
      <FlatList
        data={filtered}
        keyExtractor={(h) => String(h.number)}
        contentContainerStyle={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.sm, paddingBottom: FLOATING_TAB_SCROLL_PADDING }}
        renderItem={({ item }) => {
          const isFavorite = favorites.has(item.number);
          return (
            <PressableScale onPress={() => goToHymn(item.number)} scaleTo={0.99}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: theme.spacing.sm,
                  gap: theme.spacing.sm,
                }}
              >
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    backgroundColor: theme.colors.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold, fontSize: theme.fontSize.sm }}>
                    {item.number}
                  </Body>
                </View>
                <Body style={{ flex: 1, fontFamily: theme.fontFamily.sansMedium }}>{item.title}</Body>
                <PressableScale onPress={() => handleToggleFavorite(item.number)} scaleTo={0.8} style={{ padding: 4 }}>
                  <Heart
                    size={18}
                    color={isFavorite ? theme.colors.danger : theme.colors.textFaint}
                    fill={isFavorite ? theme.colors.danger : 'transparent'}
                    strokeWidth={1.75}
                  />
                </PressableScale>
                <ChevronRight size={18} color={theme.colors.textFaint} />
              </View>
            </PressableScale>
          );
        }}
      />
      </AdaptiveContent>

      <HymnNumberJump language={lang} />
      <HymnalLanguageSheet ref={languageSheetRef} currentLanguage={lang} />
    </SafeAreaView>
  );
}
