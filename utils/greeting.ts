export type TimeOfDay = 'night' | 'morning' | 'afternoon' | 'evening';

// Saturday Sabbath ends at this local hour when we aren't using GPS sunset.
const SATURDAY_SABBATH_END_HOUR = 19;

export function getTimeOfDay(date: Date = new Date()): TimeOfDay {
  const hour = date.getHours();
  if (hour < 5 || hour >= 20) return 'night';
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}

// The plain time-of-day greeting, with no Sabbath override — used for the dashboard's
// small "Good morning" label, which stays on this even while the big headline switches
// to "Happy Sabbath"/"Happy Preparation Day".
export function getTimeGreeting(date: Date = new Date()): string {
  switch (getTimeOfDay(date)) {
    case 'night':
      return 'Good Evening';
    case 'morning':
      return 'Good Morning';
    case 'afternoon':
      return 'Good Afternoon';
    case 'evening':
      return 'Good Evening';
  }
}

// Sabbath boundaries use the device's local clock only (no location permission).
export function getGreeting(date: Date = new Date()): string {
  const day = date.getDay(); // 0=Sunday .. 5=Friday, 6=Saturday

  if (day === 5) {
    // Preparation Day ends and Sabbath begins at a fixed 5pm.
    return date.getHours() < 17 ? 'Happy Preparation Day' : 'Happy Sabbath';
  }

  if (day === 6) {
    if (date.getHours() < SATURDAY_SABBATH_END_HOUR) return 'Happy Sabbath';
    // Past evening Saturday — Sabbath has ended, fall through to the normal greeting.
  }

  return getTimeGreeting(date);
}

export function formatLongDate(date: Date = new Date()): string {
  return date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}
