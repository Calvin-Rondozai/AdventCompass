import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';

import { useTheme } from '@/theme/ThemeProvider';
import { BIBLE_BOOKS, BibleBook } from '@/database/bibleBooks';
import { getChapterVerseCount } from '@/database/bible';
import { getLocalizedBookName, getShortBookName } from '@/database/bookNames';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';
import { FLOATING_TAB_SCROLL_PADDING } from '@/hooks/useTabBarVisibility';
import { CONTENT_MAX_WIDTH } from '@/hooks/useBreakpoint';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label } from '@/components/ui/Typography';

type PickerTab = 'book' | 'chapter' | 'verse';
const TABS: { key: PickerTab; label: string }[] = [
  { key: 'book', label: 'BOOK' },
  { key: 'chapter', label: 'CHAPTER' },
  { key: 'verse', label: 'VERSE' },
];

type Props = {
  // Both omitted (the Bible tab's own home screen — no book chosen yet) starts on the
  // BOOK tab; both provided (deep-linked from the chapter reading header, the book list,
  // search's "go to book") starts on CHAPTER with that book/chapter pre-selected —
  // matches app/(tabs)/bible/[book].tsx's previous single-screen behavior.
  initialBook?: string;
  initialChapter?: number;
};

export function ReferencePicker({ initialBook, initialChapter }: Props) {
  const theme = useTheme();
  const db = useSQLiteContext();
  const { translation } = useBibleTranslation();
  const [activeTab, setActiveTab] = useState<PickerTab>(initialBook ? 'chapter' : 'book');
  const [selectedBook, setSelectedBook] = useState(initialBook ?? '');
  const [selectedChapter, setSelectedChapter] = useState<number | null>(initialChapter ?? null);
  const [verseCount, setVerseCount] = useState(0);
  const [measuredWidth, setMeasuredWidth] = useState(0);

  // Re-sync when the host screen is re-entered with different initial values (e.g.
  // tapping a different chapter's header while already on this route) rather than
  // relying on a remount that may not happen.
  useEffect(() => {
    setSelectedBook(initialBook ?? '');
    setSelectedChapter(initialChapter ?? null);
    setActiveTab(initialBook ? 'chapter' : 'book');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialBook, initialChapter]);

  const bookInfo = useMemo(() => BIBLE_BOOKS.find((b) => b.name === selectedBook), [selectedBook]);
  const chapters = useMemo(() => Array.from({ length: bookInfo?.chapters ?? 0 }, (_, i) => i + 1), [bookInfo]);

  useEffect(() => {
    let cancelled = false;
    if (activeTab !== 'verse' || selectedChapter == null || !selectedBook) return;
    getChapterVerseCount(db, translation, selectedBook, selectedChapter)
      .then((count) => {
        if (!cancelled) setVerseCount(count);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [db, translation, selectedBook, selectedChapter, activeTab]);

  const handleSelectBook = useCallback((name: string) => {
    setSelectedBook(name);
    setSelectedChapter(null);
    setActiveTab('chapter');
  }, []);

  // Primary flow matches the reference: BOOK -> CHAPTER -> VERSE, one tap at a time —
  // tapping a chapter number moves on to the VERSE tab instead of jumping straight into
  // the reading screen. Long-pressing skips verse selection for anyone who just wants the
  // chapter (the old primary behavior), kept as a quick shortcut.
  const handleSelectChapter = useCallback((chapter: number) => {
    setSelectedChapter(chapter);
    setActiveTab('verse');
  }, []);

  const handleQuickJumpToChapter = useCallback((chapter: number) => {
    router.push({ pathname: '/bible/[book]/[chapter]', params: { book: selectedBook, chapter: String(chapter) } });
  }, [selectedBook]);

  const handleSelectVerse = useCallback((verse: number) => {
    if (selectedChapter == null) return;
    router.push({
      pathname: '/bible/[book]/[chapter]',
      params: { book: selectedBook, chapter: String(selectedChapter), verse: String(verse) },
    });
  }, [selectedBook, selectedChapter]);

  const { width: windowWidth } = useWindowDimensions();
  const gridWidth = Math.min(measuredWidth || windowWidth, CONTENT_MAX_WIDTH);
  const gridPadding = theme.spacing.lg * 2;
  const gridContentWidth = Math.max(0, gridWidth - gridPadding);
  const bookColumns = 5;
  const bookGap = theme.spacing.xs;
  const bookCellWidth = (gridContentWidth - bookGap * (bookColumns - 1)) / bookColumns;
  // Keep the chapter and verse circles compact instead of letting them balloon on wider
  // phones/tablets. Both grids use the same target diameter and gap so they render at
  // identical sizes, and the column count grows to fill the available width.
  const circleTarget = 40;
  const circleGap = theme.spacing.sm;
  const circleColumns = Math.max(
    4,
    Math.ceil((gridContentWidth + circleGap) / (circleTarget + circleGap))
  );
  const circleSize = Math.floor((gridContentWidth - circleGap * (circleColumns - 1)) / circleColumns);
  const chapterColumns = circleColumns;
  const chapterGap = circleGap;
  const chapterCellSize = circleSize;
  const verseColumns = circleColumns;
  const verseGap = circleGap;
  const verseCellSize = circleSize;
  const bookGridInner = bookColumns * bookCellWidth + bookGap * (bookColumns - 1);
  const circleGridInner = circleColumns * circleSize + circleGap * (circleColumns - 1);
  const bookSidePad = Math.max(theme.spacing.lg, (gridWidth - bookGridInner) / 2);
  const circleSidePad = Math.max(theme.spacing.lg, (gridWidth - circleGridInner) / 2);

  return (
    <View style={{ flex: 1, width: '100%', alignSelf: 'center' }} onLayout={(e) => {
      const width = e.nativeEvent.layout.width;
      if (width > 0 && Math.abs(width - measuredWidth) > 1) setMeasuredWidth(width);
    }}>
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: theme.colors.surface,
        }}
      >
        {TABS.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              onPress={() => setActiveTab(tab.key)}
              style={{ flex: 1, alignItems: 'center', paddingVertical: theme.spacing.md }}
            >
              <Label style={{ color: isActive ? theme.colors.accent : theme.colors.textMuted }}>{tab.label}</Label>
              <View
                style={{
                  marginTop: theme.spacing.xs,
                  height: 2,
                  width: '60%',
                  borderRadius: theme.radius.pill,
                  backgroundColor: isActive ? theme.colors.accent : 'transparent',
                }}
              />
            </Pressable>
          );
        })}
      </View>

      {activeTab === 'book' && (
        <FlatList
          data={BIBLE_BOOKS}
          keyExtractor={(item) => item.name}
          numColumns={bookColumns}
          contentContainerStyle={{
            paddingVertical: theme.spacing.lg,
            paddingHorizontal: bookSidePad,
            paddingBottom: FLOATING_TAB_SCROLL_PADDING,
            alignSelf: 'center',
            width: '100%',
          }}
          columnWrapperStyle={{ gap: bookGap }}
          renderItem={({ item }) => (
            <BookPill
              book={item}
              width={bookCellWidth}
              label={getShortBookName(translation, item.name)}
              isSelected={item.name === selectedBook}
              onPress={() => handleSelectBook(item.name)}
            />
          )}
        />
      )}

      {activeTab === 'chapter' && (
        <FlatList
          key={`chapter-${chapterColumns}`}
          data={chapters}
          keyExtractor={(n) => String(n)}
          numColumns={chapterColumns}
          contentContainerStyle={{
            paddingVertical: theme.spacing.lg,
            paddingHorizontal: circleSidePad,
            paddingBottom: FLOATING_TAB_SCROLL_PADDING,
            alignSelf: 'center',
            width: '100%',
          }}
          columnWrapperStyle={{ gap: chapterGap }}
          ListHeaderComponent={
            selectedBook ? (
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: theme.spacing.md,
                }}
              >
                <Body style={{ fontFamily: theme.fontFamily.sansSemiBold }}>
                  {getLocalizedBookName(translation, selectedBook)}
                </Body>
                <Label style={{ color: theme.colors.textFaint }}>Hold to jump straight in</Label>
              </View>
            ) : null
          }
          renderItem={({ item }) => {
            const isCurrent = selectedChapter === item;
            return (
              <PressableScale
                onPress={() => handleSelectChapter(item)}
                onLongPress={() => handleQuickJumpToChapter(item)}
                scaleTo={0.94}
                hitSlop={4}
                style={{ width: chapterCellSize, marginBottom: theme.spacing.sm }}
              >
                <View
                  style={{
                    width: chapterCellSize,
                    height: chapterCellSize,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isCurrent ? theme.colors.primary : theme.colors.surface,
                    borderRadius: theme.radius.pill,
                    ...theme.shadow.subtle,
                  }}
                >
                  <Body
                    style={{
                      fontFamily: theme.fontFamily.sansSemiBold,
                      color: isCurrent ? theme.colors.onPrimary : theme.colors.text,
                    }}
                  >
                    {item}
                  </Body>
                </View>
              </PressableScale>
            );
          }}
        />
      )}

      {activeTab === 'verse' && (
        selectedChapter == null ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.spacing.lg }}>
            <Body style={{ color: theme.colors.textMuted, textAlign: 'center', marginBottom: theme.spacing.lg }}>
              Choose a chapter first, then come back to jump straight to a verse.
            </Body>
            <PressableScale onPress={() => setActiveTab('chapter')} scaleTo={0.97}>
              <View
                style={{
                  backgroundColor: theme.colors.primary,
                  borderRadius: theme.radius.md,
                  paddingVertical: theme.spacing.sm + 2,
                  paddingHorizontal: theme.spacing.lg,
                }}
              >
                <Body style={{ color: theme.colors.onPrimary, fontFamily: theme.fontFamily.sansSemiBold }}>
                  Pick a Chapter
                </Body>
              </View>
            </PressableScale>
          </View>
        ) : (
          <FlatList
            key={`verse-${verseColumns}`}
            data={Array.from({ length: verseCount }, (_, i) => i + 1)}
            keyExtractor={(n) => String(n)}
            numColumns={verseColumns}
            contentContainerStyle={{
              paddingVertical: theme.spacing.lg,
              paddingHorizontal: circleSidePad,
              paddingBottom: FLOATING_TAB_SCROLL_PADDING,
              alignSelf: 'center',
              width: '100%',
            }}
            columnWrapperStyle={{ gap: verseGap }}
            ListHeaderComponent={
              <Body style={{ fontFamily: theme.fontFamily.sansSemiBold, marginBottom: theme.spacing.md }}>
                {getLocalizedBookName(translation, selectedBook)} {selectedChapter}
              </Body>
            }
            renderItem={({ item }) => (
              <PressableScale
                onPress={() => handleSelectVerse(item)}
                scaleTo={0.9}
                hitSlop={4}
                style={{ width: verseCellSize, marginBottom: theme.spacing.sm }}
              >
                <View
                  style={{
                    width: verseCellSize,
                    height: verseCellSize,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: theme.colors.surfaceMuted,
                    borderRadius: theme.radius.pill,
                  }}
                >
                  <Body style={{ fontFamily: theme.fontFamily.sansSemiBold, fontSize: theme.fontSize.sm }}>{item}</Body>
                </View>
              </PressableScale>
            )}
          />
        )
      )}
    </View>
  );
}

function BookPill({
  book,
  width,
  label,
  isSelected,
  onPress,
}: {
  book: BibleBook;
  width: number;
  label: string;
  isSelected: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const tint = book.testament === 'new' ? theme.colors.accent : theme.colors.primary;

  return (
    <PressableScale onPress={onPress} scaleTo={0.94} style={{ width, marginBottom: theme.spacing.xs }}>
      <View
        style={{
          minHeight: 38,
          width,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 4,
          paddingVertical: 4,
          borderRadius: theme.radius.pill,
          backgroundColor: theme.colors.surfaceMuted,
          borderWidth: isSelected ? 1.5 : 0,
          borderColor: tint,
        }}
      >
        <Body
          numberOfLines={1}
          style={{
            textAlign: 'center',
            fontFamily: theme.fontFamily.sansBold,
            fontSize: theme.fontSize.sm,
            color: tint,
          }}
        >
          {label}
        </Body>
      </View>
    </PressableScale>
  );
}
