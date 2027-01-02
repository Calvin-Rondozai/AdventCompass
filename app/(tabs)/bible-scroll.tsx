import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Pressable,
  Share,
  Text,
  useWindowDimensions,
  View,
  ViewToken,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useNavigation } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { MotiView } from 'moti';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Bookmark, ChevronLeft, Heart, SendIcon } from '@/components/ui/Icon';
import { IconTip } from '@/components/ui/IconTip';
import { BibleScrollIntro } from '@/components/ui/BibleScrollIntro';
import { ConfettiBurst } from '@/components/ui/ConfettiBurst';
import { PageLoader } from '@/components/ui/PageLoader';
import { PressableScale } from '@/components/ui/PressableScale';
import { Body, Label } from '@/components/ui/Typography';
import {
  getLikedScrollIds,
  getSavedScrollCards,
  getSavedScrollIds,
  loadScrollBatch,
  recordScrollEvent,
  toggleScrollLike,
  toggleScrollSave,
  type ScrollCard,
} from '@/database/bibleScroll';
import { getKv, setKv } from '@/database/kv';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';
import { useUsageTracker } from '@/hooks/useUsageTracker';
import { useTheme } from '@/theme/ThemeProvider';
import { withPlayStoreLink } from '@/constants/legal';

const INTRO_SEEN_KEY = 'bible_scroll_intro_seen';

const KIND_COPY: Record<ScrollCard['kind'], string> = {
  verse: 'Scripture',
  promise: 'Promise',
  egw: 'Quotation',
};

const GRADIENTS: Record<ScrollCard['kind'], [string, string][]> = {
  verse: [
    ['#0F2A4A', '#1D4E89'],
    ['#123524', '#1E6B48'],
    ['#2A184B', '#5B2C8B'],
    ['#1A365D', '#2B6CB0'],
    ['#1C1917', '#44403C'],
    ['#134E4A', '#0F766E'],
  ],
  promise: [
    ['#4C1D95', '#7C3AED'],
    ['#9A3412', '#C2410C'],
    ['#9F1239', '#E11D48'],
    ['#1E3A5F', '#2563EB'],
    ['#365314', '#65A30D'],
    ['#6B21A8', '#A855F7'],
  ],
  egw: [
    ['#5C3A1E', '#B7791F'],
    ['#3F2E1C', '#8B5E34'],
    ['#4A280D', '#C05621'],
    ['#292524', '#78716C'],
    ['#44403C', '#A16207'],
    ['#3F3F46', '#A8A29E'],
  ],
};

function openCard(card: ScrollCard) {
  if (card.kind === 'egw' && card.egwCode && card.chapter != null) {
    router.push({
      pathname: '/more/egw/[code]/[number]',
      params: { code: card.egwCode, number: String(card.chapter) },
    });
    return;
  }
  if (card.book && card.chapter != null) {
    router.push({
      pathname: '/bible/[book]/[chapter]',
      params: { book: card.book, chapter: String(card.chapter) },
    });
  }
}

