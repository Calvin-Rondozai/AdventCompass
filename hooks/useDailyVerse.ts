import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { getDailyVerse } from '@/database/dailyVerse';
import type { Verse } from '@/database/bible';
import { useBibleTranslation } from '@/hooks/useBibleTranslation';

// useFocusEffect (not a plain effect) so picking a different reading plan as the daily-
// verse source on the Reading Plans screen is reflected the moment the Home tab regains
// focus, instead of only on the next cold mount.
export function useDailyVerse() {
  const db = useSQLiteContext();
  const { translation } = useBibleTranslation();
  const [verse, setVerse] = useState<Verse | null>(null);

  const load = useCallback(async () => {
    return getDailyVerse(db, { date: new Date(), translation });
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
