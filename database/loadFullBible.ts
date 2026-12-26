import type { SQLiteDatabase } from 'expo-sqlite';
import { loadJsonAsset } from './loadJsonAsset';
import type { VerseTuple } from './parseRemoteBible';

// Android's SQLite is often compiled with SQLITE_MAX_VARIABLE_NUMBER=999. Each verse
// binds 5 values, so batches must stay under that or the whole translation insert
// rolls back and the Bible looks "downloaded" but empty.
const INSERT_BATCH_SIZE = 150;

const SNA_MODULE = require('./bibleFull.SNA.datjson');

export async function insertTranslationVerses(
  db: SQLiteDatabase,
  translation: string,
  verses: VerseTuple[]
): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM bible WHERE translation = ?', translation);
    for (let i = 0; i < verses.length; i += INSERT_BATCH_SIZE) {
      const chunk = verses.slice(i, i + INSERT_BATCH_SIZE);
      const placeholders = chunk.map(() => '(?,?,?,?,?)').join(',');
      const params = chunk.flatMap((v) => [translation, ...v]);
      await db.runAsync(
        `INSERT INTO bible (translation, book, chapter, verse, text) VALUES ${placeholders}`,
        params
      );
    }
  });
}

export async function loadFullBible(db: SQLiteDatabase): Promise<void> {
  let verses: VerseTuple[];
  try {
    verses = await loadJsonAsset<VerseTuple[]>(SNA_MODULE);
  } catch {
    return;
  }
  await insertTranslationVerses(db, 'SNA', verses);
}
