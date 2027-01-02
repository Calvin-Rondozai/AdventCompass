import type { SQLiteDatabase } from 'expo-sqlite';
import { getKv, setKv } from './kv';
import { invalidateChapterCache } from './bible';
import { withSerializedTransaction } from './transaction';
import { loadJsonAsset } from './loadJsonAsset';
import type { VerseTuple } from './parseRemoteBible';
import { normalizeVerseText } from '@/utils/verseText';

// Android's SQLite is often compiled with SQLITE_MAX_VARIABLE_NUMBER=999. Each verse
// binds 5 values, so batches must stay under that or the whole translation insert
// rolls back and the Bible looks "downloaded" but empty.
const INSERT_BATCH_SIZE = 150;

// Default bibles shipped inside the app for offline use from first launch.
const BUNDLED_BIBLE_MODULES: Record<string, number> = {
  SNA: require('./bibleFull.SNA.datjson'),
  KJV: require('./kjvFull.datjson'),
};

// Bump when a bundled Bible's source text changes so existing installs refresh once.
const BUNDLED_BIBLE_REVISION_KEY = 'bundled_bibles_revision';
const BUNDLED_BIBLE_REVISION = '2';

export async function insertTranslationVerses(
  db: SQLiteDatabase,
  translation: string,
  verses: VerseTuple[]
): Promise<void> {
  await withSerializedTransaction(db, async () => {
    await db.runAsync('DELETE FROM bible WHERE translation = ?', translation);
    for (let i = 0; i < verses.length; i += INSERT_BATCH_SIZE) {
      const chunk = verses.slice(i, i + INSERT_BATCH_SIZE);
      const placeholders = chunk.map(() => '(?,?,?,?,?)').join(',');
      const params = chunk.flatMap(([book, chapter, verse, text]) => [
        translation,
        book,
        chapter,
        verse,
        normalizeVerseText(text),
      ]);
      await db.runAsync(
        `INSERT INTO bible (translation, book, chapter, verse, text) VALUES ${placeholders}`,
        params
      );
    }
  });
  invalidateChapterCache(translation);
}

async function loadBundledBible(db: SQLiteDatabase, translation: string): Promise<void> {
  const moduleId = BUNDLED_BIBLE_MODULES[translation];
  if (!moduleId) return;
  let verses: VerseTuple[];
  try {
    verses = await loadJsonAsset<VerseTuple[]>(moduleId);
  } catch {
    return;
  }
  await insertTranslationVerses(db, translation, verses);
}

export async function loadFullBible(db: SQLiteDatabase): Promise<void> {
  for (const translation of Object.keys(BUNDLED_BIBLE_MODULES)) {
    await loadBundledBible(db, translation);
  }
  await setKv(db, BUNDLED_BIBLE_REVISION_KEY, BUNDLED_BIBLE_REVISION);
}

// Existing installs already have SNA; add any newly bundled default bibles without
// touching translations the user downloaded separately. When the bundled KJV copy
// changes, refresh it once for existing installs too.
export async function ensureBundledBibles(db: SQLiteDatabase): Promise<void> {
  const revision = await getKv(db, BUNDLED_BIBLE_REVISION_KEY);
  const refreshKjv = revision !== BUNDLED_BIBLE_REVISION;
  for (const translation of Object.keys(BUNDLED_BIBLE_MODULES)) {
    const row = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) as n FROM bible WHERE translation = ?',
      translation
    );
    if ((row?.n ?? 0) === 0 || (translation === 'KJV' && refreshKjv)) {
      await loadBundledBible(db, translation);
    }
  }
  if (refreshKjv) await setKv(db, BUNDLED_BIBLE_REVISION_KEY, BUNDLED_BIBLE_REVISION);
}
