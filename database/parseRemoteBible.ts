import { normalizeVerseText } from '@/utils/verseText';
import { BIBLE_BOOKS } from './bibleBooks';

export type VerseTuple = [book: string, chapter: number, verse: number, text: string];

// thiagobodruk-style dumps (abbrev + chapters as arrays of verse strings). `jo` is John;
// Jonah is `jn`. Names on the payload are used only when they already match BIBLE_BOOKS.
const ABBREV_TO_BOOK: Record<string, string> = {
  gn: 'Genesis',
  gen: 'Genesis',
  ex: 'Exodus',
  exo: 'Exodus',
  lv: 'Leviticus',
  lev: 'Leviticus',
  nm: 'Numbers',
  num: 'Numbers',
  dt: 'Deuteronomy',
  deu: 'Deuteronomy',
  deut: 'Deuteronomy',
  js: 'Joshua',
  jos: 'Joshua',
  josh: 'Joshua',
  judg: 'Judges',
  jdg: 'Judges',
  ju: 'Judges',
  rt: 'Ruth',
  ru: 'Ruth',
  '1sm': '1 Samuel',
  '1sa': '1 Samuel',
  '1sam': '1 Samuel',
  '2sm': '2 Samuel',
  '2sa': '2 Samuel',
  '2sam': '2 Samuel',
  '1kgs': '1 Kings',
  '1ki': '1 Kings',
  '1kg': '1 Kings',
  '2kgs': '2 Kings',
  '2ki': '2 Kings',
  '2kg': '2 Kings',
  '1ch': '1 Chronicles',
  '1chr': '1 Chronicles',
  '2ch': '2 Chronicles',
  '2chr': '2 Chronicles',
  ezr: 'Ezra',
  ezra: 'Ezra',
  ne: 'Nehemiah',
  neh: 'Nehemiah',
  et: 'Esther',
  est: 'Esther',
  job: 'Job',
  ps: 'Psalms',
  psa: 'Psalms',
  psalm: 'Psalms',
  prv: 'Proverbs',
  pr: 'Proverbs',
  pro: 'Proverbs',
  ec: 'Ecclesiastes',
  ecc: 'Ecclesiastes',
  so: 'Song of Solomon',
  sng: 'Song of Solomon',
  ss: 'Song of Solomon',
  is: 'Isaiah',
  isa: 'Isaiah',
  jr: 'Jeremiah',
  jer: 'Jeremiah',
  lm: 'Lamentations',
  lam: 'Lamentations',
  ez: 'Ezekiel',
  eze: 'Ezekiel',
  ezek: 'Ezekiel',
  dn: 'Daniel',
  dan: 'Daniel',
  ho: 'Hosea',
  hos: 'Hosea',
  jl: 'Joel',
  joe: 'Joel',
  am: 'Amos',
  ob: 'Obadiah',
  oba: 'Obadiah',
  jn: 'Jonah',
  jon: 'Jonah',
  mi: 'Micah',
  mic: 'Micah',
  na: 'Nahum',
  nam: 'Nahum',
  hk: 'Habakkuk',
  hab: 'Habakkuk',
  zp: 'Zephaniah',
  zep: 'Zephaniah',
  hg: 'Haggai',
  hag: 'Haggai',
  zc: 'Zechariah',
  zec: 'Zechariah',
  ml: 'Malachi',
  mal: 'Malachi',
  mt: 'Matthew',
  mat: 'Matthew',
  matt: 'Matthew',
  mk: 'Mark',
  mrk: 'Mark',
  lk: 'Luke',
  luk: 'Luke',
  jo: 'John',
  jhn: 'John',
  joh: 'John',
  act: 'Acts',
  ac: 'Acts',
  rm: 'Romans',
  ro: 'Romans',
  rom: 'Romans',
  '1co': '1 Corinthians',
  '1cor': '1 Corinthians',
  '2co': '2 Corinthians',
  '2cor': '2 Corinthians',
  gl: 'Galatians',
  gal: 'Galatians',
  eph: 'Ephesians',
  ph: 'Philippians',
  php: 'Philippians',
  phil: 'Philippians',
  cl: 'Colossians',
  col: 'Colossians',
  '1ts': '1 Thessalonians',
  '1th': '1 Thessalonians',
  '1thes': '1 Thessalonians',
  '2ts': '2 Thessalonians',
  '2th': '2 Thessalonians',
  '2thes': '2 Thessalonians',
  '1tm': '1 Timothy',
  '1ti': '1 Timothy',
  '1tim': '1 Timothy',
  '2tm': '2 Timothy',
  '2ti': '2 Timothy',
  '2tim': '2 Timothy',
  tt: 'Titus',
  tit: 'Titus',
  phm: 'Philemon',
  phlm: 'Philemon',
  hb: 'Hebrews',
  heb: 'Hebrews',
  jm: 'James',
  jas: 'James',
  '1pe': '1 Peter',
  '1pet': '1 Peter',
  '2pe': '2 Peter',
  '2pet': '2 Peter',
  '1jo': '1 John',
  '1jn': '1 John',
  '1jhn': '1 John',
  '2jo': '2 John',
  '2jn': '2 John',
  '3jo': '3 John',
  '3jn': '3 John',
  jd: 'Jude',
  jud: 'Jude',
  re: 'Revelation',
  rev: 'Revelation',
};

