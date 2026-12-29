import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Linking, Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import type * as NotificationsModule from 'expo-notifications';
import { getKv, setKv } from '@/database/kv';
import { getReminders, REMINDER_DEFS, ReminderType } from '@/database/reminders';
import { getNotes } from '@/database/notes';
import { getTodaysLesson } from '@/database/sabbathSchool';
import { nextOccurrence, SPECIAL_DAYS } from '@/database/specialDays';
import { getDailyVerse, getStoredTranslation } from '@/database/dailyVerse';
import type { Verse } from '@/database/bible';
import { getActiveReadingPlanId } from '@/database/activeReadingPlan';
import { findAnyPlan } from '@/database/customReadingPlans';

// expo-notifications crashes on import in Expo Go on Android since SDK 53 (it removed
// support and throws instead of just warning) — even just `require`-ing the module is
// enough to crash, regardless of which function is actually called. Reminders only work
// in a development build; in Expo Go every export below becomes a safe no-op.
export const notificationsAvailable = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

let Notifications: typeof NotificationsModule | null = null;
if (notificationsAvailable) {
  Notifications = require('expo-notifications');
  Notifications!.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

const ANDROID_CHANNEL_ID = 'reminders';

const EXACT_ALARM_PROMPT_KEY = 'exact_alarm_settings_prompted';

// Android 12+ only fires scheduled reminders at their exact set time if the app holds the
// SCHEDULE_EXACT_ALARM permission (declared in the manifest, but the user still has to flip it
// on in system settings — there's no in-app grant dialog for it). Without it, expo-notifications
// silently falls back to an inexact alarm that Doze/battery optimization can delay by minutes to
// hours. Deep-link to that settings screen once so reminders land on time; harmless no-op on
// versions where the permission doesn't apply.
async function ensureExactAlarmsEnabled(db: SQLiteDatabase): Promise<void> {
  if (Platform.OS !== 'android' || Platform.Version < 31) return;
  const alreadyPrompted = await getKv(db, EXACT_ALARM_PROMPT_KEY);
  if (alreadyPrompted === '1') return;
  try {
    await Linking.sendIntent?.('android.settings.REQUEST_SCHEDULE_EXACT_ALARM');
  } catch {
    // Some OEM builds don't expose this settings screen — reminders still work, just
    // possibly inexact, so failing here should never block notification setup.
  }
  // Only remember the prompt once the intent has actually been handed off, so a
  // failure doesn't permanently suppress the (retryable) prompt.
  await setKv(db, EXACT_ALARM_PROMPT_KEY, '1');
}

export async function ensureNotificationSetup(db: SQLiteDatabase): Promise<boolean> {
  if (!Notifications) return false;
  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
    await ensureExactAlarmsEnabled(db);
  }
  return finalStatus === 'granted';
}

const notificationIdKey = (type: ReminderType) => `notif_id_${type}`;

// Serialize all reminder/note notification mutations so overlapping calls
// (launch sync + foreground resume + prayer save) can't cancel/create races
// that leave orphaned OS notifications behind.
let reminderQueue: Promise<void> = Promise.resolve();
function withReminderQueue<T>(work: () => Promise<T>): Promise<T> {
  const run = reminderQueue.catch(() => {}).then(work);
  reminderQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

async function cancelReminderNotificationInner(db: SQLiteDatabase, type: ReminderType): Promise<void> {
  if (!Notifications) return;
  const id = await getKv(db, notificationIdKey(type));
  if (id) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Keep the stored id on failure — a later cancel/sync can retry, and
      // forgetting it would orphan the OS notification.
      return;
    }
    await setKv(db, notificationIdKey(type), '');
  }
}

export function cancelReminderNotification(db: SQLiteDatabase, type: ReminderType): Promise<void> {
  return withReminderQueue(() => cancelReminderNotificationInner(db, type));
}

const PRAYER_REMINDER_TYPES: ReminderType[] = ['prayer_morning', 'prayer_afternoon', 'prayer_evening', 'prayer_night'];

