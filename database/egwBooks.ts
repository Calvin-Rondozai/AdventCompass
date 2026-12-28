import type { SQLiteDatabase } from 'expo-sqlite';

export type EgwChapter = { number: number; title: string; content: string };
export type EgwBook = { code: string; title: string; author: string; chapters: EgwChapter[] };

export const EGW_BOOK_LIST: { code: string; title: string }[] = [
  { code: 'sc', title: 'Steps to Christ' },
  { code: 'pp', title: 'Patriarchs and Prophets' },
  { code: 'pk', title: 'Prophets and Kings' },
  { code: 'da', title: 'The Desire of Ages' },
  { code: 'aa', title: 'The Acts of the Apostles' },
  { code: 'gc', title: 'The Great Controversy' },
  { code: 'col', title: "Christ's Object Lessons" },
  { code: 'mb', title: 'Thoughts From the Mount of Blessing' },
  { code: 'mh', title: 'The Ministry of Healing' },
  { code: 'ed', title: 'Education' },
  { code: 'ew', title: 'Early Writings' },
  { code: 'sl', title: 'The Sanctified Life' },
  { code: 'slp', title: 'Sketches From the Life of Paul' },
  { code: 'ls', title: 'Life Sketches of Ellen G. White' },
  { code: 't1', title: 'Testimonies for the Church, vol. 1' },
  { code: 't2', title: 'Testimonies for the Church, vol. 2' },
  { code: 't3', title: 'Testimonies for the Church, vol. 3' },
  { code: 't4', title: 'Testimonies for the Church, vol. 4' },
  { code: 't5', title: 'Testimonies for the Church, vol. 5' },
  { code: 't6', title: 'Testimonies for the Church, vol. 6' },
  { code: 't7', title: 'Testimonies for the Church, vol. 7' },
  { code: 't8', title: 'Testimonies for the Church, vol. 8' },
  { code: 't9', title: 'Testimonies for the Church, vol. 9' },
  { code: 'adventhome', title: 'The Adventist Home' },
  { code: 'cet', title: 'Christian Experience and Teachings of Ellen G. White' },
  { code: 'cthbh', title: 'Christian Temperance and Bible Hygiene' },
  { code: 'darkness', title: 'Darkness Before Dawn' },
  { code: 'diet', title: 'Counsels on Diet and Foods' },
  { code: 'heavenlove', title: 'From Heaven With Love' },
  { code: 'lsjw', title: 'Life Sketches of James White and Ellen G. White (1888)' },
  { code: 'mcp1', title: 'Mind, Character, and Personality, vol. 1' },
  { code: 'mcp2', title: 'Mind, Character, and Personality, vol. 2' },
  { code: 'mtyp', title: 'Messages to Young People' },
  { code: 'prayer', title: 'Prayer' },
  { code: 'sg1', title: 'Spiritual Gifts, Volume 1' },
  { code: 'sg2', title: 'Spiritual Gifts, Volume 2' },
  { code: 'sg3', title: 'Spiritual Gifts, Volume 3' },
  { code: 'sg4', title: 'Spiritual Gifts, Volume 4A' },
  { code: 'sm3', title: 'Selected Messages, Book 3' },
  { code: 'solemnappeal', title: 'A Solemn Appeal' },
  { code: 'ste', title: 'Special Testimonies on Education' },
  { code: 'temperance', title: 'Temperance' },
  { code: 'truerevival', title: "True Revival: The Church's Greatest Need" },
  { code: 'tsbad', title: 'Testimonies on Sexual Behavior, Adultery, and Divorce' },
  { code: 'tssw', title: 'Testimonies on Sabbath-School Work' },
  { code: 'voicesong', title: 'The Voice in Speech and Song' },
  { code: 'cptns', title: 'Counsels to Parents, Teachers, and Students' },
  { code: 'evangelism', title: 'Evangelism' },
  { code: 'sdabc7a', title: 'S.D.A. Bible Commentary, vol. 7A (Appendix)' },
];

const INSERT_BATCH_SIZE = 50;

function dotLeaderCount(content: string): number {
  return (content.match(/\. \. \./g) ?? []).length;
}

// A handful of the source books (Testimonies vols. 5-9) contain the same chapter
// number twice because a page-break chunk mixed a table-of-contents/front-matter
// fragment into a chapter entry. The table has a unique (book_code, chapter_number)
// index, so inserting both made the whole book download fail. Keep the entry that
// actually holds chapter prose (fewest table-of-contents dot leaders, then longest)
// and drop the extraction artifact.
export function normalizeEgwChapters(chapters: EgwChapter[]): EgwChapter[] {
  const bestByNumber = new Map<number, EgwChapter>();
  const bestDensity = new Map<number, number>();
  for (const chapter of chapters) {
    const content = chapter.content ?? '';
    const density = content.length > 0 ? dotLeaderCount(content) / content.length : 1;
    const current = bestByNumber.get(chapter.number);
    if (!current) {
      bestByNumber.set(chapter.number, chapter);
      bestDensity.set(chapter.number, density);
      continue;
    }
    const currentDensity = bestDensity.get(chapter.number) ?? 1;
    if (
      density < currentDensity ||
      (density === currentDensity && content.length > (current.content ?? '').length)
    ) {
      bestByNumber.set(chapter.number, chapter);
      bestDensity.set(chapter.number, density);
    }
  }
  return chapters
    .filter((chapter) => bestByNumber.get(chapter.number) === chapter)
    .map((chapter) => ({ ...chapter, content: chapter.content ?? '' }));
}

export async function insertEgwBook(db: SQLiteDatabase, book: EgwBook): Promise<void> {
  const meta = EGW_BOOK_LIST.find((b) => b.code === book.code);
  const title = meta?.title ?? book.title;
  const chapters = normalizeEgwChapters(book.chapters);
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM egw_chapters WHERE book_code = ?', book.code);
    for (let i = 0; i < chapters.length; i += INSERT_BATCH_SIZE) {
      const chunk = chapters.slice(i, i + INSERT_BATCH_SIZE);
      const placeholders = chunk.map(() => '(?,?,?,?,?)').join(',');
      const params = chunk.flatMap((c) => [book.code, title, c.number, c.title, c.content]);
      await db.runAsync(
        `INSERT INTO egw_chapters (book_code, book_title, chapter_number, chapter_title, content) VALUES ${placeholders}`,
        params
      );
    }
  });
}

export async function getEgwBook(db: SQLiteDatabase, code: string): Promise<EgwBook | undefined> {
  const meta = EGW_BOOK_LIST.find((b) => b.code === code);
  if (!meta) return undefined;
  const rows = await db.getAllAsync<{ chapter_number: number; chapter_title: string; content: string }>(
    'SELECT chapter_number, chapter_title, content FROM egw_chapters WHERE book_code = ? ORDER BY chapter_number',
    code
  );
  if (rows.length === 0) return undefined;
  return {
    code,
    title: meta.title,
    author: 'Ellen G. White',
    chapters: rows.map((r) => ({ number: r.chapter_number, title: r.chapter_title, content: r.content })),
  };
}

export async function getEgwChapter(db: SQLiteDatabase, code: string, number: number): Promise<EgwChapter | undefined> {
  const row = await db.getFirstAsync<{ chapter_title: string; content: string }>(
    'SELECT chapter_title, content FROM egw_chapters WHERE book_code = ? AND chapter_number = ?',
    code,
    number
  );
  return row ? { number, title: row.chapter_title, content: row.content } : undefined;
}
