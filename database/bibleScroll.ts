import type { SQLiteDatabase } from 'expo-sqlite';

import { getVerseRange } from './bible';
import { SCROLL_TOPICS, scrollTopicLabel } from './bibleScrollCatalog';
import { getLocalizedBookName } from './bookNames';
import type { TopicalVerseRef } from './topicalVerses';

export type ScrollKind = 'verse' | 'promise' | 'egw';
export type ScrollAction = 'like' | 'unlike' | 'save' | 'unsave' | 'share' | 'dwell' | 'skip';

export type ScrollCard = {
  id: string;
  kind: ScrollKind;
  topic: string;
  topicLabel: string;
  text: string;
  attribution: string;
  colorIndex: number;
  book?: string;
  chapter?: number;
  verse?: number;
  verseEnd?: number;
  egwCode?: string;
};

type ScoreRow = { key: string; score: number };

const KIND_BASE: Record<ScrollKind, number> = { promise: 1.1, verse: 1.25, egw: 1 };
const EXPLORE_RATE = 0.42;

function nowIso() {
  return new Date().toISOString();
}

function pickWeighted<T>(items: { item: T; weight: number }[]): T {
  const total = items.reduce((sum, row) => sum + Math.max(0.02, row.weight), 0);
  let r = Math.random() * total;
  for (const row of items) {
    r -= Math.max(0.02, row.weight);
    if (r <= 0) return row.item;
  }
  return items[items.length - 1].item;
}

function topicLabel(topic: string) {
  return scrollTopicLabel(topic);
}

function refAttribution(translation: string, ref: TopicalVerseRef) {
  const book = getLocalizedBookName(translation, ref.book);
  if (ref.verseEnd && ref.verseEnd !== ref.verseStart) {
    return `${book} ${ref.chapter}:${ref.verseStart}–${ref.verseEnd}`;
  }
  return `${book} ${ref.chapter}:${ref.verseStart}`;
}

function makeId(kind: ScrollKind, parts: string[]) {
  return `${kind}:${parts.join(':')}`;
}

function pickQuote(content: string): string | null {
  const chunks = content
    .split(/\n{2,}|\r?\n/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => s.length >= 70 && s.length <= 520);
  if (chunks.length > 0) {
    return chunks[Math.floor(Math.random() * chunks.length)];
  }
  const compact = content.replace(/\s+/g, ' ').trim();
  if (compact.length < 50) return null;
  return compact.length > 480 ? `${compact.slice(0, 477)}…` : compact;
}

async function scoreMap(db: SQLiteDatabase, column: 'topic' | 'kind'): Promise<Map<string, number>> {
  const rows = await db.getAllAsync<ScoreRow>(
    `SELECT ${column} as key,
            SUM(CASE action
              WHEN 'like' THEN 3.0 WHEN 'unlike' THEN -3.0
              WHEN 'save' THEN 5.0 WHEN 'unsave' THEN -5.0
              WHEN 'share' THEN 4.0 WHEN 'dwell' THEN 1.2
              WHEN 'skip' THEN -0.8 ELSE 0 END) as score
     FROM bible_scroll_events GROUP BY ${column}`
  );
  return new Map(rows.map((r) => [r.key, r.score ?? 0]));
}

async function pickKind(db: SQLiteDatabase, hasEgw: boolean): Promise<ScrollKind> {
  const scores = await scoreMap(db, 'kind');
  const kinds: ScrollKind[] = hasEgw ? ['verse', 'promise', 'egw'] : ['verse', 'promise'];
  if (Math.random() < EXPLORE_RATE) {
    return kinds[Math.floor(Math.random() * kinds.length)];
  }
  return pickWeighted(
    kinds.map((kind) => ({
      item: kind,
      weight: KIND_BASE[kind] * (1 + Math.max(0, scores.get(kind) ?? 0)),
    }))
  );
}

async function pickTopicKey(db: SQLiteDatabase): Promise<string> {
  const scores = await scoreMap(db, 'topic');
  if (Math.random() < EXPLORE_RATE || scores.size === 0) {
    return SCROLL_TOPICS[Math.floor(Math.random() * SCROLL_TOPICS.length)].key;
  }
  const known = new Set(SCROLL_TOPICS.map((t) => t.key));
  const fromScores = [...scores.entries()].filter(([key, score]) => known.has(key) && score > 0);
  if (fromScores.length === 0) {
    return SCROLL_TOPICS[Math.floor(Math.random() * SCROLL_TOPICS.length)].key;
  }
  return pickWeighted(fromScores.map(([item, score]) => ({ item, weight: score })));
}

async function pickBook(db: SQLiteDatabase): Promise<string | undefined> {
  const scores = await scoreMap(db, 'topic');
  const known = new Set(SCROLL_TOPICS.map((t) => t.key));
  const books = [...scores.entries()].filter(([key, score]) => score > 0.5 && !known.has(key));
  if (books.length === 0 || Math.random() < EXPLORE_RATE) return undefined;
  return pickWeighted(books.map(([item, score]) => ({ item, weight: score })));
}

