import type { SQLiteDatabase } from 'expo-sqlite';
import { getKv } from './kv';
import { getActiveReadingPlanId } from './activeReadingPlan';
import { findAnyPlan } from './customReadingPlans';
import { getThemedDailyVerse, getVerseFromPlan, getVerseOfDay, type Verse } from './bible';
import {
  DEFAULT_TRANSLATION,
  isBundledTranslation,
  isSupportedTranslation,
} from './translations';

const TRANSLATION_KEY = 'bible_translation';

// The saved translation, falling back to the bundled one if it isn't supported or has
// no downloaded rows yet. Mirrors useBibleTranslation's own validation so Home and the
// daily-verse notification always show the same text.
export async function getStoredTranslation(db: SQLiteDatabase): Promise<string> {
  const stored = await getKv(db, TRANSLATION_KEY);
  if (stored && isSupportedTranslation(stored)) {
    if (isBundledTranslation(stored)) return stored;
    const row = await db.getFirstAsync<{ n: number }>(
      'SELECT COUNT(*) as n FROM bible WHERE translation = ?',
      stored
    );
    if ((row?.n ?? 0) > 0) return stored;
  }
  return DEFAULT_TRANSLATION;
}

// Same selection order as the Home dashboard: Sabbatical/preparation-day verse first,
// then the active reading plan if one is selected, then a whole-Bible daily pick.
export async function getDailyVerse(
  db: SQLiteDatabase,
  options: { date?: Date; translation?: string } = {}
): Promise<Verse | null> {
  const date = options.date ?? new Date();
  const translation = options.translation ?? (await getStoredTranslation(db));
  const themed = await getThemedDailyVerse(db, translation, date);
  if (themed) return themed;
  const planId = await getActiveReadingPlanId(db);
  const plan = planId ? await findAnyPlan(db, planId) : undefined;
  return plan ? getVerseFromPlan(db, translation, plan, date) : getVerseOfDay(db, translation, date);
}