async function buildReminderContent(
  db: SQLiteDatabase,
  def: (typeof REMINDER_DEFS)[number]
): Promise<{ title: string; body: string }> {
  if (PRAYER_REMINDER_TYPES.includes(def.type)) {
    const prayerNotes = await getNotes(db, { category: 'prayer' });
    if (prayerNotes.length > 0) {
      const titles = prayerNotes.slice(0, 5).map((n) => n.title).join(', ');
      return { title: def.title, body: `Pray for: ${titles}` };
    }
  }
  if (def.type === 'sabbath_school') {
    const lesson = await getTodaysLesson(db);
    if (lesson) return { title: def.title, body: lesson.lessonTitle };
  }
  return { title: def.title, body: def.body };
}

function parseTimeOrDefault(time: string, fallback: string): { hour: number; minute: number } {
  const [h, m] = time.split(':').map(Number);
  if (Number.isInteger(h) && Number.isInteger(m) && h >= 0 && h <= 23 && m >= 0 && m <= 59) {
    return { hour: h, minute: m };
  }
  const [fh, fm] = fallback.split(':').map(Number);
  return {
    hour: Number.isInteger(fh) ? fh : 8,
    minute: Number.isInteger(fm) ? fm : 0,
  };
}

async function scheduleReminderNotificationInner(
  db: SQLiteDatabase,
  type: ReminderType,
  time: string
): Promise<void> {
  if (!Notifications) return;
  await cancelReminderNotificationInner(db, type);
  const def = REMINDER_DEFS.find((d) => d.type === type);
  if (!def) return;

  let trigger: NotificationsModule.SchedulableNotificationTriggerInput;
  if (def.kind === 'interval') {
    const raw = Number(time);
    const fallback = Number(def.defaultValue) || 60;
    const minutes = Number.isFinite(raw) && raw >= 1 ? Math.min(1440, Math.round(raw)) : fallback;
    trigger = {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: minutes * 60,
      repeats: true,
      channelId: ANDROID_CHANNEL_ID,
    };
  } else if (def.kind === 'weekly') {
    const { hour, minute } = parseTimeOrDefault(time, def.defaultValue);
    trigger = {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: def.weekday ?? 1,
      hour,
      minute,
      channelId: ANDROID_CHANNEL_ID,
    };
  } else {
    const { hour, minute } = parseTimeOrDefault(time, def.defaultValue);
    trigger = {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: ANDROID_CHANNEL_ID,
    };
  }

  const content = await buildReminderContent(db, def);
  const id = await Notifications.scheduleNotificationAsync({ content, trigger });
  await setKv(db, notificationIdKey(type), id);
}

export function scheduleReminderNotification(
  db: SQLiteDatabase,
  type: ReminderType,
  time: string
): Promise<void> {
  return withReminderQueue(() => scheduleReminderNotificationInner(db, type, time));
}

// Keeps the OS notification schedule in sync with the reminder settings: arms every
// enabled reminder that isn't already scheduled (including the defaults that start on
// before the user ever opens the reminders screen) and drops any whose switch is off.
// Safe to call on launch and every foreground — it only touches missing/stale entries.
export function syncReminderNotifications(db: SQLiteDatabase): Promise<void> {
  return withReminderQueue(async () => {
    if (!Notifications) return;
    const permissions = await Notifications.getPermissionsAsync();
    if (!permissions.granted) return;

    let scheduledIds: Set<string> | null = null;
    try {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      scheduledIds = new Set(scheduled.map((request) => request.identifier));
    } catch {
      scheduledIds = null;
    }

    const reminders = await getReminders(db);
    for (const reminder of reminders) {
      const storedId = await getKv(db, notificationIdKey(reminder.type));
      if (!reminder.enabled) {
        if (storedId) await cancelReminderNotificationInner(db, reminder.type);
        continue;
      }
      // If we can read the OS schedule and the stored id is still in it, leave it
      // untouched so repeated foregrounds don't cancel and recreate every alarm.
      if (storedId && (!scheduledIds || scheduledIds.has(storedId))) continue;
      await scheduleReminderNotificationInner(db, reminder.type, reminder.time);
    }
  });
}

// Prayer reminder bodies list current prayer-note titles, so they go stale as notes
// change. Call this after any prayer-category note is created/edited/deleted/archived
// to reschedule the (already-enabled) prayer reminders with fresh content.
export function refreshPrayerReminders(db: SQLiteDatabase): Promise<void> {
  return withReminderQueue(async () => {
    if (!Notifications) return;
    const reminders = await getReminders(db);
    for (const r of reminders) {
      if (PRAYER_REMINDER_TYPES.includes(r.type) && r.enabled) {
        await scheduleReminderNotificationInner(db, r.type, r.time);
      }
    }
  });
}

