import { BIBLE_BOOKS } from './bibleBooks';

export type ChapterADayEntry = { book: string; chapter: number };

// Official "Bible Readings" one-chapter-a-day calendars from Revival & Reformation's
// Believe His Prophets program (https://www.revivalandreformation.org/bhp). Every day
// reads the next sequential chapter of whichever book it's on, so each year compresses
// into contiguous runs: {book, chapter on the run's first day, 0-indexed day-of-year,
// how many days the run spans}. `startDay` is 0 = Jan 1.
type BhpRun = { book: string; startChapter: number; startDay: number; days: number };

// 2026 schedule PDF: cdn.ministerialassociation.org/cdn/believe-his-prophets/2026 R&R Bible
// Reading Plan A4.pdf
const BHP_2026_RUNS: BhpRun[] = [
  { book: '1 Samuel', startChapter: 24, startDay: 0, days: 8 },
  { book: '2 Samuel', startChapter: 1, startDay: 8, days: 24 },
  { book: '1 Kings', startChapter: 1, startDay: 32, days: 22 },
  { book: '2 Kings', startChapter: 1, startDay: 54, days: 25 },
  { book: '1 Chronicles', startChapter: 1, startDay: 79, days: 29 },
  { book: '2 Chronicles', startChapter: 1, startDay: 108, days: 36 },
  { book: 'Ezra', startChapter: 1, startDay: 144, days: 10 },
  { book: 'Nehemiah', startChapter: 1, startDay: 154, days: 13 },
  { book: 'Esther', startChapter: 1, startDay: 167, days: 10 },
  { book: 'Job', startChapter: 1, startDay: 177, days: 42 },
  { book: 'Psalms', startChapter: 1, startDay: 219, days: 146 },
];

// 2027 schedule PDF: 2027_RR_Bible_Reading_Plan_US_Letter.pdf
// Jan 1 = Psalm 147 … Dec 31 = Luke 16.
const BHP_2027_RUNS: BhpRun[] = [
  { book: 'Psalms', startChapter: 147, startDay: 0, days: 4 },
  { book: 'Proverbs', startChapter: 1, startDay: 4, days: 31 },
  { book: 'Ecclesiastes', startChapter: 1, startDay: 35, days: 12 },
  { book: 'Song of Solomon', startChapter: 1, startDay: 47, days: 8 },
  { book: 'Isaiah', startChapter: 1, startDay: 55, days: 66 },
  { book: 'Jeremiah', startChapter: 1, startDay: 121, days: 52 },
  { book: 'Lamentations', startChapter: 1, startDay: 173, days: 5 },
  { book: 'Ezekiel', startChapter: 1, startDay: 178, days: 48 },
  { book: 'Daniel', startChapter: 1, startDay: 226, days: 12 },
  { book: 'Hosea', startChapter: 1, startDay: 238, days: 14 },
  { book: 'Joel', startChapter: 1, startDay: 252, days: 3 },
  { book: 'Amos', startChapter: 1, startDay: 255, days: 9 },
  { book: 'Obadiah', startChapter: 1, startDay: 264, days: 1 },
  { book: 'Jonah', startChapter: 1, startDay: 265, days: 4 },
  { book: 'Micah', startChapter: 1, startDay: 269, days: 7 },
  { book: 'Nahum', startChapter: 1, startDay: 276, days: 3 },
  { book: 'Habakkuk', startChapter: 1, startDay: 279, days: 3 },
  { book: 'Zephaniah', startChapter: 1, startDay: 282, days: 3 },
  { book: 'Haggai', startChapter: 1, startDay: 285, days: 2 },
  { book: 'Zechariah', startChapter: 1, startDay: 287, days: 14 },
  { book: 'Malachi', startChapter: 1, startDay: 301, days: 4 },
  { book: 'Matthew', startChapter: 1, startDay: 305, days: 28 },
  { book: 'Mark', startChapter: 1, startDay: 333, days: 16 },
  { book: 'Luke', startChapter: 1, startDay: 349, days: 16 },
];

const BHP_BY_YEAR: Record<number, BhpRun[]> = {
  2026: BHP_2026_RUNS,
  2027: BHP_2027_RUNS,
};

function bhpChapterForDayOfYear(runs: BhpRun[], dayOfYear: number): ChapterADayEntry | null {
  for (const run of runs) {
    if (dayOfYear >= run.startDay && dayOfYear < run.startDay + run.days) {
      return { book: run.book, chapter: run.startChapter + (dayOfYear - run.startDay) };
    }
  }
  return null;
}

// Fallback for years without a published BHP calendar: Jan 1, 2024 = Genesis 1, then
// canonical order wrapping at Revelation 22.
const EPOCH_UTC = Date.UTC(2024, 0, 1);
const TOTAL_CHAPTERS = BIBLE_BOOKS.reduce((sum, b) => sum + b.chapters, 0);

function chapterAtIndex(index: number): ChapterADayEntry {
  let i = index;
  for (const book of BIBLE_BOOKS) {
    if (i < book.chapters) return { book: book.name, chapter: i + 1 };
    i -= book.chapters;
  }
  return { book: BIBLE_BOOKS[0].name, chapter: 1 };
}

export function getChapterADay(date: Date = new Date()): ChapterADayEntry {
  const year = date.getFullYear();
  const todayUTC = Date.UTC(year, date.getMonth(), date.getDate());
  const yearStartUTC = Date.UTC(year, 0, 1);
  const dayOfYear = Math.floor((todayUTC - yearStartUTC) / 86_400_000);

  const runs = BHP_BY_YEAR[year];
  if (runs) {
    const bhpChapter = bhpChapterForDayOfYear(runs, dayOfYear);
    if (bhpChapter) return bhpChapter;
  }

  const daysSinceEpoch = Math.floor((todayUTC - EPOCH_UTC) / 86_400_000);
  const index = ((daysSinceEpoch % TOTAL_CHAPTERS) + TOTAL_CHAPTERS) % TOTAL_CHAPTERS;
  return chapterAtIndex(index);
}
