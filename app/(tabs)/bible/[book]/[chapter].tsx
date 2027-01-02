import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Modal, Platform, Pressable, ScrollView, Share, ToastAndroid, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { runOnJS } from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import { Bookmark, ChevronDown, CloseCircle, Columns, Copy, Library, Link2, NotebookPen, Palette, ShareIcon, Volume2, X } from '@/components/ui/Icon';
import { IosHeaderBack } from '@/components/navigation/IosHeaderBack';

import { useTheme } from '@/theme/ThemeProvider';
import { getChapterVerses, Verse } from '@/database/bible';
import { recordBookOpen } from '@/database/usage';
import { getAdjacentChapter } from '@/database/bibleBooks';
import { safeDecodeParam } from '@/utils/routeParams';
import { getBookmarksForChapter, toggleBookmark } from '@/database/bookmarks';
import { getHighlightsForChapter, toggleHighlightColor, HIGHLIGHT_COLORS, HIGHLIGHT_HEX, HIGHLIGHT_SWATCH, HighlightColor } from '@/database/highlights';
import { formatVerseRefMulti, getNotesForVerse, getVersesWithNotes } from '@/database/notes';
import { getCrossReferences } from '@/database/crossReferences';
import { getCommentaryVersesForChapter } from '@/database/sdaCommentary';
import { getLocalizedBookName } from '@/database/bookNames';
import { useReadingPosition } from '@/hooks/useReadingPosition';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';
import { useReadAloud } from '@/hooks/useReadAloud';
import { synthesizeChunksToFile } from '@/services/ttsFileEngine';
import { useAudioPlayerContext } from '@/contexts/AudioPlayerProvider';
import { PLAY_STORE_URL } from '@/constants/legal';
import { IconTip } from '@/components/ui/IconTip';
import { PressableScale } from '@/components/ui/PressableScale';
import { SheetAnchor, TranslationSheet } from '@/components/bible/TranslationSheet';
import { ReadAloudBar } from '@/components/reader/ReadAloudBar';
import { VoiceSettingsSheet } from '@/components/reader/VoiceSettingsSheet';
import { showAlert } from '@/components/ui/AppAlert';
import { AdaptiveContent } from '@/components/ui/AdaptiveContent';
import { PageLoader } from '@/components/ui/PageLoader';
import { Body, Label } from '@/components/ui/Typography';

