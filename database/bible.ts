import type { SQLiteDatabase } from 'expo-sqlite';
import type { ReadingPlan } from './readingPlans';
import { isPreparationDayNow, isSabbathNow } from '@/utils/greeting';
import { normalizeVerse, normalizeVerses } from '@/utils/verseText';

export type Verse = { id: number; translation: string; book: string; chapter: number; verse: number; text: string };

function dayOfYear(date: Date): number {
  // Local calendar day, matching the local-day themed-verse selection above so the
  // daily verse doesn't flip in the middle of a local day.
  const start = Date.UTC(date.getFullYear(), 0, 0);
  const diff = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - start;
  return Math.floor(diff / 86_400_000);
}

// A plain `dayOfYear % count` offset increments by 1 each day, so consecutive days
// landed on consecutive verses in id order — it just walked straight through Genesis.
// Knuth's multiplicative hash scatters sequential day-seeds across the whole range so
// the daily verse actually looks random, while staying deterministic (same verse for
// everyone on a given day, stable if you reopen the app later that day).
function scatter(seed: number, count: number): number {
  return (Math.imul(seed, 2654435761) >>> 0) % count;
}

type VerseRef = { book: string; chapter: number; verse: number };

const SABBATH_VERSE_REFS: VerseRef[] = [
  { book: 'Genesis', chapter: 2, verse: 3 },
  { book: 'Exodus', chapter: 20, verse: 8 },
  { book: 'Exodus', chapter: 20, verse: 11 },
  { book: 'Exodus', chapter: 31, verse: 13 },
  { book: 'Isaiah', chapter: 58, verse: 13 },
  { book: 'Ezekiel', chapter: 20, verse: 12 },
  { book: 'Psalms', chapter: 92, verse: 1 },
  { book: 'Mark', chapter: 2, verse: 27 },
  { book: 'Luke', chapter: 4, verse: 16 },
  { book: 'Hebrews', chapter: 4, verse: 9 },
];

const PREPARATION_VERSE_REFS: VerseRef[] = [
  { book: 'Exodus', chapter: 16, verse: 5 },
  { book: 'Exodus', chapter: 16, verse: 23 },
  { book: 'Exodus', chapter: 16, verse: 29 },
  { book: 'Nehemiah', chapter: 13, verse: 19 },
  { book: 'Luke', chapter: 23, verse: 54 },
  { book: 'Mark', chapter: 15, verse: 42 },
  { book: 'John', chapter: 19, verse: 31 },
  { book: 'Matthew', chapter: 27, verse: 62 },
];

async function getVerseByRef(
  db: SQLiteDatabase,
  translation: string,
  ref: VerseRef
): Promise<Verse | null> {
  const row = await db.getFirstAsync<Verse>(
    'SELECT * FROM bible WHERE translation = ? AND book = ? AND chapter = ? AND verse = ?',
    translation,
    ref.book,
    ref.chapter,
    ref.verse
  );
  return row ? normalizeVerse(row) : null;
}

export async function getThemedDailyVerse(
  db: SQLiteDatabase,
  translation: string,
  date: Date = new Date()
): Promise<Verse | null> {
  const refs = isSabbathNow(date)
    ? SABBATH_VERSE_REFS
    : isPreparationDayNow(date)
      ? PREPARATION_VERSE_REFS
      : null;
  if (!refs) return null;
  const seed = date.getUTCFullYear() * 400 + dayOfYear(date);
  const start = scatter(seed, refs.length);
  for (let i = 0; i < refs.length; i++) {
    const found = await getVerseByRef(db, translation, refs[(start + i) % refs.length]);
    if (found) return found;
  }
  return null;
}

export async function getVerseOfDay(
  db: SQLiteDatabase,
  translation: string,
  date: Date = new Date()
): Promise<Verse | null> {
  const { count } = (await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM bible WHERE translation = ?',
    translation
  )) ?? { count: 0 };
  if (count === 0) return null;
  const seed = date.getUTCFullYear() * 400 + dayOfYear(date);
  const offset = scatter(seed, count);
  const row = await db.getFirstAsync<Verse>(
    'SELECT * FROM bible WHERE translation = ? ORDER BY id LIMIT 1 OFFSET ?',
    translation,
    offset
  );
  return row ? normalizeVerse(row) : null;
}

