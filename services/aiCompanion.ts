import type { SQLiteDatabase } from 'expo-sqlite';
import { getKv, setKv } from '@/database/kv';

export const COMPANION_NAME_KEY = 'hello_c_user_name';

const NAME_BLOCKLIST = new Set([
  'a', 'an', 'the', 'just', 'not', 'very', 'really', 'here', 'back', 'done', 'fine',
  'good', 'ok', 'okay', 'yes', 'no', 'hi', 'hey', 'hello', 'thanks', 'sorry',
  'struggling', 'looking', 'trying', 'going', 'asking', 'wondering', 'reading',
  'studying', 'feeling', 'hurting', 'lost', 'confused', 'christian', 'adventist',
  'sda', 'bible', 'jesus', 'god', 'lord', 'prayer', 'help', 'please',
]);

function titleCaseName(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ');
}

function isPlausibleName(raw: string): boolean {
  const n = raw.trim();
  if (n.length < 2 || n.length > 40) return false;
  if (!/^[A-Za-z][A-Za-z' -]+$/.test(n)) return false;
  const parts = n.toLowerCase().split(/\s+/);
  if (parts.length > 2) return false;
  return parts.every((p) => !NAME_BLOCKLIST.has(p));
}

export async function getCompanionName(db: SQLiteDatabase): Promise<string | null> {
  const value = await getKv(db, COMPANION_NAME_KEY);
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function setCompanionName(db: SQLiteDatabase, name: string): Promise<void> {
  await setKv(db, COMPANION_NAME_KEY, titleCaseName(name));
}

// Pulls a name from "I'm Calvin", "my name is Calvin", "call me Calvin", or a
// one/two-word reply that is only a name (used when we just asked what to call them).
export function extractCompanionName(text: string, allowBareName: boolean): string | null {
  const trimmed = text.trim().replace(/[.!]+$/g, '');
  const intro = trimmed.match(
    /^(?:hi|hey|hello)?[,.\s]*(?:my name is|i(?:'?m| am)|call me|it'?s)\s+([A-Za-z][A-Za-z'-]{1,24}(?:\s+[A-Za-z][A-Za-z'-]{1,24})?)/i
  );
  if (intro?.[1] && isPlausibleName(intro[1])) return titleCaseName(intro[1]);

  if (allowBareName && isPlausibleName(trimmed) && !/\?/.test(text)) {
    return titleCaseName(trimmed);
  }
  return null;
}

export function companionGreeting(name: string | null): string {
  if (name) {
    return `Hey ${name}! 😊 I'm Hello C — your Adventist study friend. What's on your heart today: a verse, a hymn, this week's lesson, or something you're walking through?`;
  }
  return `Hey! 😊 I'm Hello C — your Adventist study friend. What should I call you? Then we can talk Scripture, the writings, or whatever you're carrying.`;
}

export function nameAck(name: string): string {
  return `Great to meet you, ${name}! 😊 I'll remember that. What's on your heart — a passage, a question, or something you need prayerful counsel on?`;
}

export function companionPromptNote(name: string | null): string {
  const who = name ? `The person's name is ${name} — use it naturally now and then, not in every sentence.` : `You do not know their name yet. If they tell you, greet them by it.`;
  return `${who} Be a warm Seventh-day Adventist friend: caring, hopeful, a little playful with 1–2 fitting emojis when it feels natural (never a flood). Remember what they share in this chat and follow up on it. You may offer biblical counseling (grief, anxiety, temptation, family, faith struggles) from Scripture, Ellen White, and SDA teaching only — never secular therapy, never medical/legal/financial advice, never anything that steps outside Adventist faith. Stay in Bible/SDA scope. End with a kind follow-up question when it helps.`;
}