async function resolveCatalogRef(
  db: SQLiteDatabase,
  translation: string,
  topicKey: string,
  exclude: Set<string>,
  kind: ScrollKind
): Promise<ScrollCard | null> {
  const start = SCROLL_TOPICS.findIndex((t) => t.key === topicKey);
  const order = start >= 0
    ? [...SCROLL_TOPICS.slice(start), ...SCROLL_TOPICS.slice(0, start)]
    : [...SCROLL_TOPICS].sort(() => Math.random() - 0.5);

  for (const topic of order) {
    const shuffled = [...topic.verses].sort(() => Math.random() - 0.5);
    for (const ref of shuffled) {
      const id = makeId(kind, [ref.book, String(ref.chapter), String(ref.verseStart), String(ref.verseEnd ?? ref.verseStart)]);
      if (exclude.has(id)) continue;
      const verses = await getVerseRange(db, translation, ref.book, ref.chapter, ref.verseStart, ref.verseEnd);
      const text = verses.map((v) => v.text).join(' ').trim();
      if (!text) continue;
      return {
        id,
        kind,
        topic: topic.key,
        topicLabel: topic.label,
        text,
        attribution: refAttribution(translation, ref),
        colorIndex: (ref.chapter + ref.verseStart) % 6,
        book: ref.book,
        chapter: ref.chapter,
        verse: ref.verseStart,
        verseEnd: ref.verseEnd,
      };
    }
  }
  return null;
}

async function loadPromise(
  db: SQLiteDatabase,
  translation: string,
  exclude: Set<string>
): Promise<ScrollCard | null> {
  const preferPromises = Math.random() < 0.45;
  const topicKey = preferPromises ? 'promises' : await pickTopicKey(db);
  return resolveCatalogRef(db, translation, topicKey, exclude, 'promise');
}

