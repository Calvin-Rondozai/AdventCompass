import type { SQLiteDatabase } from 'expo-sqlite';

export const HIGHLIGHT_COLORS = ['yellow', 'green', 'blue', 'pink'] as const;
export type HighlightColor = (typeof HIGHLIGHT_COLORS)[number];

// Shared swatch hex values for every paragraph/verse-style highlighter in the app (Bible,
// EGW books, Sabbath School lessons) — one place to keep them visually consistent.
export const HIGHLIGHT_HEX: Record<'light' | 'dark', Record<HighlightColor, string>> = {
  light: { yellow: '#FDE047', green: '#86EFAC', blue: '#93C5FD', pink: '#F9A8D4' },
  dark: { yellow: '#CA8A04', green: '#16A34A', blue: '#2563EB', pink: '#DB2777' },
};

export const HIGHLIGHT_SWATCH: Record<'light' | 'dark', Record<HighlightColor, string>> = {
  light: { yellow: '#EAB308', green: '#22C55E', blue: '#3B82F6', pink: '#EC4899' },
  dark: { yellow: '#FACC15', green: '#4ADE80', blue: '#60A5FA', pink: '#F472B6' },
};

export type Highlight = { id: number; book: string; chapter: number; verse: number; color: HighlightColor; created_date: string };

export async function getAllHighlights(db: SQLiteDatabase): Promise<Highlight[]> {
  return db.getAllAsync<Highlight>('SELECT * FROM highlights ORDER BY created_date DESC');
}

export async function getHighlightsForChapter(
  db: SQLiteDatabase,
  book: string,
  chapter: number
): Promise<Map<number, HighlightColor>> {
  const rows = await db.getAllAsync<{ verse: number; color: HighlightColor }>(
    'SELECT verse, color FROM highlights WHERE book = ? AND chapter = ?',
    book,
    chapter
  );
  return new Map(rows.map((r) => [r.verse, r.color]));
}

export async function toggleHighlightColor(
  db: SQLiteDatabase,
  book: string,
  chapter: number,
  verse: number,
  color: HighlightColor
): Promise<HighlightColor | null> {
  const existing = await db.getFirstAsync<{ id: number; color: HighlightColor }>(
    'SELECT id, color FROM highlights WHERE book = ? AND chapter = ? AND verse = ?',
    book,
    chapter,
    verse
  );

  if (existing && existing.color === color) {
    await db.runAsync('DELETE FROM highlights WHERE id = ?', existing.id);
    return null;
  }
  if (existing) {
    await db.runAsync('UPDATE highlights SET color = ? WHERE id = ?', color, existing.id);
    return color;
  }
  await db.runAsync(
    'INSERT INTO highlights (book, chapter, verse, color, created_date) VALUES (?, ?, ?, ?, ?)',
    book,
    chapter,
    verse,
    color,
    new Date().toISOString()
  );
  return color;
}
