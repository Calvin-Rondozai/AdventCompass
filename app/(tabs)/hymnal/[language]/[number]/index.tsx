import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { router, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { runOnJS } from 'react-native-reanimated';
import { Download, Heart, Library, Pause, Play, SheetMusic } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { getHymn, HYMNALS, isHymnSectionLabel } from '@/database/hymnal';
import { toggleHymnFavorite, getFavoriteHymnNumbers } from '@/database/hymnFavorites';
import { getHymnAudioUri, hasHymnAudio, isHymnAudioOffered } from '@/database/hymnAudioAssets';
import { hasHymnSheetMusic, isHymnSheetOffered } from '@/database/hymnSheetMusicAssets';
import { useAssetDownloads } from '@/hooks/useAssetDownloads';
import { enqueueHymnAudio, enqueueHymnSheet } from '@/services/assetDownloads';
import { useAudioPlayerContext } from '@/contexts/AudioPlayerProvider';
import { HymnNumberJump, HymnNumberJumpHandle } from '@/components/bible/HymnNumberJump';
import { HymnalLanguageSheet, HymnalLanguageSheetHandle } from '@/components/hymnal/HymnalLanguageSheet';
import { showAlert } from '@/components/ui/AppAlert';
import { AdaptiveContent } from '@/components/ui/AdaptiveContent';
import { PageLoader } from '@/components/ui/PageLoader';
import { PressableScale } from '@/components/ui/PressableScale';
import { useScrollToHideTabBar } from '@/hooks/useTabBarVisibility';
import { Body, Heading } from '@/components/ui/Typography';

export default function HymnDetailScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const db = useSQLiteContext();
  const { language, number } = useLocalSearchParams<{ language?: string; number?: string }>();
  const lang = (HYMNALS.find((h) => h.code === language)?.code) ?? 'english';
  const num = Number(number ?? NaN);
  const hymn = getHymn(lang, num);
  const prevHymn = getHymn(lang, num - 1);
  const nextHymn = getHymn(lang, num + 1);
  const [isFavorite, setIsFavorite] = useState(false);
  const languageSheetRef = useRef<HymnalLanguageSheetHandle>(null);
  const jumpRef = useRef<HymnNumberJumpHandle>(null);
  const { nowPlaying, playing, play, pause, resume } = useAudioPlayerContext();
  const { onScroll, scrollEventThrottle } = useScrollToHideTabBar();

  const revealDialer = useCallback(() => jumpRef.current?.reveal(), []);
  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      onScroll(e);
      jumpRef.current?.reveal();
    },
    [onScroll]
  );
  const assets = useAssetDownloads();
  const audioReady = hasHymnAudio(num);
  const sheetReady = hasHymnSheetMusic(num);
  const audioOffered = isHymnAudioOffered(num);
  const sheetOffered = isHymnSheetOffered(num);
  const audioBusy = assets.isQueued(`hymn-audio:${num}`) || assets.current?.id === `hymn-audio:${num}`;
  const sheetBusy = assets.isQueued(`hymn-sheet:${num}`) || assets.current?.id === `hymn-sheet:${num}`;
  const audioPercent = assets.progressFor(`hymn-audio:${num}`);
  const sheetPercent = assets.progressFor(`hymn-sheet:${num}`);

  useEffect(() => {
    getFavoriteHymnNumbers(db)
      .then((favorites) => setIsFavorite(favorites.has(num)))
      .catch(() => {});
  }, [db, num]);

  const handleToggleFavorite = useCallback(() => {
    toggleHymnFavorite(db, lang, num).then(setIsFavorite).catch(() => {});
  }, [db, lang, num]);

  // Audio is shared across every language (same tune, same hymn number — see
  // database/hymnAudioAssets.ts), so identify "is this hymn the one playing" by number
  // rather than by the language-specific display title.
  const isThisPlaying = !!nowPlaying && nowPlaying.title.startsWith(`${num}.`);

  const handlePlay = useCallback(async () => {
    if (!audioReady) {
      if (audioOffered) {
        enqueueHymnAudio(num);
        return;
      }
      showAlert('Audio not available', "This hymn doesn't have a tune recording yet.");
      return;
    }
    if (isThisPlaying) {
      if (playing) pause();
      else resume();
      return;
    }
    const uri = getHymnAudioUri(num);
    if (!uri) {
      showAlert("Couldn't play", 'Something went wrong loading this hymn tune.');
      return;
    }
    play(uri, `${num}. ${hymn?.title ?? ''}`, []);
  }, [num, hymn, isThisPlaying, playing, play, pause, resume, audioReady, audioOffered]);

  const handleOpenSheetMusic = useCallback(() => {
    if (!sheetReady) {
      if (sheetOffered) {
        enqueueHymnSheet(num);
        return;
      }
      showAlert('Sheet music not available', "This hymn doesn't have scanned sheet music yet.");
      return;
    }
    router.push({ pathname: '/hymnal/[language]/[number]/sheet-music', params: { language: lang, number: String(num) } });
  }, [num, lang, sheetReady, sheetOffered]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: hymn ? `${hymn.number}. ${hymn.title}` : '',
      headerTitleAlign: 'left',
      headerRight: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <PressableScale onPress={handleOpenSheetMusic} style={{ padding: theme.spacing.xs }}>
            {sheetBusy ? (
              <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold, fontSize: theme.fontSize.xs }}>
                {sheetPercent === null ? '…' : `${sheetPercent}%`}
              </Body>
            ) : sheetOffered && !sheetReady ? (
              <Download size={24} color={theme.colors.primary} strokeWidth={2} />
            ) : (
              <SheetMusic
                size={24}
                color={sheetReady ? theme.colors.text : theme.colors.textFaint}
                strokeWidth={2}
              />
            )}
          </PressableScale>
          <PressableScale onPress={handlePlay} style={{ padding: theme.spacing.xs }}>
            {isThisPlaying && playing ? (
              <Pause size={24} color={theme.colors.primary} strokeWidth={2} />
            ) : audioBusy ? (
              <Body style={{ color: theme.colors.primary, fontFamily: theme.fontFamily.sansSemiBold, fontSize: theme.fontSize.xs }}>
                {audioPercent === null ? '…' : `${audioPercent}%`}
              </Body>
            ) : audioOffered && !audioReady ? (
              <Download size={24} color={theme.colors.primary} strokeWidth={2} />
            ) : (
              <Play
                size={24}
                color={isThisPlaying ? theme.colors.primary : audioReady ? theme.colors.text : theme.colors.textFaint}
                strokeWidth={2}
              />
            )}
          </PressableScale>
          <PressableScale onPress={handleToggleFavorite} style={{ padding: theme.spacing.xs }}>
            <Heart
              size={24}
              color={isFavorite ? theme.colors.danger : theme.colors.text}
              fill={isFavorite ? theme.colors.danger : undefined}
              strokeWidth={2}
            />
          </PressableScale>
          <PressableScale onPress={() => languageSheetRef.current?.open()} style={{ padding: theme.spacing.xs }}>
            <Library size={24} color={theme.colors.text} strokeWidth={2} />
          </PressableScale>
        </View>
      ),
    });
  }, [navigation, hymn, theme, isFavorite, handleToggleFavorite, handlePlay, handleOpenSheetMusic, num, isThisPlaying, playing, audioReady, sheetReady, audioBusy, sheetBusy, audioPercent, sheetPercent, audioOffered, sheetOffered]);

  const goToHymn = useCallback(
    (target: number | undefined) => {
      if (!target) return;
      router.replace({ pathname: '/hymnal/[language]/[number]', params: { language: lang, number: String(target) } });
    },
    [lang]
  );

  const swipeGesture = Gesture.Pan()
    .activeOffsetX([-20, 20])
    .failOffsetY([-12, 12])
    .onEnd((e) => {
      'worklet';
      if (e.translationX < -60 && e.velocityX < 0) {
        runOnJS(goToHymn)(nextHymn?.number);
      } else if (e.translationX > 60 && e.velocityX > 0) {
        runOnJS(goToHymn)(prevHymn?.number);
      }
    });

  if (!hymn) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['left', 'right', 'bottom']}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Body>This hymn doesn't exist.</Body>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['left', 'right', 'bottom']} onTouchStart={revealDialer}>
      <AdaptiveContent style={{ flex: 1 }}>
      <GestureDetector gesture={swipeGesture}>
        <ScrollView
          contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xl }}
          onScroll={handleScroll}
          scrollEventThrottle={scrollEventThrottle}
          onTouchStart={revealDialer}
          showsVerticalScrollIndicator={false}
        >
          <Heading style={{ marginBottom: theme.spacing.md }}>{hymn.title}</Heading>

          {hymn.lyrics.split('\n').map((line, i) => {
            const isChorus = isHymnSectionLabel(line);
            return (
              <Body
                key={i}
                style={{
                  fontFamily: isChorus ? theme.fontFamily.serifBold : theme.fontFamily.serifRegular,
                  fontSize: theme.fontSize.md,
                  lineHeight: theme.lineHeight.lg,
                  textAlign: 'left',
                }}
              >
                {line || ' '}
              </Body>
            );
          })}
        </ScrollView>
      </GestureDetector>
      </AdaptiveContent>

      <HymnNumberJump ref={jumpRef} language={lang} replaceNavigation />
      <HymnalLanguageSheet ref={languageSheetRef} currentLanguage={lang} hymnNumber={num} />
    </SafeAreaView>
  );
}
