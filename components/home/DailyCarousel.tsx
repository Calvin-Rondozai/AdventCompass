import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AppState,
  FlatList,
  Image,
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useIsFocused } from 'expo-router';

import { ChevronRight } from '@/components/ui/Icon';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label } from '@/components/ui/Typography';
import type { Devotional } from '@/database/devotionals';
import type { Verse } from '@/database/bible';
import type { TodaysLesson } from '@/database/sabbathSchool';
import { useTheme } from '@/theme/ThemeProvider';

// Brand blue (same pair as theme secondary / dark-mode primary) reads clearly as a
// link against the darkened photo backgrounds on these cards.
const LINK_BLUE = '#60A5FA';

const IMAGES = [
  require('@/assets/img/1.jpg'),
  require('@/assets/img/2.jpg'),
  require('@/assets/img/3.jpg'),
  require('@/assets/img/4.jpg'),
];

// Non-verse cards stay a comfortable 6.5s; the Verse of the Day gets a reading-time
// window (~170 wpm plus a buffer) so people can actually finish reading it.
const DEFAULT_SLIDE_MS = 6500;
const MIN_VERSE_MS = 10000;
const MAX_VERSE_MS = 20000;

// Trailing time after the last scroll event before we assume a drag has settled
// (covers slow releases where onMomentumScrollEnd never fires).
const DRAG_SETTLE_FALLBACK_MS = 260;
const PROGRAMMATIC_SETTLE_FALLBACK_MS = 600;

type Slide = {
  id: string;
  image: number;
  kicker: string;
  title?: string;
  body: string;
  footer: string;
  route: 'verse' | 'devotional' | 'sabbath' | 'sabbath-home';
  durationMs: number;
};

// The FlatList data is the real slides flanked by a clone of the last slide (head)
// and a clone of the first slide (tail), so scrolling past either end keeps moving
// forward/backward onto the adjacent slide instead of rewinding across the whole
// list. Settling on a clone silently jumps to its real counterpart.
type LoopSlide = Slide & { loopKey: string };

type Props = {
  verse: Verse | null;
  devotional: Devotional;
  sabbathLesson: TodaysLesson | null;
};

