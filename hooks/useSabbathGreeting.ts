import { useEffect, useState } from 'react';
import { getGreeting } from '@/utils/greeting';

const REFRESH_INTERVAL_MS = 60_000; // recompute each minute so the 5pm/sunset boundaries flip live

// Drives the home screen's Friday/Saturday Sabbath greeting from the phone's local
// date and time only — no location permission. Friday flips to "Happy Sabbath" at
// 5pm; Saturday ends Sabbath at a fixed evening hour.
export function useSabbathGreeting(): string {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), REFRESH_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return getGreeting(now);
}
