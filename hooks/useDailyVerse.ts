import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getThemedDailyVerse, getVerseFromPlan, getVerseOfDay, Verse } from '@/database/bible';
import { getActiveReadingPlanId } from '@/database/activeReadingPlan';
import { findAnyPlan } from '@/database/customReadingPlans';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';

// useFocusEffect (not a plain effect) so picking a different reading plan as the daily-
// verse source on the Reading Plans screen is reflected the moment the Home tab regains
// focus, instead of only on the next cold mount.
export function useDailyVerse() {
  const db = useSQLiteContext();
  const { translation } = useBibleTranslation();
  const [verse, setVerse] = useState<Verse | null>(null);

  const load = useCallback(async () => {
    const now = new Date();
    const themed = await getThemedDailyVerse(db, translation, now);
    if (themed) return themed;
    const planId = await getActiveReadingPlanId(db);
    const plan = planId ? await findAnyPlan(db, planId) : undefined;
    return plan ? getVerseFromPlan(db, translation, plan, now) : getVerseOfDay(db, translation, now);
  }, [db, translation]);

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      load().then((v) => {
        if (!cancelled) setVerse(v);
      });
      const id = setInterval(() => {
        load().then((v) => {
          if (!cancelled) setVerse(v);
        });
      }, 60_000);
      return () => {
        cancelled = true;
        clearInterval(id);
      };
    }, [load])
  );

  return verse;
}