function shortSummary(body: string, max = 150): string {
  const clean = body.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const lastSentence = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('; '));
  if (lastSentence > 70) return cut.slice(0, lastSentence + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : max).trim()}…`;
}

export function DailyCarousel({ verse, devotional, sabbathLesson }: Props) {
  const theme = useTheme();
  const isFocused = useIsFocused();
  const [appState, setAppState] = useState(AppState.currentState);
  const active = isFocused && appState === 'active';
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [timerNonce, setTimerNonce] = useState(0);
  const listRef = useRef<FlatList<LoopSlide>>(null);
  const indexRef = useRef(0); // current real slide index (0..slides.length-1)
  const posRef = useRef(1); // current position in loopSlides (1..slides.length)
  const offsetRef = useRef(0);
  const draggingRef = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const programmaticTargetRef = useRef<number | null>(null);

  const verseText = verse?.text ?? '';
  const verseRef = verse ? `${verse.book} ${verse.chapter}:${verse.verse}` : '';
  const hasLesson = Boolean(sabbathLesson);
  const lessonWeek = sabbathLesson?.week ?? 0;
  const lessonTitle = sabbathLesson?.lessonTitle ?? '';
  const lessonDayTitle = sabbathLesson?.dayTitle ?? '';

  useEffect(() => {
    const sub = AppState.addEventListener('change', setAppState);
    return () => sub.remove();
  }, []);

  // Primitive deps keep the same slide objects (and therefore the same FlatList data)
  // when a focus/interval refresh returns an equal verse or lesson object. That avoids
  // re-rendering every card (and their images) when switching back to Home.
  const slides = useMemo<Slide[]>(() => {
    const words = verseText.trim() ? verseText.trim().split(/\s+/).filter(Boolean).length : 20;
    const verseDurationMs = Math.max(
      MIN_VERSE_MS,
      Math.min(MAX_VERSE_MS, 4000 + words * 280)
    );
    return [
      {
        id: 'verse',
        image: IMAGES[0],
        kicker: 'Verse of the Day',
        body: verseText || 'Loading today’s verse…',
        footer: verseRef,
        route: 'verse',
        durationMs: verseDurationMs,
      },
      {
        id: 'devotional',
        image: IMAGES[1],
        kicker: 'Today’s Devotional',
        title: devotional.title,
        body: shortSummary(devotional.body),
        footer: 'Read devotional',
        route: 'devotional',
        durationMs: DEFAULT_SLIDE_MS,
      },
      {
        id: 'sabbath',
        image: IMAGES[2],
        kicker: hasLesson ? `Adult Sabbath School · Lesson ${lessonWeek}` : 'Adult Sabbath School',
        title: hasLesson ? lessonTitle : undefined,
        body: hasLesson
          ? lessonDayTitle || 'Open this week’s lesson'
          : 'No lesson downloaded yet. Open Sabbath School to download this quarter.',
        footer: hasLesson ? 'Read this week’s lesson' : 'Open Sabbath School',
        route: hasLesson ? 'sabbath' : 'sabbath-home',
        durationMs: DEFAULT_SLIDE_MS,
      },
      {
        id: 'reflection',
        image: IMAGES[3],
        kicker: 'Reflect',
        body: devotional.reflection,
        footer: 'Read devotional',
        route: 'devotional',
        durationMs: DEFAULT_SLIDE_MS,
      },
      {
        id: 'prayer',
        image: IMAGES[1],
        kicker: 'Prayer Point',
        body: devotional.prayerPoints[0] ?? devotional.reflection,
        footer: 'Read devotional',
        route: 'devotional',
        durationMs: DEFAULT_SLIDE_MS,
      },
    ];
  }, [verseText, verseRef, hasLesson, lessonWeek, lessonTitle, lessonDayTitle, devotional]);

  const slideCount = slides.length;

  const loopSlides = useMemo<LoopSlide[]>(() => {
    if (slides.length === 0) return [];
    const first = slides[0];
    const last = slides[slides.length - 1];
    return [
      { ...last, loopKey: `${last.id}-head` },
      ...slides.map((slide) => ({ ...slide, loopKey: slide.id })),
      { ...first, loopKey: `${first.id}-tail` },
    ];
  }, [slides]);

  const cardHeight = width ? Math.min(Math.max(Math.round(width * 0.64), 232), 320) : 240;

  const clearSettleTimer = useCallback(() => {
    if (settleTimer.current) {
      clearTimeout(settleTimer.current);
      settleTimer.current = null;
    }
  }, []);

  // Called once the carousel has stopped moving (or a fallback timeout has passed).
  // Works out which card is centered, jumps silently off a clone onto the real card,
  // then restarts the auto-advance timer for a full reading duration.
  const finishSettle = useCallback(
    (offsetX: number) => {
      if (!width || slideCount === 0) return;
      clearSettleTimer();
      draggingRef.current = false;
      programmaticTargetRef.current = null;

      const n = slideCount;
      let pos = Math.round(offsetX / width);
      if (pos < 0) pos = 0;
      if (pos > n + 1) pos = n + 1;

      let target = pos;
      let real = pos - 1;
      if (pos === 0) {
        target = n;
        real = n - 1;
      } else if (pos === n + 1) {
        target = 1;
        real = 0;
      }

      posRef.current = target;
      offsetRef.current = target * width;
      if (target !== pos) {
        listRef.current?.scrollToOffset({ offset: target * width, animated: false });
      }

      if (real !== indexRef.current) {
        indexRef.current = real;
        setIndex(real);
      }
      // Restart the per-slide timer for a full duration from when it settles.
      setTimerNonce((v) => v + 1);
    },
    [width, slideCount, clearSettleTimer]
  );

  useEffect(() => {
    return () => clearSettleTimer();
  }, [clearSettleTimer]);

  // Pause the auto-advance while Home is blurred or the app is in the background —
  // otherwise timers fire in a burst on return and leave a scroll animation half-done.
  useEffect(() => {
    if (active) return;
    clearSettleTimer();
    draggingRef.current = false;
    programmaticTargetRef.current = null;
  }, [active, clearSettleTimer]);

  // Put the list back on the real slide at the current pixel offset. Called when Home
  // regains focus/resizes and again after the native view reattaches, so returning from
  // another screen never leaves the carousel sitting on a clone/blank edge or stuck.
  const snapToCurrent = useCallback(() => {
    if (!active || !width || slideCount === 0) return;
    const n = slideCount;
    let pos = Math.round(posRef.current);
    if (!Number.isFinite(pos)) pos = 1;
    pos = Math.max(1, Math.min(n, pos));
    posRef.current = pos;
    offsetRef.current = pos * width;
    draggingRef.current = false;
    programmaticTargetRef.current = null;
    clearSettleTimer();
    listRef.current?.scrollToOffset({ offset: pos * width, animated: false });
    const real = pos - 1;
    if (real !== indexRef.current) {
      indexRef.current = real;
      setIndex(real);
    }
  }, [active, width, slideCount, clearSettleTimer]);

  // Re-snap to the real slide whenever the carousel becomes active again, the window
  // width changes (rotation, split-screen, returning from another app window), or the
  // list remeasures. The FlatList keeps the old pixel offset while card widths change,
  // which otherwise shows a half-swipe/blank edge for a frame.
  useLayoutEffect(() => {
    if (!active || !width || slideCount === 0) return;
    snapToCurrent();
    // Android detaches inactive tab views; when Home reattaches, the native ScrollView
    // can briefly reset before the first layout pass. Re-assert the offset after the tab
    // transition settles too (skipped if the user already started dragging).
    const raf = requestAnimationFrame(() => {
      if (!draggingRef.current) snapToCurrent();
    });
    const first = setTimeout(() => {
      if (!draggingRef.current) snapToCurrent();
    }, 120);
    const second = setTimeout(() => {
      if (!draggingRef.current) snapToCurrent();
    }, 360);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(first);
      clearTimeout(second);
    };
  }, [active, width, slideCount, snapToCurrent]);

  // One timer per slide instead of a fixed interval, so the Verse of the Day holds
  // longer and a manual swipe always gets the full duration of the card it lands on.
  useEffect(() => {
    if (!active || !width || slideCount === 0) return;
    const current = slides[Math.min(indexRef.current, slideCount - 1)];
    const delay = current?.durationMs ?? DEFAULT_SLIDE_MS;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    const timer = setTimeout(() => {
      if (draggingRef.current) {
        // A drag was interrupted before its end event arrived (screen change, frozen tab,
        // cancelled gesture). Re-check shortly instead of silently abandoning auto-advance
        // and leaving the carousel stuck on this card forever.
        retryTimer = setTimeout(() => setTimerNonce((v) => v + 1), 500);
        return;
      }
      const nextPos = Math.min(posRef.current + 1, slideCount + 1);
      posRef.current = nextPos;
      const targetOffset = nextPos * width;
      programmaticTargetRef.current = targetOffset;

      // Update the dot/timer optimistically; finishSettle confirms once motion stops.
      const real = (nextPos - 1) % slideCount;
      if (real !== indexRef.current) {
        indexRef.current = real;
        setIndex(real);
      }

      listRef.current?.scrollToOffset({ offset: targetOffset, animated: true });
      clearSettleTimer();
      settleTimer.current = setTimeout(() => {
        finishSettle(programmaticTargetRef.current ?? offsetRef.current);
      }, PROGRAMMATIC_SETTLE_FALLBACK_MS);
    }, delay);
    return () => {
      clearTimeout(timer);
      if (retryTimer) clearTimeout(retryTimer);
    };
  }, [active, index, timerNonce, width, slideCount, slides, clearSettleTimer, finishSettle]);

  const onLayout = (e: LayoutChangeEvent) => {
    const next = Math.round(e.nativeEvent.layout.width);
    if (next > 0 && next !== width) setWidth(next);
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offsetRef.current = e.nativeEvent.contentOffset.x;
  };

  const onScrollBeginDrag = () => {
    draggingRef.current = true;
    clearSettleTimer();
  };

  const onScrollEndDrag = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offsetRef.current = e.nativeEvent.contentOffset.x;
    clearSettleTimer();
    // If momentum never starts (slow release / short drag), settle shortly after.
    settleTimer.current = setTimeout(() => {
      finishSettle(offsetRef.current);
    }, DRAG_SETTLE_FALLBACK_MS);
  };

  const onMomentumScrollBegin = () => {
    clearSettleTimer();
  };

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    offsetRef.current = e.nativeEvent.contentOffset.x;
    finishSettle(e.nativeEvent.contentOffset.x);
  };

  const open = useCallback(() => {
    const slide = slides[indexRef.current];
    if (slide?.route === 'verse' && verse) {
      router.push({ pathname: '/bible/[book]/[chapter]', params: { book: verse.book, chapter: String(verse.chapter) } });
    } else if (slide?.route === 'sabbath' && sabbathLesson) {
      router.push({
        pathname: '/more/sabbath-school/[id]/[week]',
        params: { id: sabbathLesson.quarterId, week: String(sabbathLesson.week), day: String(sabbathLesson.day) },
      });
    } else if (slide?.route === 'sabbath-home') {
      router.push('/more/sabbath-school');
    } else if (slide?.route === 'devotional') {
      router.push('/more/devotional');
    }
  }, [slides, verse, sabbathLesson]);

  const renderSlide = useCallback(({ item }: { item: LoopSlide }) => {
    const bodySize =
      item.route === 'verse'
        ? item.body.length > 260
          ? 15
          : item.body.length > 180
            ? 17
            : item.body.length > 110
              ? 19
              : 21
        : item.body.length > 200
          ? 14
          : item.body.length > 120
            ? 15
            : 16;
    const titleSize = (item.title?.length ?? 0) > 40 ? 20 : (item.title?.length ?? 0) > 26 ? 23 : 26;

    return (
      <PressableScale onPress={open} scaleTo={0.985} style={{ width, height: cardHeight }}>
        <View style={{ width, height: cardHeight, borderRadius: theme.radius.lg, overflow: 'hidden', backgroundColor: '#0B1220' }}>
          <Image
            source={item.image}
            resizeMode="cover"
            fadeDuration={0}
            style={{ position: 'absolute', top: 0, left: 0, width, height: cardHeight }}
          />
          <LinearGradient
            colors={['rgba(4,8,16,0.06)', 'rgba(4,8,16,0.5)', 'rgba(4,8,16,0.9)']}
            locations={[0, 0.42, 1]}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
          />
          <View style={{ flex: 1, justifyContent: 'flex-end', padding: 18 }}>
            <View
              style={{
                alignSelf: 'flex-start',
                backgroundColor: 'rgba(255,255,255,0.18)',
                borderRadius: 999,
                paddingHorizontal: 10,
                paddingVertical: 5,
                marginBottom: 8,
              }}
            >
              <Label style={{ color: '#fff', fontSize: 10, letterSpacing: 1.1 }}>{item.kicker}</Label>
            </View>

            {item.title ? (
              <Text
                numberOfLines={2}
                ellipsizeMode="tail"
                style={{
                  fontFamily: theme.fontFamily.serifSemiBold,
                  fontSize: titleSize,
                  lineHeight: titleSize + 4,
                  color: '#fff',
                  marginBottom: 4,
                }}
              >
                {item.title}
              </Text>
            ) : null}

            <Text
              numberOfLines={item.title ? 3 : item.route === 'verse' ? 5 : 4}
              ellipsizeMode="tail"
              style={{
                fontFamily: item.route === 'verse' ? theme.fontFamily.serifRegular : theme.fontFamily.sansRegular,
                fontSize: bodySize,
                lineHeight: bodySize + 6,
                color: 'rgba(255,255,255,0.94)',
              }}
            >
              {item.body}
            </Text>

            {item.footer ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 10 }}>
                <Body
                  numberOfLines={1}
                  style={{
                    color: LINK_BLUE,
                    fontFamily: theme.fontFamily.sansSemiBold,
                    fontSize: 13,
                    flexShrink: 1,
                  }}
                >
                  {item.footer}
                </Body>
                <ChevronRight size={15} color={LINK_BLUE} />
              </View>
            ) : null}
          </View>
        </View>
      </PressableScale>
    );
  }, [width, cardHeight, theme, open]);

  return (
    <View onLayout={onLayout}>
      {width > 0 ? (
        <FlatList
          ref={listRef}
          data={loopSlides}
          horizontal
          pagingEnabled
          nestedScrollEnabled
          disableIntervalMomentum
          decelerationRate="fast"
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => item.loopKey}
          renderItem={renderSlide}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          initialScrollIndex={1}
          onScroll={onScroll}
          scrollEventThrottle={16}
          onScrollBeginDrag={onScrollBeginDrag}
          onScrollEndDrag={onScrollEndDrag}
          onMomentumScrollBegin={onMomentumScrollBegin}
          onMomentumScrollEnd={onMomentumScrollEnd}
          onContentSizeChange={() => {
            if (active && !draggingRef.current) snapToCurrent();
          }}
          initialNumToRender={loopSlides.length}
          windowSize={loopSlides.length + 1}
          removeClippedSubviews={false}
        />
      ) : (
        <View style={{ height: cardHeight }} />
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 10 }}>
        {slides.map((slide, i) => (
          <View
            key={slide.id}
            style={{
              width: i === index ? 18 : 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: i === index ? theme.colors.primary : theme.colors.border,
            }}
          />
        ))}
      </View>
    </View>
  );
}
