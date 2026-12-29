import { useCallback, useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { getKv, setKv } from '@/database/kv';
import {
  DEFAULT_TRANSLATION,
  isBundledTranslation,
  isSupportedTranslation,
} from '@/database/translations';
import { refreshDailyVerseNotifications } from '@/services/notifications';

const KEY = 'bible_translation';

export function useBibleTranslation() {
  const db = useSQLiteContext();
  const [translation, setTranslationState] = useState(DEFAULT_TRANSLATION);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getKv(db, KEY).then(async (value) => {
      if (cancelled) return;
      if (isSupportedTranslation(value)) {
        if (isBundledTranslation(value)) {
          setTranslationState(value as string);
        } else {
          const row = await db.getFirstAsync<{ n: number }>(
            'SELECT COUNT(*) as n FROM bible WHERE translation = ?',
            value
          );
          if (cancelled) return;
          setTranslationState((row?.n ?? 0) > 0 ? (value as string) : DEFAULT_TRANSLATION);
        }
      } else {
        setTranslationState(DEFAULT_TRANSLATION);
        if (value) setKv(db, KEY, DEFAULT_TRANSLATION).catch(() => {});
      }
      setLoaded(true);
    }).catch(() => {
      if (!cancelled) setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [db]);

  const setTranslation = useCallback(
    (next: string) => {
      setTranslationState(next);
      setKv(db, KEY, next)
        .then(() => refreshDailyVerseNotifications(db))
        .catch(() => {});
    },
    [db]
  );

  return { translation, setTranslation, loaded };
}