// The Sabbath School reminder's body names today's lesson title, which changes weekly —
// call this after a successful sync so an already-enabled reminder picks up the new title
// instead of repeating whatever lesson was current when it was first scheduled.
export function refreshSabbathSchoolReminder(db: SQLiteDatabase): Promise<void> {
  return withReminderQueue(async () => {
    if (!Notifications) return;
    const reminders = await getReminders(db);
    const reminder = reminders.find((r) => r.type === 'sabbath_school');
    if (reminder?.enabled) await scheduleReminderNotificationInner(db, 'sabbath_school', reminder.time);
  });
}

const noteNotificationIdKey = (noteId: number) => `notif_id_note_${noteId}`;

async function cancelNoteReminderInner(db: SQLiteDatabase, noteId: number): Promise<void> {
  if (!Notifications) return;
  const id = await getKv(db, noteNotificationIdKey(noteId));
  if (id) {
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {
      // Keep the stored id on failure — see cancelReminderNotification.
      return;
    }
    await setKv(db, noteNotificationIdKey(noteId), '');
  }
}

export function cancelNoteReminder(db: SQLiteDatabase, noteId: number): Promise<void> {
  return withReminderQueue(() => cancelNoteReminderInner(db, noteId));
}

const SPECIAL_DAYS_YEAR_KEY = 'special_days_scheduled_year';
const SPECIAL_DAYS_NOTIF_IDS_KEY = 'notif_ids_special_days';

// Schedules a one-time notification for every GC special day still ahead this calendar
// year (see database/specialDays.ts) — idempotent per year via a stored flag, so this is
// safe to call on every app launch: it's a no-op once this year's batch is already
// scheduled, and only does real work again the first time it runs after the year rolls
// over (rescheduling next year's dates, which will have shifted slightly in the
// upstream calendar).
export async function scheduleSpecialDayNotifications(db: SQLiteDatabase): Promise<void> {
  if (!Notifications) return;
  const now = new Date();
  const currentYear = String(now.getFullYear());
  const scheduledYear = await getKv(db, SPECIAL_DAYS_YEAR_KEY);
  if (scheduledYear === currentYear) return;

  const existingIdsRaw = await getKv(db, SPECIAL_DAYS_NOTIF_IDS_KEY);
  if (existingIdsRaw) {
    try {
      const ids: string[] = JSON.parse(existingIdsRaw);
      await Promise.all(ids.map((id) => Notifications!.cancelScheduledNotificationAsync(id).catch(() => {})));
    } catch {
      // Corrupt cached ids shouldn't block (re)scheduling.
    }
  }

  const newIds: string[] = [];
  for (const day of SPECIAL_DAYS) {
    const date = nextOccurrence(day, now);
    if (date.getFullYear() !== now.getFullYear()) continue; // already past this year — next year's run will pick it up
    const triggerDate = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 8, 0, 0);
    if (triggerDate.getTime() <= now.getTime()) continue; // a 08:00 trigger that has already passed can't fire
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: 'Special Day', body: day.title },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
    newIds.push(id);
  }
  await setKv(db, SPECIAL_DAYS_NOTIF_IDS_KEY, JSON.stringify(newIds));
  await setKv(db, SPECIAL_DAYS_YEAR_KEY, currentYear);
}

// iOS keeps at most 64 pending local notifications, and existing special days can take a
// large share of that early in the year, so a month of verse notifications is a safe
// horizon that still keeps working when the app isn't opened for a while. Each launch or
// foreground rolls the window forward again.
const DAILY_VERSE_HOUR = 6;
const DAILY_VERSE_MINUTE = 30;
const DAILY_VERSE_DAYS = 30;
const DAILY_VERSE_IDS_KEY = 'notif_ids_daily_verse';
const DAILY_VERSE_SIG_KEY = 'notif_daily_verse_sig';

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function nextMorningNotificationDate(now: Date): Date {
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    DAILY_VERSE_HOUR,
    DAILY_VERSE_MINUTE,
    0,
    0
  );
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1);
  return next;
}