// Same daily-pick approach as getVerseOfDay above, but scoped to a reading plan's own
// books/chapters — used when the user has chosen a plan as their daily-verse source
// instead of the whole Bible. Deterministic per day/plan, same as the whole-Bible pick.
export async function getVerseFromPlan(
  db: SQLiteDatabase,
  translation: string,
  plan: ReadingPlan,
  date: Date = new Date()
): Promise<Verse | null> {
  if (!plan.days.length) return null;
  const seed = date.getUTCFullYear() * 400 + dayOfYear(date);
  const day = plan.days[scatter(seed, plan.days.length)];
  if (!day.chapters.length) return null;
  const chapter = day.chapters[scatter(seed + 1, day.chapters.length)];

  const { count } = (await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM bible WHERE translation = ? AND book = ? AND chapter = ?',
    translation,
    day.book,
    chapter
  )) ?? { count: 0 };
  if (count === 0) return null;
  const offset = scatter(seed + 2, count);
  const row = await db.getFirstAsync<Verse>(
    'SELECT * FROM bible WHERE translation = ? AND book = ? AND chapter = ? ORDER BY verse LIMIT 1 OFFSET ?',
    translation,
    day.book,
    chapter,
    offset
  );
  return row ? normalizeVerse(row) : null;
}

// A small LRU-ish cache so re-visiting a chapter (swiping back and forth, returning to
// "Continue Reading") skips the SQLite round-trip entirely. Capped so it can't grow
// unbounded over a long session; eviction is just "oldest inserted" rather than true
// least-recently-used, which is plenty for how few chapters are open at once.
const CHAPTER_CACHE = new Map<string, Verse[]>();
const CHAPTER_CACHE_MAX = 30;

export async function getChapterVerses(
  db: SQLiteDatabase,
  translation: string,
  book: string,
  chapter: number
): Promise<Verse[]> {
  const key = `${translation}|${book}|${chapter}`;
  const cached = CHAPTER_CACHE.get(key);
  if (cached) return cached;

  const rows = normalizeVerses(
    await db.getAllAsync<Verse>(
      'SELECT * FROM bible WHERE translation = ? AND book = ? AND chapter = ? ORDER BY verse',
      translation,
      book,
      chapter
    )
  );
  if (CHAPTER_CACHE.size >= CHAPTER_CACHE_MAX) {
    const oldestKey = CHAPTER_CACHE.keys().next().value;
    if (oldestKey !== undefined) CHAPTER_CACHE.delete(oldestKey);
  }
  // Don't cache empty results: a chapter that reads as empty before a translation's
  // download lands must not stay empty after the data is inserted.
  if (rows.length > 0) CHAPTER_CACHE.set(key, rows);
  return rows;
}

// Called after a translation is (re)written so previously cached (empty) chapter
// results for that translation are dropped.
export function invalidateChapterCache(translation?: string): void {
  if (!translation) {
    CHAPTER_CACHE.clear();
    return;
  }
  const prefix = `${translation}|`;
  for (const key of CHAPTER_CACHE.keys()) {
    if (key.startsWith(prefix)) CHAPTER_CACHE.delete(key);
  }
}

// Lightweight COUNT(*) rather than reusing getChapterVerses — the VERSE-picker grid only
// needs a number, and shouldn't pull (and cache) full verse text just to size a grid.
export async function getChapterVerseCount(
  db: SQLiteDatabase,
  translation: string,
  book: string,
  chapter: number
): Promise<number> {
  const { count } = (await db.getFirstAsync<{ count: number }>(
    'SELECT COUNT(*) as count FROM bible WHERE translation = ? AND book = ? AND chapter = ?',
    translation,
    book,
    chapter
  )) ?? { count: 0 };
  return count;
}

export async function getVerseRange(
  db: SQLiteDatabase,
  translation: string,
  book: string,
  chapter: number,
  verseStart: number,
  verseEnd?: number
): Promise<Verse[]> {
  return normalizeVerses(
    await db.getAllAsync<Verse>(
      'SELECT * FROM bible WHERE translation = ? AND book = ? AND chapter = ? AND verse >= ? AND verse <= ? ORDER BY verse',
      translation,
      book,
      chapter,
      verseStart,
      verseEnd ?? verseStart
    )
  );
}

export async function searchVerses(
  db: SQLiteDatabase,
  translation: string,
  query: string,
  limit = 200
): Promise<Verse[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const tokens = trimmed.split(/\s+/).filter((t) => t.length >= 2);
  if (tokens.length <= 1) {
    return normalizeVerses(
      await db.getAllAsync<Verse>(
        'SELECT * FROM bible WHERE translation = ? AND text LIKE ? ORDER BY id LIMIT ?',
        translation,
        `%${trimmed}%`,
        limit
      )
    );
  }
  const clauses = tokens.map(() => 'text LIKE ?').join(' AND ');
  return normalizeVerses(
    await db.getAllAsync<Verse>(
      `SELECT * FROM bible WHERE translation = ? AND ${clauses} ORDER BY id LIMIT ?`,
      translation,
      ...tokens.map((t) => `%${t}%`),
      limit
    )
  );
}
