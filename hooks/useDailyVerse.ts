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
      const apply = (next: Awaited<ReturnType<typeof getDailyVerse>>) => {
        if (cancelled) return;
        // Keep the previous object when the text is unchanged so Home (and its
        // carousel) don't re-render every focus/minute for identical data.
        setVerse((prev) => {
          if (prev === next) return prev;
          if (
            prev &&
            next &&
            prev.translation === next.translation &&
            prev.book === next.book &&
            prev.chapter === next.chapter &&
            prev.verse === next.verse &&
            prev.text === next.text
          ) {
            return prev;
          }
          return next;
        });
      };
      load().then(apply).catch(() => {});
      const id = setInterval(() => {
        load().then(apply).catch(() => {});
      }, 60_000);
      return () => {
        cancelled = true;
        clearInterval(id);
      };
    }, [load])
  );

  return verse;
}