function verseNotificationContent(verse: Verse | null): { title: string; body: string } {
  if (!verse) {
    return { title: 'Verse of the Day', body: "Open AdventCompass to read today's verse." };
  }
  return {
    title: 'Verse of the Day',
    body: `${verse.text}\n${verse.book} ${verse.chapter}:${verse.verse}`,
  };
}

async function cancelDailyVerseNotifications(db: SQLiteDatabase): Promise<void> {
  if (!Notifications) return;
  const storedIds = await getKv(db, DAILY_VERSE_IDS_KEY);
  if (storedIds) {
    let ids: string[] = [];
    try {
      ids = JSON.parse(storedIds);
    } catch {
      ids = [];
    }
    await Promise.all(ids.map((id) => Notifications!.cancelScheduledNotificationAsync(id).catch(() => {})));
    await setKv(db, DAILY_VERSE_IDS_KEY, '');
  }
  // Also remove any tagged requests left over from an interrupted previous reschedule.
  try {
    const pending = await Notifications.getAllScheduledNotificationsAsync();
    const stale = pending.filter((request) => request.content.data?.kind === 'daily_verse');
    if (stale.length > 0) {
      await Promise.all(
        stale.map((request) => Notifications!.cancelScheduledNotificationAsync(request.identifier).catch(() => {}))
      );
    }
  } catch {
    // The kv-tracked ids above are still cancelled; a read failure here shouldn't block rescheduling.
  }
}

async function scheduleDailyVerseNotifications(db: SQLiteDatabase): Promise<void> {
  if (!Notifications) return;
  const permissions = await Notifications.getPermissionsAsync();
  if (!permissions.granted) return;

  const now = new Date();
  const first = nextMorningNotificationDate(now);
  const last = new Date(
    first.getFullYear(),
    first.getMonth(),
    first.getDate() + DAILY_VERSE_DAYS - 1,
    DAILY_VERSE_HOUR,
    DAILY_VERSE_MINUTE,
    0,
    0
  );
  const translation = await getStoredTranslation(db);
  const planId = await getActiveReadingPlanId(db);
  const plan = planId ? await findAnyPlan(db, planId) : undefined;
  const signature = JSON.stringify([
    translation,
    planId ?? '',
    plan?.days.length ?? 0,
    localDateKey(first),
    localDateKey(last),
  ]);
  if ((await getKv(db, DAILY_VERSE_SIG_KEY)) === signature) return;

  await cancelDailyVerseNotifications(db);
  const ids: string[] = [];
  for (let i = 0; i < DAILY_VERSE_DAYS; i++) {
    const when = new Date(
      first.getFullYear(),
      first.getMonth(),
      first.getDate() + i,
      DAILY_VERSE_HOUR,
      DAILY_VERSE_MINUTE,
      0,
      0
    );
    const verse = await getDailyVerse(db, { date: when, translation });
    const content = {
      ...verseNotificationContent(verse),
      data: { kind: 'daily_verse', date: localDateKey(when) },
    };
    const id = await Notifications.scheduleNotificationAsync({
      content,
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: when,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
    ids.push(id);
  }
  await setKv(db, DAILY_VERSE_IDS_KEY, JSON.stringify(ids));
  await setKv(db, DAILY_VERSE_SIG_KEY, signature);
}

// Serialize refreshes so overlapping launch/foreground/settings calls can't cancel and
// recreate the same batch concurrently.
let dailyVerseScheduleQueue: Promise<void> = Promise.resolve();

export function refreshDailyVerseNotifications(db: SQLiteDatabase): Promise<void> {
  const run = dailyVerseScheduleQueue
    .catch(() => {})
    .then(() => scheduleDailyVerseNotifications(db));
  dailyVerseScheduleQueue = run.catch(() => {});
  return run;
}

export function scheduleNoteReminder(
  db: SQLiteDatabase,
  noteId: number,
  title: string,
  time: string
): Promise<void> {
  return withReminderQueue(async () => {
    if (!Notifications) return;
    await cancelNoteReminderInner(db, noteId);
    const [hour, minute] = time.split(':').map(Number);
    if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      throw new Error(`Invalid reminder time: ${time}`);
    }
    const id = await Notifications.scheduleNotificationAsync({
      content: { title, body: 'Note reminder' },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: ANDROID_CHANNEL_ID,
      },
    });
    await setKv(db, noteNotificationIdKey(noteId), id);
  });
}