const BOOK_NAME_SET = new Set(BIBLE_BOOKS.map((b) => b.name));

type RemoteBook = {
  abbrev?: string;
  name?: string;
  chapters: unknown[];
};

function booksFromPayload(data: unknown): RemoteBook[] {
  if (Array.isArray(data)) return data as RemoteBook[];
  if (data && typeof data === 'object') {
    const rec = data as Record<string, unknown>;
    if (Array.isArray(rec.books)) return rec.books as RemoteBook[];
  }
  return [];
}

function verseText(entry: unknown): string {
  if (typeof entry === 'string') return normalizeVerseText(entry);
  if (entry && typeof entry === 'object' && 'text' in entry) {
    const text = (entry as { text: unknown }).text;
    if (typeof text === 'string') return normalizeVerseText(text);
  }
  return '';
}

function resolveBookName(book: RemoteBook, index: number): string | null {
  const abbrev = typeof book.abbrev === 'string' ? book.abbrev.trim().toLowerCase() : '';
  if (abbrev && ABBREV_TO_BOOK[abbrev]) return ABBREV_TO_BOOK[abbrev];
  const named = typeof book.name === 'string' ? book.name.trim() : '';
  if (named && BOOK_NAME_SET.has(named)) return named;
  return BIBLE_BOOKS[index]?.name ?? null;
}

function chapterList(chapters: unknown): unknown[] {
  if (Array.isArray(chapters)) return chapters;
  if (chapters && typeof chapters === 'object') {
    return Object.keys(chapters as object)
      .sort((a, b) => Number(a) - Number(b))
      .map((key) => (chapters as Record<string, unknown>)[key]);
  }
  return [];
}

function verseList(chapter: unknown): unknown[] {
  if (Array.isArray(chapter)) return chapter;
  if (chapter && typeof chapter === 'object') {
    const rec = chapter as Record<string, unknown>;
    if (Array.isArray(rec.verses)) return rec.verses;
    if (Array.isArray(rec.verse)) return rec.verse;
  }
  return [];
}

export function parseRemoteBible(data: unknown): VerseTuple[] {
  const books = booksFromPayload(data);
  const verses: VerseTuple[] = [];
  books.forEach((book, index) => {
    const name = resolveBookName(book, index);
    if (!name) return;
    chapterList(book.chapters).forEach((chapter, chapterIndex) => {
      verseList(chapter).forEach((entry, verseIndex) => {
        const text = verseText(entry);
        if (!text) return;
        verses.push([name, chapterIndex + 1, verseIndex + 1, text]);
      });
    });
  });
  return verses;
}
