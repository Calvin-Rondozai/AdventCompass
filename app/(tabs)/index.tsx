import React, { useCallback, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { MotiView } from 'moti';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Check,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  HeartHandshake,
  Menu,
  Minus,
  Plus,
  Sparkles,
  X,
} from '@/components/ui/Icon';

import { useTheme } from '@/theme/ThemeProvider';
import { useDailyVerse } from '@/hooks/useDailyVerse';
import { useHabits } from '@/hooks/useHabits';
import { useSabbathGreeting } from '@/hooks/useSabbathGreeting';
import { FLOATING_TAB_SCROLL_PADDING } from '@/hooks/useTabBarVisibility';
import { formatLongDate } from '@/utils/greeting';
import { getChapterADay } from '@/database/chapterADay';
import { getDevotionalOfDay } from '@/database/devotionals';
import { getTodaysLesson, TodaysLesson } from '@/database/sabbathSchool';
import { getLocalizedBookName } from '@/database/bookNames';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';
import { AnimatedCard } from '@/components/ui/AnimatedCard';
import { IconTip } from '@/components/ui/IconTip';
import { PressableScale } from '@/components/ui/PressableScale';
import { WaterBottle } from '@/components/ui/WaterBottle';
import { AdaptiveContent } from '@/components/ui/AdaptiveContent';
import { AssetDownloadBanner } from '@/components/ui/AssetDownloadBanner';
import { Body, Heading, Label } from '@/components/ui/Typography';
import { DailyCarousel } from '@/components/home/DailyCarousel';
import { AddScheduleItemSheet } from '@/components/ui/AddScheduleItemSheet';
import { WeeklySummaryModal } from '@/components/ui/WeeklySummaryModal';
import { getScheduleIcon } from '@/components/ui/ScheduleIconPicker';
import { mlToCups } from '@/database/habits';
import type { HabitType } from '@/database/habits';

// bible_study/prayer are simple done-or-not toggles; exercise instead adds a fixed
// step (same increment as the Health screen) since its 'completed' means value >= goal.
// Every goal's icon badge uses the same blue — completion is shown by the checkmark
// circle at the end of the row instead.
const GOALS: { type: HabitType; label: string; Icon: typeof BookOpen; mode: 'toggle' | 'increment' }[] = [
  { type: 'bible_study', label: 'Bible Study', Icon: BookOpen, mode: 'toggle' },
  { type: 'prayer', label: 'Prayer', Icon: HeartHandshake, mode: 'toggle' },
  { type: 'exercise', label: 'Workout', Icon: Dumbbell, mode: 'increment' },
];

const WEEK_SUMMARY: { type: HabitType; label: string; Icon: typeof BookOpen }[] = [
  { type: 'bible_study', label: 'Bible Study', Icon: BookOpen },
  { type: 'prayer', label: 'Prayer', Icon: HeartHandshake },
  { type: 'exercise', label: 'Workout', Icon: Dumbbell },
  { type: 'water', label: 'Water', Icon: Droplets },
];

const WEEK_LABEL_COLUMN_WIDTH = 14 + 4 + 84; // icon width + theme.spacing.xs gap + label width, kept in sync with the rows below

