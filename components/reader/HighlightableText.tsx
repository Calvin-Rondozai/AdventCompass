import React, { useCallback, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Text, TextStyle, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { runOnJS } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { findScriptureRefs } from '@/database/scriptureRefs';
import { HIGHLIGHT_HEX, HighlightColor } from '@/database/highlights';
import type { VerseRef } from '@/components/bible/VersePopup';

export type HighlightRange = { startWord: number; endWord: number; color: HighlightColor };
type WordRect = { x: number; y: number; width: number; height: number };
type Band = { key: string; x: number; y: number; width: number; height: number; color: string };

export function tokenizeWords(text: string): { word: string; start: number; end: number }[] {
  const tokens: { word: string; start: number; end: number }[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) tokens.push({ word: m[0], start: m.index, end: m.index + m[0].length });
  return tokens;
}

export function sliceByWordRange(text: string, startWord: number, endWord: number): string {
  const words = tokenizeWords(text);
  if (!words.length) return '';
  const start = words[Math.max(0, startWord)]?.start ?? 0;
  const end = words[Math.min(words.length - 1, endWord)]?.end ?? text.length;
  return text.slice(start, end);
}

function bandsForRange(
  layouts: Map<number, WordRect>,
  start: number,
  end: number,
  color: string,
  keyPrefix: string
): Band[] {
  const rects: { idx: number; rect: WordRect }[] = [];
  for (let i = start; i <= end; i++) {
    const rect = layouts.get(i);
    if (rect) rects.push({ idx: i, rect });
  }
  if (rects.length === 0) return [];

  const lines: WordRect[][] = [];
  for (const { rect } of rects) {
    const line = lines.find((group) => Math.abs(group[0].y - rect.y) < 4);
    if (line) line.push(rect);
    else lines.push([rect]);
  }

  return lines.map((group, li) => {
    const x = Math.min(...group.map((r) => r.x));
    const right = Math.max(...group.map((r) => r.x + r.width));
    const y = Math.min(...group.map((r) => r.y));
    const height = Math.max(...group.map((r) => r.height));
    return { key: `${keyPrefix}-${li}`, x, y, width: Math.max(0, right - x), height, color };
  });
}

type Props = {
  text: string;
  blockIndex: number;
  highlights: HighlightRange[];
  pendingRange: { start: number; end: number } | null;
  pendingColor: string;
  linkColor: string;
  textStyle?: TextStyle;
  onPressRef: (ref: VerseRef) => void;
  onSelectionEnd: (blockIndex: number, start: number, end: number) => void;
  extraStyleForWord?: (start: number, end: number) => TextStyle | undefined;
  justify?: boolean; // kept so existing call sites compile; overlays fill gaps instead of CSS justify
};

export function HighlightableText({
  text,
  blockIndex,
  highlights,
  pendingRange,
  pendingColor,
  linkColor,
  textStyle,
  onPressRef,
  onSelectionEnd,
  extraStyleForWord,
}: Props) {
  const theme = useTheme();
  const swatchHex = HIGHLIGHT_HEX[theme.scheme];
  // Fall back to the theme's text color (white in dark mode) so no caller can
  // accidentally leave word nodes on React Native's default black.
  const baseTextColor = textStyle?.color ?? theme.colors.text;
  const words = useMemo(() => tokenizeWords(text), [text]);
  const refs = useMemo(() => findScriptureRefs(text), [text]);

  const refBoundsForWord = useMemo(() => {
    const map = new Map<number, [number, number]>();
    refs.forEach((ref) => {
      let first = -1;
      let last = -1;
      words.forEach((w, idx) => {
        if (w.start >= ref.start && w.start < ref.end) {
          if (first === -1) first = idx;
          last = idx;
        }
      });
      if (first !== -1) {
        for (let idx = first; idx <= last; idx++) map.set(idx, [first, last]);
      }
    });
    return map;
  }, [refs, words]);

  const refForWord = useMemo(() => {
    const map = new Map<number, VerseRef>();
    refs.forEach((ref) => {
      words.forEach((w, idx) => {
        if (w.start >= ref.start && w.start < ref.end) {
          map.set(idx, { book: ref.book, chapter: ref.chapter, verse: ref.verse, verseEnd: ref.verseEnd });
        }
      });
    });
    return map;
  }, [refs, words]);

  const layoutsRef = useRef<Map<number, WordRect>>(new Map());
  const originRef = useRef({ x: 0, y: 0 });
  const containerRef = useRef<View>(null);
  const liveAnchorRef = useRef<number | null>(null);
  const liveCurrentRef = useRef<number | null>(null);
  const handleSideRef = useRef<'start' | 'end' | null>(null);
  const [liveAnchor, setLiveAnchor] = useState<number | null>(null);
  const [liveCurrent, setLiveCurrent] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [layoutTick, setLayoutTick] = useState(0);

  const findNearestWord = useCallback((x: number, y: number): number | null => {
    let best: number | null = null;
    let bestDist = Infinity;
    layoutsRef.current.forEach((rect, idx) => {
      const withinRow = y >= rect.y - 4 && y <= rect.y + rect.height + 4;
      const cx = rect.x + rect.width / 2;
      const cy = rect.y + rect.height / 2;
      const dx = x - cx;
      const dy = withinRow ? 0 : y - cy;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = idx;
      }
    });
    return best;
  }, []);

  const clampRange = useCallback(
    (start: number, end: number): [number, number] => {
      let a = Math.min(start, end);
      let b = Math.max(start, end);
      a = refBoundsForWord.get(a)?.[0] ?? a;
      b = refBoundsForWord.get(b)?.[1] ?? b;
      return [a, b];
    },
    [refBoundsForWord]
  );

  const handleBegin = useCallback(
    (x: number, y: number) => {
      const idx = findNearestWord(x, y);
      if (idx == null) return;
      liveAnchorRef.current = idx;
      liveCurrentRef.current = idx;
      setLiveAnchor(idx);
      setLiveCurrent(idx);
      setDragging(true);
    },
    [findNearestWord]
  );

  const handleUpdate = useCallback(
    (x: number, y: number) => {
      const idx = findNearestWord(x, y);
      if (idx == null) return;
      liveCurrentRef.current = idx;
      setLiveCurrent(idx);
    },
    [findNearestWord]
  );

  const handleEnd = useCallback(() => {
    setDragging(false);
    const anchor = liveAnchorRef.current;
    const current = liveCurrentRef.current;
    if (anchor != null && current != null) {
      const [start, end] = clampRange(anchor, current);
      onSelectionEnd(blockIndex, start, end);
    }
    liveAnchorRef.current = null;
    liveCurrentRef.current = null;
    setLiveAnchor(null);
    setLiveCurrent(null);
  }, [clampRange, blockIndex, onSelectionEnd]);

  const measureOrigin = useCallback(() => {
    containerRef.current?.measureInWindow((x, y) => {
      originRef.current = { x, y };
    });
  }, []);

  const beginHandle = useCallback(
    (side: 'start' | 'end') => {
      handleSideRef.current = side;
      measureOrigin();
    },
    [measureOrigin]
  );

  const moveHandle = useCallback(
    (absoluteX: number, absoluteY: number) => {
      const idx = findNearestWord(absoluteX - originRef.current.x, absoluteY - originRef.current.y);
      if (idx == null || !pendingRange) return;
      const next =
        handleSideRef.current === 'start' ? clampRange(idx, pendingRange.end) : clampRange(pendingRange.start, idx);
      onSelectionEnd(blockIndex, next[0], next[1]);
    },
    [findNearestWord, pendingRange, clampRange, onSelectionEnd, blockIndex]
  );

  const handleTapRef = useCallback(
    (x: number, y: number) => {
      const idx = findNearestWord(x, y);
      if (idx == null) return;
      const ref = refForWord.get(idx);
      if (ref) onPressRef(ref);
    },
    [findNearestWord, refForWord, onPressRef]
  );

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .activateAfterLongPress(350)
        .onStart((e) => runOnJS(handleBegin)(e.x, e.y))
        .onUpdate((e) => runOnJS(handleUpdate)(e.x, e.y))
        .onEnd(() => runOnJS(handleEnd)()),
    [handleBegin, handleUpdate, handleEnd]
  );

  const tap = useMemo(() => Gesture.Tap().onEnd((e) => runOnJS(handleTapRef)(e.x, e.y)), [handleTapRef]);
  const composedGesture = useMemo(() => Gesture.Race(pan, tap), [pan, tap]);

  const startHandlePan = useMemo(
    () =>
      Gesture.Pan()
        .onStart(() => runOnJS(beginHandle)('start'))
        .onUpdate((e) => runOnJS(moveHandle)(e.absoluteX, e.absoluteY)),
    [beginHandle, moveHandle]
  );
  const endHandlePan = useMemo(
    () =>
      Gesture.Pan()
        .onStart(() => runOnJS(beginHandle)('end'))
        .onUpdate((e) => runOnJS(moveHandle)(e.absoluteX, e.absoluteY)),
    [beginHandle, moveHandle]
  );

  let liveStart: number | null = null;
  let liveEnd: number | null = null;
  if (dragging && liveAnchor != null && liveCurrent != null) {
    [liveStart, liveEnd] = clampRange(liveAnchor, liveCurrent);
  }

  const visibleStart = liveStart ?? pendingRange?.start ?? null;
  const visibleEnd = liveEnd ?? pendingRange?.end ?? null;
  const startRect = visibleStart != null ? layoutsRef.current.get(visibleStart) : undefined;
  const endRect = visibleEnd != null ? layoutsRef.current.get(visibleEnd) : undefined;
  const showHandles = !!pendingRange && !dragging && startRect && endRect;

  const overlayBands = useMemo(() => {
    const bands: Band[] = [];
    highlights.forEach((h, hi) => {
      const start = h.startWord === -1 ? 0 : h.startWord;
      const end = h.startWord === -1 ? words.length - 1 : h.endWord;
      bands.push(...bandsForRange(layoutsRef.current, start, end, swatchHex[h.color], `h${hi}`));
    });
    if (visibleStart != null && visibleEnd != null) {
      bands.push(...bandsForRange(layoutsRef.current, visibleStart, visibleEnd, pendingColor, 'pending'));
    }
    return bands;
    // layoutTick forces a recompute after word positions are known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlights, visibleStart, visibleEnd, pendingColor, swatchHex, words.length, layoutTick]);

  return (
    <GestureDetector gesture={composedGesture}>
      <View ref={containerRef} collapsable={false} style={{ width: '100%' }}>
        {overlayBands.map((band) => (
          <View
            key={band.key}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: band.x,
              top: band.y,
              width: band.width,
              height: band.height,
              backgroundColor: band.color,
              borderRadius: 2,
            }}
          />
        ))}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: '100%' }}>
          {words.map((w, idx) => {
            const ref = refForWord.get(idx);
            const extraStyle = extraStyleForWord?.(w.start, w.end);
            return (
              <Text
                key={idx}
                onLayout={(e: LayoutChangeEvent) => {
                  const { x, y, width, height } = e.nativeEvent.layout;
                  layoutsRef.current.set(idx, { x, y, width, height });
                  if (idx === words.length - 1) setLayoutTick((n) => n + 1);
                }}
                style={[
                  { color: baseTextColor },
                  textStyle,
                  extraStyle,
                  {
                    color: ref ? linkColor : extraStyle?.color ?? baseTextColor,
                    textDecorationLine: ref ? 'underline' : 'none',
                  },
                ]}
              >
                {w.word}{' '}
              </Text>
            );
          })}
        </View>
        {showHandles ? (
          <>
            <GestureDetector gesture={startHandlePan}>
              <View
                hitSlop={12}
                style={{
                  position: 'absolute',
                  left: startRect.x - 8,
                  top: startRect.y + startRect.height - 4,
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  backgroundColor: theme.colors.primary,
                  borderWidth: 2,
                  borderColor: theme.colors.surface,
                  zIndex: 4,
                }}
              />
            </GestureDetector>
            <GestureDetector gesture={endHandlePan}>
              <View
                hitSlop={12}
                style={{
                  position: 'absolute',
                  left: endRect.x + endRect.width - 8,
                  top: endRect.y + endRect.height - 4,
                  width: 16,
                  height: 16,
                  borderRadius: 8,
                  backgroundColor: theme.colors.primary,
                  borderWidth: 2,
                  borderColor: theme.colors.surface,
                  zIndex: 4,
                }}
              />
            </GestureDetector>
          </>
        ) : null}
      </View>
    </GestureDetector>
  );
}
