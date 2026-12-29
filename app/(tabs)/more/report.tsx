import React, { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { BookOpen, Droplets, Flame, HeartHandshake, Trophy } from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';
import { getLocalizedBookName } from '@/database/bookNames';
import { mlToCups } from '@/database/habits';
import {
  DailyPoint,
  formatDuration,
  getHabitSeries,
  getTopOpenedBooks,
  getUsageRecords,
  getUsageSeries,
  TopBook,
  UsageRecords,
} from '@/database/usage';
import { AnimatedCard } from '@/components/ui/AnimatedCard';
import { BarChart } from '@/components/ui/BarChart';
import { Body, Heading, Label } from '@/components/ui/Typography';

type ReportData = {
  reading: DailyPoint[];
  prayer: DailyPoint[];
  water: DailyPoint[];
  appTime: DailyPoint[];
  scrollTime: DailyPoint[];
  topBooks: TopBook[];
  records: UsageRecords;
};

const EMPTY: ReportData = {
  reading: [],
  prayer: [],
  water: [],
  appTime: [],
  scrollTime: [],
  topBooks: [],
  records: {
    lastAppMs: 0,
    recordAppMs: 0,
    beatApp: false,
    lastScrollMs: 0,
    recordScrollMs: 0,
    beatScroll: false,
  },
};

export default function ReportScreen() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const { translation } = useBibleTranslation();
  const [data, setData] = useState<ReportData>(EMPTY);
  const [animKey, setAnimKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      setAnimKey((k) => k + 1);
      Promise.all([
        getHabitSeries(db, 'bible_study', 'completed'),
        getHabitSeries(db, 'prayer', 'completed'),
        getHabitSeries(db, 'water', 'value'),
        getUsageSeries(db, 'app'),
        getUsageSeries(db, 'bible_scroll'),
        getTopOpenedBooks(db, 3),
        getUsageRecords(db),
      ]).then(([reading, prayer, water, appTime, scrollTime, topBooks, records]) => {
        if (!cancelled) setData({ reading, prayer, water, appTime, scrollTime, topBooks, records });
      }).catch(() => {
        // A failed query shouldn't leave the screen silently empty.
      });
      return () => {
        cancelled = true;
      };
    }, [db])
  );

  const beat = data.records.beatApp || data.records.beatScroll;
  const hasReading = data.reading.some((d) => d.value > 0);
  const hasPrayer = data.prayer.some((d) => d.value > 0);
  const hasWater = data.water.some((d) => d.value > 0);
  const hasAppTime = data.appTime.some((d) => d.value > 0);
  const hasScrollTime = data.scrollTime.some((d) => d.value > 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={{
          padding: theme.spacing.lg,
          gap: theme.spacing.md,
          paddingBottom: theme.spacing.xxl,
        }}
      >
        {beat && (
          <AnimatedCard
            style={{
              backgroundColor: theme.colors.primarySoft,
              borderWidth: 1,
              borderColor: theme.colors.primary,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Trophy size={18} color={theme.colors.primary} />
              <Label style={{ color: theme.colors.primary }}>New record</Label>
            </View>
            <Heading style={{ fontSize: theme.fontSize.lg }}>Congratulations!</Heading>
            <Body style={{ marginTop: 6, color: theme.colors.textMuted }}>
              {data.records.beatScroll && data.records.beatApp
                ? `You set new personal bests in the app (${formatDuration(data.records.lastAppMs)}) and Bible Scroll (${formatDuration(data.records.lastScrollMs)}).`
                : data.records.beatScroll
                  ? `You spent ${formatDuration(data.records.lastScrollMs)} in Bible Scroll — longer than your previous record.`
                  : `You spent ${formatDuration(data.records.lastAppMs)} in the app — longer than your previous record.`}
            </Body>
          </AnimatedCard>
        )}

        {hasReading && (
          <AnimatedCard delay={40} style={{ width: '100%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: theme.spacing.sm }}>
              <BookOpen size={16} color={theme.colors.primary} />
              <Label>Bible study</Label>
            </View>
            <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginBottom: theme.spacing.sm }}>
              Days completed this week
            </Body>
            <BarChart animateKey={animKey} data={data.reading} formatValue={(v) => (v ? '✓' : '')} />
          </AnimatedCard>
        )}

        {hasPrayer && (
          <AnimatedCard delay={80} style={{ width: '100%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: theme.spacing.sm }}>
              <HeartHandshake size={16} color={theme.colors.accent} />
              <Label>Prayer</Label>
            </View>
            <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginBottom: theme.spacing.sm }}>
              Days you prayed this week
            </Body>
            <BarChart animateKey={animKey} data={data.prayer} color={theme.colors.accent} formatValue={(v) => (v ? '✓' : '')} />
          </AnimatedCard>
        )}

        {hasWater && (
          <AnimatedCard delay={120} style={{ width: '100%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: theme.spacing.sm }}>
              <Droplets size={16} color={theme.colors.primary} />
              <Label>Water</Label>
            </View>
            <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginBottom: theme.spacing.sm }}>
              Cups logged each day
            </Body>
            <BarChart animateKey={animKey} data={data.water.map((d) => ({ ...d, value: mlToCups(d.value) }))} />
          </AnimatedCard>
        )}

        <AnimatedCard delay={160} style={{ width: '100%' }}>
          <Label style={{ marginBottom: theme.spacing.sm }}>Study history</Label>
          <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginBottom: theme.spacing.md }}>
            Top 3 Bible books you’ve opened
          </Body>
          {data.topBooks.length === 0 ? (
            <Body style={{ color: theme.colors.textFaint }}>Open a Bible chapter to start this list.</Body>
          ) : (
            data.topBooks.map((item, index) => (
              <View
                key={item.book}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 10,
                  borderTopWidth: index === 0 ? 0 : 0.5,
                  borderTopColor: theme.colors.border,
                }}
              >
                <Body style={{ width: 28, fontFamily: theme.fontFamily.sansSemiBold, color: theme.colors.primary }}>
                  {index + 1}.
                </Body>
                <Body style={{ flex: 1, fontFamily: theme.fontFamily.sansSemiBold }}>
                  {getLocalizedBookName(translation, item.book)}
                </Body>
                <Body style={{ color: theme.colors.textMuted }}>
                  {item.opens} {item.opens === 1 ? 'open' : 'opens'}
                </Body>
              </View>
            ))
          )}
        </AnimatedCard>

        {hasAppTime && (
          <AnimatedCard delay={200} style={{ width: '100%' }}>
            <Label style={{ marginBottom: theme.spacing.sm }}>Time in app</Label>
            <Heading style={{ fontSize: theme.fontSize.lg, marginBottom: 4 }}>
              {formatDuration(data.appTime.reduce((sum, d) => sum + d.value, 0))}
            </Heading>
            <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginBottom: theme.spacing.sm }}>
              This week · last visit {formatDuration(data.records.lastAppMs)} · best {formatDuration(data.records.recordAppMs)}
            </Body>
            <BarChart animateKey={animKey} data={data.appTime} formatValue={(v) => (v ? formatDuration(v) : '')} />
          </AnimatedCard>
        )}

        {hasScrollTime && (
          <AnimatedCard delay={240} style={{ width: '100%' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: theme.spacing.sm }}>
              <Flame size={16} color={theme.colors.accent} />
              <Label>Bible Scroll</Label>
            </View>
            <Heading style={{ fontSize: theme.fontSize.lg, marginBottom: 4 }}>
              {formatDuration(data.scrollTime.reduce((sum, d) => sum + d.value, 0))}
            </Heading>
            <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginBottom: theme.spacing.sm }}>
              This week · last visit {formatDuration(data.records.lastScrollMs)} · best {formatDuration(data.records.recordScrollMs)}
            </Body>
            <BarChart
              animateKey={animKey}
              data={data.scrollTime}
              color={theme.colors.accent}
              formatValue={(v) => (v ? formatDuration(v) : '')}
            />
          </AnimatedCard>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
