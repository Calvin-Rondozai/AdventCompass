import type { SQLiteDatabase } from 'expo-sqlite';
import { todayKey } from '@/database/habits';
import { getKv, setKv } from '@/database/kv';

export type UsageKind = 'app' | 'bible_scroll';

export type DailyPoint = { date: string; label: string; value: number };

export type TopBook = { book: string; opens: number };

export type UsageRecords = {
  lastAppMs: number;
  recordAppMs: number;
  beatApp: boolean;
  lastScrollMs: number;
  recordScrollMs: number;
  beatScroll: boolean;
};

const MIN_SESSION_MS = 1_000;
const MIN_RECORD_MS = 30_000;

// Current calendar week, Sunday through Saturday. The progress report labels each
// bar by weekday, so the week must start on Sunday rather than rolling from today.
function currentWeekDates(from: Date = new Date()): { date: string; label: string }[] {
  const start = new Date(from);
  start.setDate(start.getDate() - start.getDay()); // getDay(): 0 = Sunday
  const out: { date: string; label: string }[] = [];
  for (let i = 0; i < 7; i++) {
    const cursor = new Date(start);
    cursor.setDate(start.getDate() + i);
    out.push({
      date: todayKey(cursor),
      label: cursor.toLocaleDateString(undefined, { weekday: 'narrow' }),
    });
  }
  return out;
}

export async function recordUsageSession(db: SQLiteDatabase, kind: UsageKind, durationMs: number): Promise<void> {
  if (durationMs < MIN_SESSION_MS) return;
  const date = todayKey();
  await db.runAsync(
    'INSERT INTO usage_sessions (kind, date, duration_ms, created_at) VALUES (?, ?, ?, ?)',
    kind,
    date,
    Math.round(durationMs),
    new Date().toISOString()
  );

  if (durationMs < MIN_RECORD_MS) return;

  const lastKey = kind === 'app' ? 'usage_last_app_ms' : 'usage_last_scroll_ms';
  const recordKey = kind === 'app' ? 'usage_record_app_ms' : 'usage_record_scroll_ms';
  const beatKey = kind === 'app' ? 'usage_beat_app' : 'usage_beat_scroll';
  const recordMs = Number((await getKv(db, recordKey)) ?? 0);
  await setKv(db, lastKey, String(Math.round(durationMs)));
  if (durationMs > recordMs) {
    await setKv(db, recordKey, String(Math.round(durationMs)));
    await setKv(db, beatKey, '1');
  } else {
    await setKv(db, beatKey, '0');
  }
}

export async function recordBookOpen(db: SQLiteDatabase, book: string, chapter: number): Promise<void> {
  if (!book || !Number.isFinite(chapter)) return;
  await db.runAsync(
    'INSERT INTO book_opens (book, chapter, opened_at) VALUES (?, ?, ?)',
    book,
    chapter,
    new Date().toISOString()
  );
}

export async function getHabitSeries(
  db: SQLiteDatabase,
  habitType: string,
  field: 'completed' | 'value'
): Promise<DailyPoint[]> {
  const range = currentWeekDates();
  const start = range[0]?.date;
  if (!start) return [];
  const rows = await db.getAllAsync<{ date: string; value: number }>(
    `SELECT date, ${field} as value FROM habits WHERE habit_type = ? AND date >= ?`,
    habitType,
    start
  );
  const byDate = new Map(rows.map((r) => [r.date, r.value]));
  return range.map((d) => ({ ...d, value: byDate.get(d.date) ?? 0 }));
}

export async function getUsageSeries(db: SQLiteDatabase, kind: UsageKind): Promise<DailyPoint[]> {
  const range = currentWeekDates();
  const start = range[0]?.date;
  if (!start) return [];
  const rows = await db.getAllAsync<{ date: string; total: number }>(
    'SELECT date, SUM(duration_ms) as total FROM usage_sessions WHERE kind = ? AND date >= ? GROUP BY date',
    kind,
    start
  );
  const byDate = new Map(rows.map((r) => [r.date, r.total]));
  return range.map((d) => ({ ...d, value: byDate.get(d.date) ?? 0 }));
}

export async function getTopOpenedBooks(db: SQLiteDatabase, limit = 3): Promise<TopBook[]> {
  return db.getAllAsync<TopBook>(
    'SELECT book, COUNT(*) as opens FROM book_opens GROUP BY book ORDER BY opens DESC LIMIT ?',
    limit
  );
}

export async function getUsageRecords(db: SQLiteDatabase): Promise<UsageRecords> {
  const [lastApp, recordApp, beatApp, lastScroll, recordScroll, beatScroll] = await Promise.all([
    getKv(db, 'usage_last_app_ms'),
    getKv(db, 'usage_record_app_ms'),
    getKv(db, 'usage_beat_app'),
    getKv(db, 'usage_last_scroll_ms'),
    getKv(db, 'usage_record_scroll_ms'),
    getKv(db, 'usage_beat_scroll'),
  ]);
  return {
    lastAppMs: Number(lastApp ?? 0),
    recordAppMs: Number(recordApp ?? 0),
    beatApp: beatApp === '1',
    lastScrollMs: Number(lastScroll ?? 0),
    recordScrollMs: Number(recordScroll ?? 0),
    beatScroll: beatScroll === '1',
  };
}

export function formatDuration(ms: number): string {
  if (ms <= 0) return '0m';
  const totalMinutes = Math.round(ms / 60_000);
  if (totalMinutes < 1) return `${Math.max(1, Math.round(ms / 1000))}s`;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m`;
  if (minutes <= 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