export default function ChapterReaderScreen() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const { setPosition } = useReadingPosition();
  const { translation, setTranslation } = useBibleTranslation();
  const { book: rawBook, chapter: rawChapter, verse: rawVerse } = useLocalSearchParams<{
    book: string;
    chapter: string;
    verse?: string;
  }>();
  const book = safeDecodeParam(rawBook);
  const chapter = Number(rawChapter);
  const targetVerse = rawVerse ? Number(rawVerse) : null;

  const scrollRef = useRef<ScrollView>(null);
  const verseLayouts = useRef<Map<number, number>>(new Map());
  const [flashVerse, setFlashVerse] = useState<number | null>(null);

  const [verses, setVerses] = useState<Verse[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [bookmarked, setBookmarked] = useState<Set<number>>(new Set());
  const [highlights, setHighlights] = useState<Map<number, HighlightColor>>(new Map());
  const [versesWithNotes, setVersesWithNotes] = useState<Set<number>>(new Set());
  const [selectedVerses, setSelectedVerses] = useState<Set<number>>(new Set());
  const [showColorRow, setShowColorRow] = useState(false);
  const [showVersionSheet, setShowVersionSheet] = useState(false);
  const [versionAnchor, setVersionAnchor] = useState<SheetAnchor | null>(null);
  const versionBtnRef = useRef<View>(null);
  const [compareTranslation, setCompareTranslation] = useState<string | null>(null);
  const [compareVerses, setCompareVerses] = useState<Map<number, string>>(new Map());
  const [showCompareSheet, setShowCompareSheet] = useState(false);
  const [compareAnchor, setCompareAnchor] = useState<SheetAnchor | null>(null);
  const compareBtnRef = useRef<View>(null);

  const openVersionSheet = useCallback(() => {
    versionBtnRef.current?.measureInWindow((x, y, width, height) => {
      setVersionAnchor({ x, y, width, height });
      setShowVersionSheet(true);
    });
  }, []);

  const openCompareSheet = useCallback(() => {
    if (compareTranslation) {
      setCompareTranslation(null);
      return;
    }
    compareBtnRef.current?.measureInWindow((x, y, width, height) => {
      setCompareAnchor({ x, y, width, height });
      setShowCompareSheet(true);
    });
  }, [compareTranslation]);
  const [crossRefVerse, setCrossRefVerse] = useState<number | null>(null);
  const [commentaryVerses, setCommentaryVerses] = useState<Set<number>>(new Set());
  const [readAloudOpen, setReadAloudOpen] = useState(false);
  const [voiceSettingsOpen, setVoiceSettingsOpen] = useState(false);
  const [renderProgress, setRenderProgress] = useState<{ done: number; total: number } | null>(null);
  const readAloud = useReadAloud();
  const audioPlayer = useAudioPlayerContext();
  const toggleReadAloudOpen = useCallback(() => {
    setReadAloudOpen((v) => {
      if (v) readAloud.stop();
      return !v;
    });
    // Deliberately depends on readAloud.stop, not the whole readAloud object — that
    // object's identity changes on every verse transition during active playback
    // (state/activeKey are part of it), and this callback sits in the header's
    // navigation.setOptions() useLayoutEffect deps below. Depending on the whole
    // object meant the header was being torn down and rebuilt on every single verse
    // while reading, which is exactly the kind of continuous work that both slows
    // the app down and adds enough JS-thread jitter to make the TTS engine's own
    // timing (see useReadAloud.ts) less reliable.
  }, [readAloud.stop]);

  const isSelecting = selectedVerses.size > 0;

  const prevRef = getAdjacentChapter(book, chapter, 'prev');
  const nextRef = getAdjacentChapter(book, chapter, 'next');
  const swatchHex = HIGHLIGHT_HEX[theme.scheme];

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/bible');
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => sub.remove();
  }, [goBack]);

  const openChapterPicker = useCallback(() => {
    router.push({ pathname: '/bible/[book]', params: { book, chapter: String(chapter) } });
  }, [book, chapter]);

  useLayoutEffect(() => {
    const localizedBook = getLocalizedBookName(translation, book);
    navigation.setOptions({
      title: `${localizedBook} ${chapter}`,
      headerTitleAlign: 'left',
      headerBackTitle: localizedBook,
      // A plain string `title` (above) is only used as the fallback/back-button label —
      // the actual rendered title is this bordered two-zone pill: book+chapter on the
      // left (tappable, deep-links into the chapter-picker screen at
      // app/(tabs)/bible/[book].tsx for this same book/chapter, pre-selected), version on
      // the right (tappable, opens TranslationSheet), split by a single divider line
      // inside one shared outline.
      headerTitle: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: -8 }}>
          <PressableScale onPress={openChapterPicker} scaleTo={0.97}>
            <View
              style={{
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderWidth: 1.5,
                borderColor: theme.colors.primary,
                borderRadius: 999,
              }}
            >
              <Body
                style={{
                  fontFamily: theme.fontFamily.serifSemiBold,
                  fontSize: theme.fontSize.sm,
                  color: theme.colors.text,
                }}
                numberOfLines={1}
              >
                {localizedBook} {chapter}
              </Body>
            </View>
          </PressableScale>
          <View ref={versionBtnRef} collapsable={false}>
          <PressableScale onPress={openVersionSheet} scaleTo={0.97}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderWidth: 1.5,
                borderColor: theme.colors.primary,
                borderRadius: 999,
              }}
            >
              <Body
                style={{
                  fontFamily: theme.fontFamily.sansSemiBold,
                  fontSize: theme.fontSize.sm,
                  color: theme.colors.text,
                }}
              >
                {translation}
              </Body>
              <ChevronDown size={14} color={theme.colors.primary} />
            </View>
          </PressableScale>
          </View>
        </View>
      ),
      // When this screen is reached via a deep link from another tab (Devotions, a
      // reading plan, a note), this stack has no prior entry, so the default back
      // button is absent — always provide a way back to the book list. The hardware
      // back button above is wired to the exact same goBack() so both always agree.
      headerLeft: () => <IosHeaderBack canGoBack onPress={goBack} />,
      headerRight: () => (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconTip label="Read aloud" onPress={toggleReadAloudOpen} style={{ padding: theme.spacing.xs }}>
            <Volume2 size={18} color={readAloudOpen ? theme.colors.primary : theme.colors.text} />
          </IconTip>
          <View ref={compareBtnRef} collapsable={false}>
          <IconTip
            label={compareTranslation ? 'Exit compare' : 'Compare versions'}
            onPress={openCompareSheet}
            style={{ padding: theme.spacing.xs }}
          >
            <Columns size={18} color={compareTranslation ? theme.colors.primary : theme.colors.text} />
          </IconTip>
          </View>
        </View>
      ),
    });
  }, [navigation, book, chapter, translation, theme, compareTranslation, goBack, readAloudOpen, toggleReadAloudOpen, openChapterPicker, openVersionSheet, openCompareSheet]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const [rows, bookmarkSet, highlightMap, noteVerses] = await Promise.all([
          getChapterVerses(db, translation, book, chapter),
          getBookmarksForChapter(db, book, chapter),
          getHighlightsForChapter(db, book, chapter),
          getVersesWithNotes(db, book, chapter),
        ]);
        if (cancelled) return;
        setVerses(rows);
        setBookmarked(bookmarkSet);
        setHighlights(highlightMap);
        setVersesWithNotes(noteVerses);
        setCommentaryVerses(getCommentaryVersesForChapter(book, chapter));
        setPosition({ book, chapter });
      } catch (error) {
        if (!cancelled) {
          console.error('Failed to load chapter', error);
          setVerses([]);
          setLoadError(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    setSelectedVerses(new Set());
    setShowColorRow(false);
    // A new chapter/translation means the old read-aloud queue no longer matches
    // what's on screen — stop rather than let it keep reading stale verses.
    readAloud.stop();
    setReadAloudOpen(false);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, translation, book, chapter, setPosition, reloadToken]);

  // Scroll to and briefly flash-highlight a verse when this screen was reached via a
  // deep link that names one (a cross-reference, a devotional verse, a search result).
  // Verse rows aren't laid out yet on the same tick verses are set, so wait a beat for
  // onLayout to have recorded their y-positions before scrolling.
  useEffect(() => {
    if (targetVerse == null || verses.length === 0) return;
    const scrollTimer = setTimeout(() => {
      const y = verseLayouts.current.get(targetVerse);
      if (y != null) {
        scrollRef.current?.scrollTo({ y: Math.max(0, y - theme.spacing.lg * 2), animated: true });
      }
      setFlashVerse(targetVerse);
    }, 150);
    const clearTimer = setTimeout(() => setFlashVerse(null), 2500);
    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(clearTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verses, targetVerse]);

  useEffect(() => {
    let cancelled = false;
    if (!compareTranslation) {
      setCompareVerses(new Map());
      return;
    }
    getChapterVerses(db, compareTranslation, book, chapter)
      .then((rows) => {
        if (cancelled) return;
        setCompareVerses(new Map(rows.map((r) => [r.verse, r.text])));
      })
      .catch((error) => {
        if (!cancelled) console.error('Failed to load comparison chapter', error);
      });
    return () => {
      cancelled = true;
    };
  }, [db, compareTranslation, book, chapter]);

  const toggleVerseSelected = useCallback((verse: number) => {
    setSelectedVerses((prev) => {
      const next = new Set(prev);
      if (next.has(verse)) next.delete(verse);
      else next.add(verse);
      return next;
    });
  }, []);

  const handleVersePress = useCallback(
    (verse: number) => {
      if (isSelecting) toggleVerseSelected(verse);
    },
    [isSelecting, toggleVerseSelected]
  );

  const clearSelection = useCallback(() => {
    setSelectedVerses(new Set());
    setShowColorRow(false);
  }, []);

  const handleToggleBookmark = useCallback(
    async (verse: number) => {
      const isNowBookmarked = await toggleBookmark(db, book, chapter, verse);
      setBookmarked((prev) => {
        const next = new Set(prev);
        if (isNowBookmarked) next.add(verse);
        else next.delete(verse);
        return next;
      });
    },
    [db, book, chapter]
  );

  const handleBookmarkSelection = useCallback(async () => {
    const versesToToggle = [...selectedVerses];
    const allBookmarked = versesToToggle.every((v) => bookmarked.has(v));
    for (const v of versesToToggle) {
      const isCurrentlyBookmarked = bookmarked.has(v);
      if (allBookmarked && isCurrentlyBookmarked) await toggleBookmark(db, book, chapter, v);
      else if (!allBookmarked && !isCurrentlyBookmarked) await toggleBookmark(db, book, chapter, v);
    }
    const nextBookmarked = new Set(bookmarked);
    if (allBookmarked) versesToToggle.forEach((v) => nextBookmarked.delete(v));
    else versesToToggle.forEach((v) => nextBookmarked.add(v));
    setBookmarked(nextBookmarked);
    clearSelection();
  }, [db, book, chapter, selectedVerses, bookmarked, clearSelection]);

  const handleHighlightSelection = useCallback(
    async (color: HighlightColor) => {
      const versesToApply = [...selectedVerses];
      const allSameColor = versesToApply.every((v) => highlights.get(v) === color);
      const nextHighlights = new Map(highlights);
      for (const v of versesToApply) {
        const current = highlights.get(v);
        if (allSameColor) {
          // Every selected verse already has this color — remove it from all.
          if (current === color) {
            await toggleHighlightColor(db, book, chapter, v, color);
            nextHighlights.delete(v);
          }
        } else {
          // Bring every selected verse to this color (toggling twice if it already
          // has a different color, since toggleHighlightColor only switches/removes
          // the one color passed in).
          if (current === color) {
            // already correct
          } else if (current) {
            await toggleHighlightColor(db, book, chapter, v, current);
            await toggleHighlightColor(db, book, chapter, v, color);
            nextHighlights.set(v, color);
          } else {
            await toggleHighlightColor(db, book, chapter, v, color);
            nextHighlights.set(v, color);
          }
        }
      }
      setHighlights(nextHighlights);
      clearSelection();
    },
    [db, book, chapter, selectedVerses, highlights, clearSelection]
  );

  useFocusEffect(
    useCallback(() => {
      getVersesWithNotes(db, book, chapter).then(setVersesWithNotes).catch(() => {});
      recordBookOpen(db, book, chapter).catch(() => {});
    }, [db, book, chapter])
  );

  const handleCopySelection = useCallback(async () => {
    const versesArr = [...selectedVerses].sort((a, b) => a - b);
    const selectedTexts = versesArr
      .map((v) => verses.find((x) => x.verse === v))
      .filter((v): v is Verse => !!v)
      .map((v) => `${v.verse} ${v.text}`);
    const isContiguous = versesArr.every((v, i) => i === 0 || v === versesArr[i - 1] + 1);
    const verseLabel =
      isContiguous && versesArr.length > 1 ? `${versesArr[0]}-${versesArr[versesArr.length - 1]}` : versesArr.join(',');
    const reference = `${getLocalizedBookName(translation, book)} ${chapter}:${verseLabel} (${translation})`;
    const payload = `${selectedTexts.join('\n')}\n\n${reference}\n\n${PLAY_STORE_URL}`;
    await Clipboard.setStringAsync(payload);
    if (Platform.OS === 'android') ToastAndroid.show('Copied to clipboard', ToastAndroid.SHORT);
    clearSelection();
  }, [selectedVerses, verses, book, chapter, translation, clearSelection]);

  const handleShareSelection = useCallback(async () => {
    const versesArr = [...selectedVerses].sort((a, b) => a - b);
    const selectedTexts = versesArr
      .map((v) => verses.find((x) => x.verse === v))
      .filter((v): v is Verse => !!v)
      .map((v) => `${v.verse} ${v.text}`);
    const isContiguous = versesArr.every((v, i) => i === 0 || v === versesArr[i - 1] + 1);
    const verseLabel =
      isContiguous && versesArr.length > 1 ? `${versesArr[0]}-${versesArr[versesArr.length - 1]}` : versesArr.join(',');
    const reference = `${getLocalizedBookName(translation, book)} ${chapter}:${verseLabel} (${translation})`;
    await Share.share({
      message: `${selectedTexts.join('\n')}\n\n${reference}\n\n${PLAY_STORE_URL}`,
    }).catch(() => {});
    clearSelection();
  }, [selectedVerses, verses, book, chapter, translation, clearSelection]);

  const handleClearHighlights = useCallback(async () => {
    const versesToClear = [...selectedVerses];
    const nextHighlights = new Map(highlights);
    for (const v of versesToClear) {
      const current = highlights.get(v);
      if (!current) continue;
      await toggleHighlightColor(db, book, chapter, v, current);
      nextHighlights.delete(v);
    }
    setHighlights(nextHighlights);
    clearSelection();
  }, [db, book, chapter, selectedVerses, highlights, clearSelection]);

  const handleAddNoteFromSelection = useCallback(() => {
    const versesArr = [...selectedVerses].sort((a, b) => a - b);
    const selectedTexts = versesArr
      .map((v) => verses.find((x) => x.verse === v))
      .filter((v): v is Verse => !!v)
      .map((v) => `${v.verse} ${v.text}`);
    const isContiguous = versesArr.every((v, i) => i === 0 || v === versesArr[i - 1] + 1);
    const verseLabel =
      isContiguous && versesArr.length > 1 ? `${versesArr[0]}-${versesArr[versesArr.length - 1]}` : versesArr.join(',');
    const reference = formatVerseRefMulti(book, chapter, versesArr);
    const content = `${selectedTexts.join('\n')}\n\n${getLocalizedBookName(translation, book)} ${chapter}:${verseLabel} (${translation})`;
    clearSelection();
    router.push({
      pathname: '/notes/[id]',
      params: { id: 'new', linkedVerse: reference, category: 'bible_study', initialContent: content },
    });
  }, [book, chapter, selectedVerses, verses, translation, clearSelection]);

  const handleOpenNotes = useCallback(
    async (verse: number) => {
      const notes = await getNotesForVerse(db, `${book} ${chapter}:${verse}`);
      if (notes[0]) {
        router.push({ pathname: '/notes/[id]', params: { id: String(notes[0].id) } });
      }
    },
    [db, book, chapter]
  );

  const goToChapter = useCallback((ref: { book: string; chapter: number } | null) => {
    if (!ref) return;
    router.replace({ pathname: '/bible/[book]/[chapter]', params: { book: ref.book, chapter: String(ref.chapter) } });
  }, []);

  const readAloudChunks = useMemo(() => verses.map((v) => ({ key: String(v.verse), text: v.text })), [verses]);
  const backgroundTitle = useMemo(() => `${getLocalizedBookName(translation, book)} ${chapter}`, [translation, book, chapter]);

  const handleReadAloudPlayPause = useCallback(() => {
    if (readAloud.state === 'speaking') readAloud.pause();
    else if (readAloud.state === 'paused') readAloud.resume();
    else readAloud.play(readAloudChunks, targetVerse != null ? String(targetVerse) : undefined);
  }, [readAloud.state, readAloud.pause, readAloud.resume, readAloud.play, readAloudChunks, targetVerse]);

  // Renders this chapter to a file (real, roughly reading-length wall-clock time — see
  // ReadAloudBar's progress label) and hands it to the global player instead of speaking
  // it live, so it can keep playing in the background with a persistent mini player.
  const handlePlayInBackground = useCallback(async () => {
    if (renderProgress) return;
    try {
      setRenderProgress({ done: 0, total: readAloudChunks.length });
      const { file, chunkOffsets } = await synthesizeChunksToFile(
        readAloudChunks,
        backgroundTitle,
        { voice: null, rate: readAloud.rate },
        (done, total) => setRenderProgress({ done, total })
      );
      audioPlayer.play(file.uri, backgroundTitle, chunkOffsets);
    } catch (error) {
      console.error('Failed to render background audio', error);
      showAlert('Could not prepare audio', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setRenderProgress(null);
    }
  }, [renderProgress, readAloudChunks, backgroundTitle, readAloud.rate, audioPlayer]);

  const handleCloseReadAloud = useCallback(() => {
    readAloud.stop();
    setReadAloudOpen(false);
  }, [readAloud.stop]);

  // Keep the reading position on screen — same idea as the deep-link scroll-to-verse
  // effect above, but re-triggered every time speech (live or backgrounded) advances to
  // a new verse.
  const backgroundActiveKey = audioPlayer.nowPlaying?.title === backgroundTitle ? audioPlayer.activeKey : null;
  useEffect(() => {
    const key = readAloud.activeKey ?? backgroundActiveKey;
    if (!key) return;
    const y = verseLayouts.current.get(Number(key));
    if (y != null) scrollRef.current?.scrollTo({ y: Math.max(0, y - theme.spacing.lg * 2), animated: true });
  }, [readAloud.activeKey, backgroundActiveKey, theme.spacing.lg]);

  const swipeGesture = Gesture.Pan()
    .activeOffsetX([-20, 20])
    .failOffsetY([-12, 12])
    .onEnd((e) => {
      'worklet';
      if (e.translationX < -60 && e.velocityX < 0) {
        runOnJS(goToChapter)(nextRef);
      } else if (e.translationX > 60 && e.velocityX > 0) {
        runOnJS(goToChapter)(prevRef);
      }
    });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['left', 'right', 'bottom']}>
      <AdaptiveContent style={{ flex: 1 }}>
      <GestureDetector gesture={swipeGesture}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: theme.spacing.xl }}
          showsVerticalScrollIndicator={false}
        >
          {loading ? (
            <PageLoader />
          ) : loadError ? (
            <View style={{ alignItems: 'center', paddingVertical: theme.spacing.xl, gap: theme.spacing.md }}>
              <Body style={{ color: theme.colors.textMuted, textAlign: 'center' }}>
                This chapter couldn't be loaded.
              </Body>
              <PressableScale onPress={() => setReloadToken((n) => n + 1)} scaleTo={0.97}>
                <View
                  style={{
                    backgroundColor: theme.colors.primary,
                    borderRadius: 12,
                    paddingHorizontal: 20,
                    paddingVertical: 10,
                  }}
                >
                  <Body
                    style={{
                      color: theme.colors.onPrimary,
                      fontFamily: theme.fontFamily.sansSemiBold,
                    }}
                  >
                    Try again
                  </Body>
                </View>
              </PressableScale>
            </View>
          ) : compareTranslation ? (
            verses.map((v) => (
              <View key={v.id} style={{ flexDirection: 'row', marginBottom: theme.spacing.md, gap: theme.spacing.sm }}>
                <View style={{ flex: 1 }}>
                  <Label style={{ marginBottom: 2 }}>{v.verse}</Label>
                  <Body
                    style={{
                      fontFamily: theme.fontFamily.serifRegular,
                      fontSize: theme.fontSize.sm,
                      lineHeight: theme.lineHeight.md,
                      textAlign: 'justify',
                    }}
                  >
                    {v.text}
                  </Body>
                </View>
                <View style={{ width: 1, backgroundColor: theme.colors.border }} />
                <View style={{ flex: 1 }}>
                  <Label style={{ marginBottom: 2 }}>{v.verse}</Label>
                  <Body
                    style={{
                      fontFamily: theme.fontFamily.serifRegular,
                      fontSize: theme.fontSize.sm,
                      lineHeight: theme.lineHeight.md,
                      color: compareVerses.has(v.verse) ? theme.colors.text : theme.colors.textFaint,
                      textAlign: 'justify',
                    }}
                  >
                    {compareVerses.get(v.verse) ?? '(no text)'}
                  </Body>
                </View>
              </View>
            ))
          ) : (
            verses.map((v) => {
              const isBookmarked = bookmarked.has(v.verse);
              const highlightColor = highlights.get(v.verse);
              const isSelected = selectedVerses.has(v.verse);
              const isFlashing = flashVerse === v.verse;
              const isBackgroundReading =
                audioPlayer.nowPlaying?.title === backgroundTitle && audioPlayer.activeKey === String(v.verse);
              const isSpeaking = readAloud.activeKey === String(v.verse) || isBackgroundReading;
              return (
                <View
                  key={v.id}
                  onLayout={(e) => verseLayouts.current.set(v.verse, e.nativeEvent.layout.y)}
                  style={{
                    flexDirection: 'row',
                    marginBottom: theme.spacing.sm,
                    backgroundColor: isFlashing || isSpeaking
                      ? theme.colors.primarySoft
                      : highlightColor
                        ? swatchHex[highlightColor]
                        : 'transparent',
                    borderRadius: theme.radius.sm,
                    borderWidth: isSelected ? 2 : isSpeaking ? 1 : 0,
                    borderColor: theme.colors.primary,
                  }}
                >
                  <PressableScale
                    onPress={() => (isSelecting ? toggleVerseSelected(v.verse) : handleToggleBookmark(v.verse))}
                    scaleTo={0.85}
                  >
                    <View style={{ width: 30, minHeight: 22, alignItems: 'center', paddingTop: 2 }}>
                      {isBookmarked && (
                        <Bookmark
                          size={12}
                          color={theme.colors.accent}
                          fill={theme.colors.accent}
                          strokeWidth={1.75}
                          style={{ marginBottom: 1 }}
                        />
                      )}
                      <Body
                        style={{
                          color: theme.colors.accent,
                          fontFamily: theme.fontFamily.sansSemiBold,
                          fontSize: theme.fontSize.sm,
                        }}
                      >
                        {v.verse}
                      </Body>
                    </View>
                  </PressableScale>
                  <Pressable
                    style={{ flex: 1, paddingTop: 2 }}
                    onPress={() => handleVersePress(v.verse)}
                    onLongPress={() => toggleVerseSelected(v.verse)}
                  >
                    <Body
                      style={{
                        fontFamily: theme.fontFamily.serifRegular,
                        fontSize: theme.fontSize.md,
                        lineHeight: theme.lineHeight.lg,
                        textAlign: 'justify',
                      }}
                    >
                      {v.text}
                    </Body>
                  </Pressable>
                  {versesWithNotes.has(v.verse) && (
                    <PressableScale onPress={() => handleOpenNotes(v.verse)} scaleTo={0.85}>
                      <View style={{ paddingTop: 3, paddingLeft: theme.spacing.xs }}>
                        <NotebookPen size={14} color={theme.colors.primary} strokeWidth={1.75} />
                      </View>
                    </PressableScale>
                  )}
                  {getCrossReferences(book, chapter, v.verse).length > 0 && (
                    <PressableScale onPress={() => setCrossRefVerse(v.verse)} scaleTo={0.85}>
                      <View style={{ paddingTop: 3, paddingLeft: theme.spacing.xs }}>
                        <Link2 size={14} color={theme.colors.textFaint} strokeWidth={1.75} />
                      </View>
                    </PressableScale>
                  )}
                  {commentaryVerses.has(v.verse) && (
                    <PressableScale
                      onPress={() =>
                        router.push({
                          pathname: '/more/commentary/[book]/[chapter]',
                          // fromVerse tells the commentary screen's back button to return here specifically —
                          // it's reached by pushing into a different tab's own stack, so the default back
                          // button would otherwise pop into the More tab's history, not this screen.
                          params: { book, chapter: String(chapter), fromVerse: String(v.verse) },
                        })
                      }
                      scaleTo={0.85}
                    >
                      <View style={{ paddingTop: 3, paddingLeft: theme.spacing.xs }}>
                        <Library size={14} color={theme.colors.textFaint} strokeWidth={1.75} />
                      </View>
                    </PressableScale>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      </GestureDetector>

      {isSelecting && (
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            paddingHorizontal: theme.spacing.md,
            paddingVertical: theme.spacing.lg,
          }}
        >
          {showColorRow && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: theme.spacing.md }}>
              {HIGHLIGHT_COLORS.map((color) => (
                <PressableScale key={color} onPress={() => handleHighlightSelection(color)} scaleTo={0.85}>
                  <View
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: HIGHLIGHT_SWATCH[theme.scheme][color],
                      borderWidth: 2,
                      borderColor: theme.colors.surface,
                    }}
                  />
                </PressableScale>
              ))}
              <IconTip label="Remove highlight" onPress={handleClearHighlights}>
                <CloseCircle size={44} color={theme.colors.danger} fill={theme.colors.danger} />
              </IconTip>
            </View>
          )}
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Body style={{ flex: 1, fontSize: theme.fontSize.base }}>
              {selectedVerses.size} verse{selectedVerses.size > 1 ? 's' : ''} selected
            </Body>
            <IconTip label="Copy" onPress={handleCopySelection} style={{ padding: 8 }}>
              <Copy size={24} color={theme.colors.primary} strokeWidth={1.75} />
            </IconTip>
            <IconTip label="Share" onPress={handleShareSelection} style={{ padding: 8 }}>
              <ShareIcon size={24} color={theme.colors.primary} strokeWidth={1.75} />
            </IconTip>
            <IconTip label="Bookmark" onPress={handleBookmarkSelection} style={{ padding: 8 }}>
              <Bookmark size={24} color={theme.colors.accent} strokeWidth={1.75} />
            </IconTip>
            <IconTip label="Highlight" onPress={() => setShowColorRow((v) => !v)} style={{ padding: 8 }}>
              <Palette size={24} color={theme.colors.primary} strokeWidth={1.75} />
            </IconTip>
            <IconTip label="Add note" onPress={handleAddNoteFromSelection} style={{ padding: 8 }}>
              <NotebookPen size={24} color={theme.colors.primary} strokeWidth={1.75} />
            </IconTip>
            <IconTip label="Cancel" onPress={clearSelection} style={{ padding: 8 }}>
              <X size={24} color={theme.colors.textMuted} strokeWidth={1.75} />
            </IconTip>
          </View>
        </View>
      )}

      {readAloudOpen && (
        <ReadAloudBar
          state={readAloud.state}
          label={
            readAloud.activeKey
              ? `Reading verse ${readAloud.activeKey}`
              : `Read ${getLocalizedBookName(translation, book)} ${chapter} aloud`
          }
          onPlayPause={handleReadAloudPlayPause}
          onSkipBack={() => readAloud.skip(-1)}
          onSkipForward={() => readAloud.skip(1)}
          onOpenSettings={() => setVoiceSettingsOpen(true)}
          onClose={handleCloseReadAloud}
          onPlayInBackground={handlePlayInBackground}
          renderProgress={renderProgress}
        />
      )}
      </AdaptiveContent>

      <TranslationSheet
        visible={showVersionSheet}
        selected={translation}
        onSelect={setTranslation}
        onClose={() => setShowVersionSheet(false)}
        anchor={versionAnchor}
      />
      <TranslationSheet
        visible={showCompareSheet}
        selected={compareTranslation ?? translation}
        onSelect={setCompareTranslation}
        onClose={() => setShowCompareSheet(false)}
        anchor={compareAnchor}
      />
      <VoiceSettingsSheet
        visible={voiceSettingsOpen}
        rate={readAloud.rate}
        onSelectRate={readAloud.setRate}
        onClose={() => setVoiceSettingsOpen(false)}
      />

      <Modal visible={crossRefVerse !== null} transparent animationType="fade" onRequestClose={() => setCrossRefVerse(null)}>
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }}
          onPress={() => setCrossRefVerse(null)}
        >
          <Pressable
            style={{
              marginTop: 'auto',
              backgroundColor: theme.colors.background,
              borderTopLeftRadius: theme.radius.xl,
              borderTopRightRadius: theme.radius.xl,
              padding: theme.spacing.lg,
              paddingBottom: theme.spacing.xl,
              gap: theme.spacing.sm,
            }}
          >
            <Label>Related Verses</Label>
            {crossRefVerse !== null &&
              getCrossReferences(book, chapter, crossRefVerse).map((ref) => (
                <PressableScale
                  key={`${ref.book}-${ref.chapter}-${ref.verse}`}
                  onPress={() => {
                    setCrossRefVerse(null);
                    router.push({
                      pathname: '/bible/[book]/[chapter]',
                      params: { book: ref.book, chapter: String(ref.chapter), verse: String(ref.verse) },
                    });
                  }}
                  scaleTo={0.98}
                >
                  <View style={{ paddingVertical: theme.spacing.sm }}>
                    <Body style={{ fontFamily: theme.fontFamily.sansSemiBold, color: theme.colors.primary, textDecorationLine: 'none' }}>
                      {getLocalizedBookName(translation, ref.book)} {ref.chapter}:{ref.verse}
                    </Body>
                  </View>
                </PressableScale>
              ))}
            <Label style={{ marginTop: theme.spacing.xs, color: theme.colors.textFaint }}>
              Cross-references: openbible.info (CC BY)
            </Label>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