export default function HomeDashboard() {
  const theme = useTheme();
  const db = useSQLiteContext();
  const { translation } = useBibleTranslation();
  const verse = useDailyVerse();
  const devotional = getDevotionalOfDay();
  const habits = useHabits();
  const [todaysLesson, setTodaysLesson] = useState<TodaysLesson | null>(null);
  const [addSheetVisible, setAddSheetVisible] = useState(false);
  const chapterOfDay = getChapterADay();
  const greeting = useSabbathGreeting();
  const weekDays = habits.week.bible_study.length === 7 ? habits.week.bible_study : [];
  // useFocusEffect (not a plain effect) so downloading a new quarterly from the Sabbath
  // School screen and returning to Home picks up today's lesson immediately, instead of
  // only on the next cold app start.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getTodaysLesson(db)
        .then((lesson) => {
          if (!active) return;
          setTodaysLesson((prev) => {
            if (prev === lesson) return prev;
            if (
              prev &&
              lesson &&
              prev.quarterId === lesson.quarterId &&
              prev.quarterTitle === lesson.quarterTitle &&
              prev.week === lesson.week &&
              prev.lessonTitle === lesson.lessonTitle &&
              prev.day === lesson.day &&
              prev.dayTitle === lesson.dayTitle
            ) {
              return prev;
            }
            return lesson;
          });
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [db])
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.background }} edges={['top']}>
      <ScrollView
        nestedScrollEnabled
        contentContainerStyle={{ paddingBottom: FLOATING_TAB_SCROLL_PADDING }}
        showsVerticalScrollIndicator={false}
      >
        <AdaptiveContent style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: theme.spacing.md }}>
            <IconTip label="More" onPress={() => router.push('/more')}>
              <Menu size={22} color={theme.colors.text} strokeWidth={1.75} />
            </IconTip>
            <IconTip label="Reminders" onPress={() => router.push('/more/notifications')}>
              <View>
                <Bell size={22} color={theme.colors.text} strokeWidth={1.75} />
                <View
                  style={{
                    position: 'absolute',
                    top: -1,
                    right: -1,
                    width: 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: theme.colors.danger,
                    borderWidth: 1.5,
                    borderColor: theme.colors.background,
                  }}
                />
              </View>
            </IconTip>
          </View>
          <MotiView
            from={{ opacity: 0, translateY: -12 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: 'timing', duration: theme.motion.base }}
          >
            <Heading style={{ fontSize: theme.fontSize.xxl }}>{greeting}</Heading>
            <Body style={{ color: theme.colors.textFaint, fontSize: theme.fontSize.xs, marginTop: 4 }}>
              {formatLongDate()}
            </Body>
          </MotiView>

        <View style={{ marginTop: theme.spacing.md, gap: theme.spacing.md }}>
          <DailyCarousel verse={verse} devotional={devotional} sabbathLesson={todaysLesson} />

          {/* Quick actions — one inline row */}
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
            {[
            {
              key: 'plan',
              label: "Today's Ch",
              caption: `${getLocalizedBookName(translation, chapterOfDay.book)} ${chapterOfDay.chapter}`,
              captionColor: theme.colors.primary,
              Icon: CalendarDays,
              color: theme.colors.primary,
              delay: 100,
              onPress: () =>
                router.push({ pathname: '/bible/[book]/[chapter]', params: { book: chapterOfDay.book, chapter: String(chapterOfDay.chapter) } }),
            },
            {
              key: 'scroll',
              label: 'Bible Scroll',
              caption: 'Verse by verse',
              captionColor: theme.colors.textMuted,
              Icon: Flame,
              color: theme.colors.accent,
              delay: 120,
              onPress: () => router.push('/bible-scroll'),
            },
            {
              key: 'hello-c',
              label: 'Hello C',
              caption: 'AI Bible chat',
              captionColor: theme.colors.textMuted,
              Icon: Sparkles,
              color: theme.colors.primary,
              delay: 140,
              onPress: () => router.push('/more/ai-assistant'),
            },
          ].map(({ key, label, caption, captionColor, Icon, color, delay, onPress }) => (
            <PressableScale key={key} onPress={onPress} scaleTo={0.97} style={{ flex: 1 }}>
              <AnimatedCard
                delay={delay}
                style={{
                  flex: 1,
                  minHeight: 108,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: theme.spacing.md,
                }}
              >
                <Icon size={28} color={color} strokeWidth={1.9} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: theme.spacing.xs }}>
                  <Body
                    numberOfLines={2}
                    style={{
                      flexShrink: 1,
                      fontFamily: theme.fontFamily.sansSemiBold,
                      fontSize: theme.fontSize.sm,
                      lineHeight: theme.lineHeight.sm,
                      textAlign: 'center',
                    }}
                  >
                    {label}
                  </Body>
                  <ChevronRight size={14} color={theme.colors.textFaint} />
                </View>
                <Body
                  numberOfLines={1}
                  style={{
                    color: theme.colors.textMuted,
                    fontSize: theme.fontSize.xs,
                    textAlign: 'center',
                    marginTop: 2,
                  }}
                >
                  {caption}
                </Body>
              </AnimatedCard>
            </PressableScale>
            ))}
          </View>

          <AssetDownloadBanner />

          {/* Sabbath School lesson of the day */}
          <PressableScale
            onPress={() =>
              todaysLesson
                ? router.push({
                    pathname: '/more/sabbath-school/[id]/[week]',
                    params: { id: todaysLesson.quarterId, week: String(todaysLesson.week), day: String(todaysLesson.day) },
                  })
                : router.push('/more/sabbath-school')
            }
            scaleTo={0.98}
          >
            <AnimatedCard delay={150} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <BookOpen size={28} color={theme.colors.accent} strokeWidth={1.75} />
              <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
                <Label style={{ color: theme.colors.accent }}>
                  {todaysLesson ? `Sabbath School: Lesson ${todaysLesson.week}` : 'Sabbath School'}
                </Label>
                <Body style={{ fontFamily: theme.fontFamily.sansSemiBold, marginTop: 2 }} numberOfLines={1}>
                  {todaysLesson ? todaysLesson.dayTitle : 'Open to download this quarter'}
                </Body>
                {todaysLesson ? (
                  <Body style={{ color: theme.colors.textMuted, fontSize: theme.fontSize.sm, marginTop: 2 }} numberOfLines={1}>
                    {todaysLesson.lessonTitle}
                  </Body>
                ) : null}
              </View>
              <ChevronRight size={18} color={theme.colors.textFaint} />
            </AnimatedCard>
          </PressableScale>

          {/* Today's goals */}
          <AnimatedCard delay={160}>
            <Label style={{ marginBottom: theme.spacing.sm }}>Today's Schedule</Label>
            <View style={{ gap: theme.spacing.sm }}>
              {GOALS.map(({ type, label, Icon, mode }) => {
                const isDone = habits.completed[type];
                return (
                  <PressableScale
                    key={type}
                    onPress={() => {
                      if (mode === 'increment') habits.toggleExerciseDone();
                      else habits.toggle(type);
                    }}
                    scaleTo={0.98}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        padding: theme.spacing.sm,
                        borderRadius: theme.radius.md,
                        backgroundColor: theme.colors.surfaceMuted,
                      }}
                    >
                      <Icon size={24} color={theme.colors.primary} strokeWidth={2} />
                      <Body style={{ flex: 1, marginLeft: theme.spacing.sm, fontFamily: theme.fontFamily.sansMedium }}>
                        {label}
                      </Body>
                      <MotiView
                        animate={{
                          backgroundColor: isDone ? theme.colors.success : 'transparent',
                          borderColor: isDone ? theme.colors.success : theme.colors.border,
                        }}
                        transition={{ type: 'timing', duration: theme.motion.fast }}
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: theme.radius.pill,
                          borderWidth: 2,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isDone && (
                          <MotiView
                            from={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: 'spring', damping: 10 }}
                          >
                            <Check size={14} color="#FFFFFF" strokeWidth={3} />
                          </MotiView>
                        )}
                      </MotiView>
                    </View>
                  </PressableScale>
                );
              })}
              {habits.customHabits.map((item) => {
                const isDone = habits.completed[item.id];
                const Icon = getScheduleIcon(item.icon);
                return (
                  <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
                    <PressableScale
                      onPress={() => habits.toggle(item.id)}
                      scaleTo={0.98}
                      style={{ flex: 1 }}
                    >
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          padding: theme.spacing.sm,
                          borderRadius: theme.radius.md,
                          backgroundColor: theme.colors.surfaceMuted,
                        }}
                      >
                        <Icon size={24} color={theme.colors.primary} strokeWidth={2} />
                        <Body style={{ flex: 1, marginLeft: theme.spacing.sm, fontFamily: theme.fontFamily.sansMedium }} numberOfLines={1}>
                          {item.label}
                        </Body>
                        <MotiView
                          animate={{
                            backgroundColor: isDone ? theme.colors.success : 'transparent',
                            borderColor: isDone ? theme.colors.success : theme.colors.border,
                          }}
                          transition={{ type: 'timing', duration: theme.motion.fast }}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: theme.radius.pill,
                            borderWidth: 2,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {isDone && (
                            <MotiView
                              from={{ scale: 0, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={{ type: 'spring', damping: 10 }}
                            >
                              <Check size={14} color="#FFFFFF" strokeWidth={3} />
                            </MotiView>
                          )}
                        </MotiView>
                      </View>
                    </PressableScale>
                    <PressableScale onPress={() => habits.removeCustomScheduleItem(item.id)} scaleTo={0.85}>
                      <View style={{ padding: theme.spacing.xs }}>
                        <X size={16} color={theme.colors.textFaint} strokeWidth={2} />
                      </View>
                    </PressableScale>
                  </View>
                );
              })}
              <PressableScale onPress={() => setAddSheetVisible(true)} scaleTo={0.98}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: theme.spacing.sm,
                    borderRadius: theme.radius.md,
                    borderWidth: 1,
                    borderColor: theme.colors.border,
                    borderStyle: 'dashed',
                    gap: theme.spacing.xs,
                  }}
                >
                  <Plus size={16} color={theme.colors.textMuted} strokeWidth={2} />
                  <Body style={{ color: theme.colors.textMuted, fontFamily: theme.fontFamily.sansMedium, fontSize: theme.fontSize.sm }}>
                    Add to schedule
                  </Body>
                </View>
              </PressableScale>
            </View>
          </AnimatedCard>

          {/* Water tracker */}
          <AnimatedCard delay={200}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Droplets size={28} color={theme.colors.primary} strokeWidth={1.75} />
              <View style={{ flex: 1, marginLeft: theme.spacing.md }}>
                <Label>Water Intake</Label>
                <Heading style={{ fontSize: theme.fontSize.lg, marginTop: 2 }}>
                  {mlToCups(habits.waterMl)}
                  <Body style={{ color: theme.colors.textMuted }}> / {mlToCups(habits.waterGoalMl)} cups</Body>
                </Heading>
                <Body style={{ color: theme.colors.textFaint, fontSize: theme.fontSize.xs, marginTop: 2 }}>
                  Keep it up! You can do it.
                </Body>
              </View>
              <View style={{ alignItems: 'center', gap: theme.spacing.xs }}>
                <WaterBottle progress={habits.waterMl / habits.waterGoalMl} size={72} />
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
                  <PressableScale onPress={() => habits.drinkWater()}>
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: theme.radius.pill,
                        backgroundColor: theme.colors.primary,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Plus size={15} color={theme.colors.onPrimary} strokeWidth={2.4} />
                    </View>
                  </PressableScale>
                  <PressableScale onPress={() => habits.undoWater()} disabled={habits.waterMl <= 0}>
                    <Body
                      style={{
                        color: theme.colors.textFaint,
                        fontSize: theme.fontSize.xs,
                        opacity: habits.waterMl <= 0 ? 0.4 : 1,
                      }}
                    >
                      <Minus size={10} color={theme.colors.textFaint} strokeWidth={2.4} /> undo
                    </Body>
                  </PressableScale>
                </View>
              </View>
            </View>
          </AnimatedCard>

          {/* Weekly summary */}
          <AnimatedCard delay={240}>
            <Label style={{ marginBottom: theme.spacing.sm }}>This Week</Label>
            {weekDays.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: theme.spacing.xs }}>
                <View style={{ width: WEEK_LABEL_COLUMN_WIDTH }} />
                <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
                  {weekDays.map((day) => (
                    <Body
                      key={day.date}
                      style={{ width: 18, textAlign: 'center', fontSize: theme.fontSize.xs, color: theme.colors.textFaint }}
                    >
                      {day.label}
                    </Body>
                  ))}
                </View>
              </View>
            )}
            <View style={{ gap: theme.spacing.sm }}>
              {WEEK_SUMMARY.map(({ type, label, Icon }) => (
                <View key={type} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Icon size={14} color={theme.colors.textMuted} strokeWidth={1.75} />
                  <Body style={{ width: 84, marginLeft: theme.spacing.xs, fontSize: theme.fontSize.xs }} numberOfLines={1}>
                    {label}
                  </Body>
                  <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
                    {habits.week[type].map((day) => (
                      <View
                        key={day.date}
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: theme.radius.pill,
                          backgroundColor: day.completed ? theme.colors.success : 'transparent',
                          borderWidth: day.completed ? 0 : 1.5,
                          borderColor: theme.colors.border,
                        }}
                      />
                    ))}
                  </View>
                </View>
              ))}
              {habits.customHabits.map((item) => {
                const Icon = getScheduleIcon(item.icon);
                return (
                  <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Icon size={14} color={theme.colors.textMuted} strokeWidth={1.75} />
                    <Body style={{ width: 84, marginLeft: theme.spacing.xs, fontSize: theme.fontSize.xs }} numberOfLines={1}>
                      {item.label}
                    </Body>
                    <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-between' }}>
                      {(habits.week[item.id] ?? []).map((day) => (
                        <View
                          key={day.date}
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: theme.radius.pill,
                            backgroundColor: day.completed ? theme.colors.success : 'transparent',
                            borderWidth: day.completed ? 0 : 1.5,
                            borderColor: theme.colors.border,
                          }}
                        />
                      ))}
                    </View>
                  </View>
                );
              })}
            </View>
          </AnimatedCard>
        </View>
        </AdaptiveContent>
      </ScrollView>

      <AddScheduleItemSheet
        visible={addSheetVisible}
        onClose={() => setAddSheetVisible(false)}
        onAdd={(label, icon) => habits.addCustomScheduleItem(label, icon)}
      />
      <WeeklySummaryModal stats={habits.weeklySummary} onClose={habits.dismissWeeklySummary} />
    </SafeAreaView>
  );
}
