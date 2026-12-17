import shonaBookNames from './shonaBookNames.json';

const BOOK_NAME_OVERRIDES: Record<string, Record<string, string>> = {
  SNA: shonaBookNames,
};

export function getLocalizedBookName(translation: string, englishName: string): string {
  return BOOK_NAME_OVERRIDES[translation]?.[englishName] ?? englishName;
}

// 3-letter scan codes for the book grid (4 letters only where 3 would collide or
// read as another book — Deut, Josh, Judg, Eccl, Ezek, Obad, Phil, Phlm, Jude).
const SHORT_ENGLISH_NAMES: Record<string, string> = {
  Genesis: 'Gen',
  Exodus: 'Exo',
  Leviticus: 'Lev',
  Numbers: 'Num',
  Deuteronomy: 'Deut',
  Joshua: 'Josh',
  Judges: 'Judg',
  Ruth: 'Rut',
  '1 Samuel': '1 Sam',
  '2 Samuel': '2 Sam',
  '1 Kings': '1 Kin',
  '2 Kings': '2 Kin',
  '1 Chronicles': '1 Chr',
  '2 Chronicles': '2 Chr',
  Ezra: 'Ezr',
  Nehemiah: 'Neh',
  Esther: 'Est',
  Job: 'Job',
  Psalms: 'Psa',
  Proverbs: 'Pro',
  Ecclesiastes: 'Eccl',
  'Song of Solomon': 'Song',
  Isaiah: 'Isa',
  Jeremiah: 'Jer',
  Lamentations: 'Lam',
  Ezekiel: 'Ezek',
  Daniel: 'Dan',
  Hosea: 'Hos',
  Joel: 'Joel',
  Amos: 'Amo',
  Obadiah: 'Obad',
  Jonah: 'Jon',
  Micah: 'Mic',
  Nahum: 'Nah',
  Habakkuk: 'Hab',
  Zephaniah: 'Zep',
  Haggai: 'Hag',
  Zechariah: 'Zec',
  Malachi: 'Mal',
  Matthew: 'Mat',
  Mark: 'Mar',
  Luke: 'Luk',
  John: 'Jhn',
  Acts: 'Act',
  Romans: 'Rom',
  '1 Corinthians': '1 Cor',
  '2 Corinthians': '2 Cor',
  Galatians: 'Gal',
  Ephesians: 'Eph',
  Philippians: 'Phil',
  Colossians: 'Col',
  '1 Thessalonians': '1 Ths',
  '2 Thessalonians': '2 Ths',
  '1 Timothy': '1 Tim',
  '2 Timothy': '2 Tim',
  Titus: 'Tit',
  Philemon: 'Phlm',
  Hebrews: 'Heb',
  James: 'Jas',
  '1 Peter': '1 Pet',
  '2 Peter': '2 Pet',
  '1 John': '1 Jhn',
  '2 John': '2 Jhn',
  '3 John': '3 Jhn',
  Jude: 'Jude',
  Revelation: 'Rev',
};

export function getShortBookName(_translation: string, englishName: string): string {
  return SHORT_ENGLISH_NAMES[englishName] ?? englishName;
}

const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

export function bibleBookMatchesQuery(englishName: string, translation: string, query: string): boolean {
  const target = compact(query);
  if (!target) return false;
  if (compact(englishName).includes(target)) return true;
  if (compact(getLocalizedBookName(translation, englishName)).includes(target)) return true;
  if (compact(getShortBookName(translation, englishName)).includes(target)) return true;
  return false;
}