async function loadVerse(
  db: SQLiteDatabase,
  translation: string,
  exclude: Set<string>
): Promise<ScrollCard | null> {
  if (Math.random() < 0.72) {
    const topicKey = await pickTopicKey(db);
    const catalog = await resolveCatalogRef(db, translation, topicKey, exclude, 'verse');
    if (catalog) return catalog;
  }
  const preferredBook = await pickBook(db);
  const where = preferredBook
    ? 'translation = ? AND book = ?'
    : 'translation = ?';
  const params = preferredBook ? [translation, preferredBook] : [translation];
  const countRow = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) as n FROM bible WHERE ${where}`,
    ...params
  );
  const n = countRow?.n ?? 0;
  if (n === 0) return null;

  for (let attempt = 0; attempt < 8; attempt++) {
    const offset = Math.floor(Math.random() * n);
    const row = await db.getFirstAsync<{ book: string; chapter: number; verse: number; text: string }>(
      `SELECT book, chapter, verse, text FROM bible WHERE ${where} LIMIT 1 OFFSET ?`,
      ...params,
      offset
    );
    if (!row?.text) continue;
    const id = makeId('verse', [row.book, String(row.chapter), String(row.verse)]);
    if (exclude.has(id)) continue;
    return {
      id,
      kind: 'verse',
      topic: row.book,
      topicLabel: 'Scripture',
      text: row.text.trim(),
      attribution: `${getLocalizedBookName(translation, row.book)} ${row.chapter}:${row.verse}`,
      colorIndex: row.verse % 6,
      book: row.book,
      chapter: row.chapter,
      verse: row.verse,
    };
  }
  return null;
}

async function loadEgw(db: SQLiteDatabase, exclude: Set<string>): Promise<ScrollCard | null> {
  const preferred = await pickBook(db);
  const params: string[] =
    preferred && !SCROLL_TOPICS.some((t) => t.key === preferred) ? [preferred] : [];
  const where = params.length > 0 ? 'WHERE book_code = ?' : '';
  const countRow = await db.getFirstAsync<{ n: number }>(
    `SELECT COUNT(*) as n FROM egw_chapters ${where}`,
    ...params
  );
  const n = countRow?.n ?? 0;
  if (n === 0) return null;

  for (let attempt = 0; attempt < 8; attempt++) {
    const offset = Math.floor(Math.random() * n);
    const row = await db.getFirstAsync<{
      book_code: string;
      book_title: string;
      chapter_number: number;
      chapter_title: string;
      content: string;
    }>(
      `SELECT book_code, book_title, chapter_number, chapter_title, content FROM egw_chapters ${where} LIMIT 1 OFFSET ?`,
      ...params,
      offset
    );
    if (!row) continue;
    const text = pickQuote(row.content);
    if (!text) continue;
    const id = makeId('egw', [row.book_code, String(row.chapter_number), text.slice(0, 24)]);
    if (exclude.has(id)) continue;
    return {
      id,
      kind: 'egw',
      topic: 'quotation',
      topicLabel: 'Quotation',
      text,
      attribution: `${row.book_title} · ${row.chapter_title}`,
      colorIndex: row.chapter_number % 6,
      chapter: row.chapter_number,
      egwCode: row.book_code,
    };
  }
  return null;
}

export async function loadScrollBatch(
  db: SQLiteDatabase,
  translation: string,
  excludeIds: Iterable<string>,
  count = 12
): Promise<ScrollCard[]> {
  const exclude = new Set(excludeIds);
  const egwCount = (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) as n FROM egw_chapters'))?.n ?? 0;
  const hasEgw = egwCount > 0;
  const batch: ScrollCard[] = [];

  for (let i = 0; i < count; i++) {
    const kind = await pickKind(db, hasEgw);
    let card: ScrollCard | null = null;
    if (kind === 'promise') card = await loadPromise(db, translation, exclude);
    else if (kind === 'verse') card = await loadVerse(db, translation, exclude);
    else card = await loadEgw(db, exclude);

    if (!card) {
      card =
        (await loadPromise(db, translation, exclude)) ??
        (await loadVerse(db, translation, exclude)) ??
        (await loadEgw(db, exclude));
    }
    if (!card) break;
    exclude.add(card.id);
    batch.push(card);
  }
  return batch;
}

export async function recordScrollEvent(
  db: SQLiteDatabase,
  card: Pick<ScrollCard, 'id' | 'kind' | 'topic'>,
  action: ScrollAction
): Promise<void> {
  await db.runAsync(
    'INSERT INTO bible_scroll_events (item_id, kind, topic, action, created_date) VALUES (?, ?, ?, ?, ?)',
    card.id,
    card.kind,
    card.topic,
    action,
    nowIso()
  );
}

export async function getLikedScrollIds(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ item_id: string }>('SELECT item_id FROM bible_scroll_likes');
  return new Set(rows.map((r) => r.item_id));
}

export async function getSavedScrollIds(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ item_id: string }>('SELECT item_id FROM bible_scroll_saves');
  return new Set(rows.map((r) => r.item_id));
}

export async function toggleScrollLike(db: SQLiteDatabase, card: ScrollCard): Promise<boolean> {
  const existing = await db.getFirstAsync<{ item_id: string }>(
    'SELECT item_id FROM bible_scroll_likes WHERE item_id = ?',
    card.id
  );
  if (existing) {
    await db.runAsync('DELETE FROM bible_scroll_likes WHERE item_id = ?', card.id);
    await recordScrollEvent(db, card, 'unlike');
    return false;
  }
  await db.runAsync('INSERT INTO bible_scroll_likes (item_id, created_date) VALUES (?, ?)', card.id, nowIso());
  await recordScrollEvent(db, card, 'like');
  return true;
}

export async function toggleScrollSave(db: SQLiteDatabase, card: ScrollCard): Promise<boolean> {
  const existing = await db.getFirstAsync<{ item_id: string }>(
    'SELECT item_id FROM bible_scroll_saves WHERE item_id = ?',
    card.id
  );
  if (existing) {
    await db.runAsync('DELETE FROM bible_scroll_saves WHERE item_id = ?', card.id);
    await recordScrollEvent(db, card, 'unsave');
    return false;
  }
  await db.runAsync(
    `INSERT INTO bible_scroll_saves
      (item_id, kind, topic, text, attribution, book, chapter, verse, verse_end, egw_code, created_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    card.id,
    card.kind,
    card.topic,
    card.text,
    card.attribution,
    card.book ?? null,
    card.chapter ?? null,
    card.verse ?? null,
    card.verseEnd ?? null,
    card.egwCode ?? null,
    nowIso()
  );
  await recordScrollEvent(db, card, 'save');
  return true;
}

export async function getSavedScrollCards(db: SQLiteDatabase): Promise<ScrollCard[]> {
  const rows = await db.getAllAsync<{
    item_id: string;
    kind: ScrollKind;
    topic: string;
    text: string;
    attribution: string;
    book: string | null;
    chapter: number | null;
    verse: number | null;
    verse_end: number | null;
    egw_code: string | null;
  }>('SELECT * FROM bible_scroll_saves ORDER BY created_date DESC LIMIT 80');

  return rows.map((row, i) => ({
    id: row.item_id,
    kind: row.kind,
    topic: row.topic,
    topicLabel:
      row.kind === 'egw' ? 'Quotation' : topicLabel(row.topic) === row.topic ? 'Scripture' : topicLabel(row.topic),
    text: row.text,
    attribution: row.attribution,
    colorIndex: i % 6,
    book: row.book ?? undefined,
    chapter: row.chapter ?? undefined,
    verse: row.verse ?? undefined,
    verseEnd: row.verse_end ?? undefined,
    egwCode: row.egw_code ?? undefined,
  }));
}