export default function BibleScrollScreen() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { translation, loaded: translationLoaded } = useBibleTranslation();
  useUsageTracker('bible_scroll');

  const [cards, setCards] = useState<ScrollCard[]>([]);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [saved, setSaved] = useState<Set<string>>(new Set());
  const [savedList, setSavedList] = useState<ScrollCard[]>([]);
  const [showSaved, setShowSaved] = useState(false);
  const [burstId, setBurstId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [showIntro, setShowIntro] = useState(false);

  const cardsRef = useRef<ScrollCard[]>([]);
  const loadingMore = useRef(false);
  const lastTap = useRef(0);
  const visibleId = useRef<string | null>(null);
  const visibleSince = useRef(0);
  const shownHint = useRef(true);
  // Pending burst-clear timers; cleared on unmount so a screen leave doesn't
  // leave a stray setTimeout firing setState on an unmounted component.
  const burstTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const goHome = useCallback(() => {
    router.navigate('/');
  }, []);

  const dismissIntro = useCallback(() => {
    setShowIntro(false);
    setKv(db, INTRO_SEEN_KEY, '1').catch(() => {});
  }, [db]);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showIntro) {
        dismissIntro();
        return true;
      }
      if (showSaved) {
        setShowSaved(false);
        return true;
      }
      goHome();
      return true;
    });
    return () => sub.remove();
  }, [dismissIntro, goHome, showIntro, showSaved]);

  const flushDwell = useCallback(
    (card: ScrollCard | undefined) => {
      if (!card) return;
      const ms = Date.now() - visibleSince.current;
      if (ms > 4000) recordScrollEvent(db, card, 'dwell').catch(() => {});
      else if (ms > 0 && ms < 700) recordScrollEvent(db, card, 'skip').catch(() => {});
    },
    [db]
  );

  const appendBatch = useCallback(async () => {
    if (loadingMore.current) return;
    loadingMore.current = true;
    try {
      const next = await loadScrollBatch(
        db,
        translation,
        cardsRef.current.map((c) => c.id),
        cardsRef.current.length === 0 ? 10 : 12
      );
      if (next.length) {
        cardsRef.current = [...cardsRef.current, ...next];
        setCards(cardsRef.current);
      }
    } finally {
      loadingMore.current = false;
    }
  }, [db, translation]);

  useEffect(() => {
    if (!translationLoaded) return;
    let cancelled = false;
    (async () => {
      try {
        const [likes, saves, introSeen] = await Promise.all([
          getLikedScrollIds(db),
          getSavedScrollIds(db),
          getKv(db, INTRO_SEEN_KEY),
        ]);
        if (cancelled) return;
        setLiked(likes);
        setSaved(saves);
        await appendBatch();
        if (!cancelled) {
          setReady(true);
          if (introSeen !== '1') setShowIntro(true);
        }
      } catch (error) {
        console.error('Failed to load Bible Scroll', error);
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [appendBatch, db, translationLoaded]);

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const next = viewableItems[0]?.item as ScrollCard | undefined;
    if (!next || next.id === visibleId.current) return;
    const prev = cardsRef.current.find((c) => c.id === visibleId.current);
    flushDwell(prev);
    visibleId.current = next.id;
    visibleSince.current = Date.now();
  }).current;

  const burstClearTimer = (cardId: string) => {
    setBurstId(cardId);
    const t = setTimeout(() => setBurstId((id) => (id === cardId ? null : id)), 700);
    burstTimersRef.current.add(t);
  };

  useEffect(() => {
    const timers = burstTimersRef.current;
    return () => {
      for (const t of timers) clearTimeout(t);
    };
  }, []);

  const likeCard = async (card: ScrollCard, forceOn = false) => {
    if (forceOn && liked.has(card.id)) {
      burstClearTimer(card.id);
      return;
    }
    try {
      const on = await toggleScrollLike(db, card);
      setLiked((prev) => {
        const next = new Set(prev);
        if (on) next.add(card.id);
        else next.delete(card.id);
        return next;
      });
      if (on) {
        burstClearTimer(card.id);
      }
    } catch (error) {
      console.error('Failed to toggle scroll like', error);
    }
  };

  const saveCard = async (card: ScrollCard) => {
    try {
      const on = await toggleScrollSave(db, card);
      setSaved((prev) => {
        const next = new Set(prev);
        if (on) next.add(card.id);
        else next.delete(card.id);
        return next;
      });
    } catch (error) {
      console.error('Failed to toggle scroll save', error);
    }
  };

  const shareCard = async (card: ScrollCard) => {
    await Share.share({
      message: withPlayStoreLink(`“${card.text}”\n\n— ${card.attribution}\n\nShared from AdventCompass Bible Scroll`),
    }).catch(() => {});
    recordScrollEvent(db, card, 'share').catch(() => {});
  };

  const openSaved = async () => {
    try {
      const list = await getSavedScrollCards(db);
      setSavedList(list);
      setShowSaved(true);
    } catch (error) {
      console.error('Failed to load saved cards', error);
    }
  };

  const onCardPress = (card: ScrollCard) => {
    const now = Date.now();
    if (now - lastTap.current < 280) {
      likeCard(card, true);
    }
    lastTap.current = now;
  };

  const renderItem = ({ item, index }: { item: ScrollCard; index: number }) => {
    const palette = GRADIENTS[item.kind][item.colorIndex % GRADIENTS[item.kind].length];
    const isLiked = liked.has(item.id);
    const isSaved = saved.has(item.id);
    const fontSize = item.text.length > 280 ? 22 : item.text.length > 160 ? 26 : 30;
    const chromeBottom = insets.bottom + 36;

    return (
      <Pressable onPress={() => onCardPress(item)} style={{ height }}>
        <LinearGradient colors={palette} style={{ flex: 1, paddingHorizontal: 28 }}>
          <View style={{ flex: 1, justifyContent: 'center', paddingRight: 56, paddingTop: insets.top + 36 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
              <View
                style={{
                  backgroundColor: 'rgba(255,255,255,0.16)',
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}
              >
                <Label style={{ color: '#fff', fontSize: 12, letterSpacing: 0.6 }}>{item.topicLabel}</Label>
              </View>
              <View
                style={{
                  backgroundColor: 'rgba(255,255,255,0.1)',
                  borderRadius: 999,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                }}
              >
                <Label style={{ color: 'rgba(255,255,255,0.85)', fontSize: 12, letterSpacing: 0.6 }}>
                  {KIND_COPY[item.kind]}
                </Label>
              </View>
            </View>

            <Text
              style={{
                fontFamily: theme.fontFamily.serifRegular,
                fontSize,
                lineHeight: fontSize + 10,
                color: '#FFFFFF',
              }}
            >
              “{item.text}”
            </Text>

            <PressableScale onPress={() => openCard(item)} style={{ marginTop: 22, alignSelf: 'flex-start' }}>
              <Body
                style={{
                  color: 'rgba(255,255,255,0.86)',
                  fontFamily: theme.fontFamily.sansSemiBold,
                  textDecorationLine: 'underline',
                }}
              >
                {item.attribution}
              </Body>
            </PressableScale>
          </View>

          <View
            style={{
              position: 'absolute',
              right: 14,
              bottom: chromeBottom,
              alignItems: 'center',
              gap: 18,
            }}
          >
            <IconTip label="Like" onPress={() => likeCard(item)} style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: 'rgba(0,0,0,0.22)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Heart size={28} color={isLiked ? '#FB7185' : '#fff'} fill={isLiked ? '#FB7185' : 'transparent'} />
              </View>
              <Label style={{ color: '#fff', marginTop: 4, fontSize: 11 }}>{isLiked ? 'Loved' : 'Like'}</Label>
            </IconTip>

            <IconTip label="Share" onPress={() => shareCard(item)} style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: 'rgba(0,0,0,0.22)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <SendIcon size={24} color="#fff" />
              </View>
              <Label style={{ color: '#fff', marginTop: 4, fontSize: 11 }}>Share</Label>
            </IconTip>

            <IconTip label="Save" onPress={() => saveCard(item)} style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 24,
                  backgroundColor: 'rgba(0,0,0,0.22)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bookmark size={26} color={isSaved ? '#FBBF24' : '#fff'} fill={isSaved ? '#FBBF24' : 'transparent'} />
              </View>
              <Label style={{ color: '#fff', marginTop: 4, fontSize: 11 }}>{isSaved ? 'Saved' : 'Save'}</Label>
            </IconTip>
          </View>

          <View
            style={{
              position: 'absolute',
              left: 24,
              bottom: chromeBottom,
              backgroundColor: 'rgba(0,0,0,0.28)',
              borderRadius: 999,
              paddingHorizontal: 12,
              paddingVertical: 6,
            }}
          >
            <Label style={{ color: 'rgba(255,255,255,0.88)', fontSize: 11, letterSpacing: 1.2 }}>AdventCompass</Label>
          </View>

          {index === 0 && shownHint.current ? (
            <MotiView
              from={{ opacity: 0.2, translateY: 8 }}
              animate={{ opacity: 1, translateY: 0 }}
              transition={{ type: 'timing', duration: 900, loop: true }}
              style={{ position: 'absolute', bottom: chromeBottom, left: 0, right: 70, alignItems: 'center' }}
            >
              <Label style={{ color: 'rgba(255,255,255,0.72)' }}>Swipe up for the next blessing</Label>
            </MotiView>
          ) : null}

          <ConfettiBurst active={burstId === item.id} />
          {burstId === item.id ? (
            <MotiView
              pointerEvents="none"
              from={{ opacity: 1, scale: 0.4 }}
              animate={{ opacity: 0, scale: 1.6 }}
              transition={{ type: 'timing', duration: 520 }}
              style={{ position: 'absolute', alignSelf: 'center', top: '42%' }}
            >
              <Heart size={88} color="#FB7185" fill="#FB7185" />
            </MotiView>
          ) : null}
        </LinearGradient>
      </Pressable>
    );
  };

  if (!ready) return <PageLoader />;

  return (
    <View style={{ flex: 1, backgroundColor: '#0B1220' }}>
      <FlatList
        data={cards}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        snapToInterval={height}
        decelerationRate="fast"
        disableIntervalMomentum
        getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={{ itemVisiblePercentThreshold: 70 }}
        onEndReached={appendBatch}
        onEndReachedThreshold={0.6}
        extraData={`${liked.size}-${saved.size}-${burstId}`}
      />

      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          top: insets.top + 4,
          left: 8,
          right: 8,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <IconTip label="Back" onPress={goHome} style={{ padding: 8 }}>
          <ChevronLeft size={30} color="#fff" />
        </IconTip>
        <View
          style={{
            backgroundColor: 'rgba(0,0,0,0.28)',
            borderRadius: 999,
            paddingHorizontal: 14,
            paddingVertical: 6,
          }}
        >
          <Label style={{ color: '#fff', fontFamily: theme.fontFamily.sansSemiBold }}>For you</Label>
        </View>
        <IconTip label="Saved" onPress={openSaved} style={{ padding: 8 }}>
          <Bookmark size={26} color="#fff" fill={showSaved ? '#fff' : 'transparent'} />
        </IconTip>
      </View>

      {showSaved ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            bottom: 0,
            backgroundColor: 'rgba(8,10,18,0.94)',
            paddingTop: insets.top + 12,
            paddingHorizontal: theme.spacing.lg,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Label style={{ color: '#fff', fontFamily: theme.fontFamily.sansSemiBold, fontSize: 18 }}>Saved</Label>
            <PressableScale onPress={() => setShowSaved(false)}>
              <Label style={{ color: 'rgba(255,255,255,0.8)' }}>Close</Label>
            </PressableScale>
          </View>
          <FlatList
            data={savedList}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
            ListEmptyComponent={
              <Body style={{ color: 'rgba(255,255,255,0.7)', marginTop: 24 }}>
                Tap the bookmark on a card you love and it will live here.
              </Body>
            }
            renderItem={({ item }) => (
              <PressableScale
                onPress={() => {
                  setShowSaved(false);
                  openCard(item);
                }}
              >
                <View
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.08)',
                    borderRadius: 16,
                    padding: 16,
                  }}
                >
                  <Label style={{ color: '#FBBF24', marginBottom: 6 }}>{KIND_COPY[item.kind]}</Label>
                  <Body style={{ color: '#fff' }} numberOfLines={4}>
                    {item.text}
                  </Body>
                  <Body style={{ color: 'rgba(255,255,255,0.65)', marginTop: 8, fontSize: 13 }}>
                    {item.attribution}
                  </Body>
                </View>
              </PressableScale>
            )}
          />
        </View>
      ) : null}

      <BibleScrollIntro visible={showIntro} onClose={dismissIntro} />
    </View>
  );
}
