import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { Download, Pause, Play } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { getHymn, HYMNALS } from '@/database/hymnal';
import { getHymnAudioUri, hasHymnAudio, isHymnAudioOffered } from '@/database/hymnAudioAssets';
import { getHymnSheetMusicUris, hasHymnSheetMusic, isHymnSheetOffered } from '@/database/hymnSheetMusicAssets';
import { useAssetDownloads } from '@/hooks/useAssetDownloads';
import { enqueueHymnAudio, enqueueHymnSheet } from '@/services/assetDownloads';
import { useAudioPlayerContext } from '@/contexts/AudioPlayerProvider';
import { showAlert } from '@/components/ui/AppAlert';
import { PageLoader } from '@/components/ui/PageLoader';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Body } from '@/components/ui/Typography';
import { ZoomableImage } from '@/components/ui/ZoomableImage';

export default function HymnSheetMusicScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { language, number } = useLocalSearchParams<{ language?: string; number?: string }>();
  const lang = (HYMNALS.find((h) => h.code === language)?.code) ?? 'english';
  const num = Number(number ?? NaN);
  const hymn = getHymn(lang, num);
  const assets = useAssetDownloads();
  const pages = getHymnSheetMusicUris(num);
  const sheetReady = hasHymnSheetMusic(num);
  const sheetOffered = isHymnSheetOffered(num);
  const audioReady = hasHymnAudio(num);
  const audioOffered = isHymnAudioOffered(num);
  const audioBusy = assets.isQueued(`hymn-audio:${num}`) || assets.current?.id === `hymn-audio:${num}`;
  const audioPercent = assets.progressFor(`hymn-audio:${num}`);
  const sheetPercent = assets.progressFor(`hymn-sheet:${num}`);
  const { nowPlaying, playing, play, pause, resume } = useAudioPlayerContext();
  const [zoomedPages, setZoomedPages] = useState<Record<number, boolean>>({});
  const anyPageZoomed = Object.values(zoomedPages).some(Boolean);

  useEffect(() => {
    // No implicit audio download here — audio is fetched only when the user presses Play
    // (or if audio is already available it plays immediately). This avoids silently
    // pulling an audio file just because the screen mounted on a slow connection.
    if (sheetOffered && !sheetReady) enqueueHymnSheet(num);
  }, [num, sheetOffered, sheetReady]);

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

  useLayoutEffect(() => {
    navigation.setOptions({
      title: hymn ? `${hymn.number}. ${hymn.title}` : 'Sheet Music',
      headerTitleAlign: 'left',
      headerRight: () => (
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
      ),
    });
  }, [navigation, hymn, theme, handlePlay, isThisPlaying, playing, audioBusy, audioReady, audioPercent, audioOffered]);

  if (!hymn) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={[]}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Body>This hymn doesn't exist.</Body>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={[]}>
      <ScrollView
        scrollEnabled={!anyPageZoomed}
        contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xxl, gap: theme.spacing.md }}
      >
        {!pages || pages.length === 0 ? (
          <View style={{ alignItems: 'center', marginTop: theme.spacing.xxl, gap: theme.spacing.md }}>
            {sheetOffered && !sheetReady ? (
              <>
                <Body style={{ color: theme.colors.textMuted, textAlign: 'center' }}>
                  Downloading sheet music… {sheetPercent === null ? '' : `${sheetPercent}%`}
                </Body>
                <View style={{ width: '72%', maxWidth: 260 }}>
                  <ProgressBar
                    progress={sheetPercent === null ? 0 : sheetPercent / 100}
                    color={theme.colors.primary}
                    trackColor={theme.colors.border}
                    height={6}
                  />
                </View>
              </>
            ) : (
              <Body style={{ color: theme.colors.textMuted, textAlign: 'center' }}>
                No sheet music available for this hymn yet.
              </Body>
            )}
          </View>
        ) : (
          <>
            <Body style={{ color: theme.colors.textMuted, textAlign: 'center', fontSize: theme.fontSize.xs }}>
              Pinch or double-tap a page to zoom in
            </Body>
            {pages.map((uri, i) => (
              <View
                key={uri}
                style={{
                  width: '100%',
                  aspectRatio: 0.77,
                  borderRadius: theme.radius.sm,
                  backgroundColor: '#ffffff',
                  overflow: 'hidden',
                }}
              >
                <ZoomableImage
                  source={{ uri }}
                  style={{ width: '100%', height: '100%' }}
                  onZoomChange={(zoomed) => setZoomedPages((prev) => ({ ...prev, [i]: zoomed }))}
                />
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
