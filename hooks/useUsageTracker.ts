import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { recordUsageSession, UsageKind } from '@/database/usage';

export function useUsageTracker(kind: UsageKind) {
  const db = useSQLiteContext();
  const startedAt = useRef<number | null>(null);

  useEffect(() => {
    const start = () => {
      startedAt.current = Date.now();
    };
    const stop = () => {
      if (startedAt.current == null) return;
      const ms = Date.now() - startedAt.current;
      startedAt.current = null;
      recordUsageSession(db, kind, ms).catch(() => {});
    };

    start();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') start();
      else stop();
    });
    return () => {
      stop();
      sub.remove();
    };
  }, [db, kind]);
}
