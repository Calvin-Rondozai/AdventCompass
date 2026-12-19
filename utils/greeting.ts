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

export function isPreparationDayNow(date: Date = new Date()): boolean {
  return date.getDay() === 5 && date.getHours() < 17;
}

export function isSabbathNow(date: Date = new Date()): boolean {
  const day = date.getDay();
  if (day === 5 && date.getHours() >= 17) return true;
  if (day === 6 && date.getHours() < SATURDAY_SABBATH_END_HOUR) return true;
  return false;
}

// Sabbath boundaries use the device's local clock only (no location permission).
export function getGreeting(date: Date = new Date()): string {
  if (isPreparationDayNow(date)) return 'Happy Preparation Day';
  if (isSabbathNow(date)) return 'Happy Sabbath';
  return getTimeGreeting(date);
}

export function formatLongDate(date: Date = new Date()): string {
  return date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}
