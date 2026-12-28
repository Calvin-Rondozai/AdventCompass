import type { SQLiteDatabase } from 'expo-sqlite';
import {
  answerOnlineFromContext,
  ConversationTurn,
  describeGroqError,
  GROQ_AVAILABLE,
} from './groqAssistant';
import { citeableSources, ensureSearchIndexBuilt, searchContent, SearchChunk } from '@/database/searchIndex';
import { getVerseRange } from '@/database/bible';
import { findScriptureRefs } from '@/database/scriptureRefs';
import { getKv } from '@/database/kv';
import {
  companionGreeting,
  extractCompanionName,
  getCompanionName,
  nameAck,
  setCompanionName,
} from '@/services/aiCompanion';
import { DEFAULT_TRANSLATION } from '@/database/translations';
import { flattenLessonForAI, getCurrentWeekLesson } from '@/database/sabbathSchool';

export type ChatMessage = { id: string; role: 'user' | 'assistant'; text: string; sources?: SearchChunk[] };

// Bumped from 5 to 12 on request — with the app's full Bible/EGW/commentary/beliefs
// content already indexed locally (see database/searchIndex.ts), there's no reason to
// cap retrieval this low; a well-grounded, richly-backed answer needs more supporting
// excerpts to actually draw on than a handful. Groq's own latency dwarfs the extra
// prefill this costs, and its 131k-token context window has no trouble holding 12
// excerpts.
const SEARCH_RESULT_LIMIT = 12;

// Small talk doesn't need the model spun up at all — matched and answered instantly.
// Only exact (normalized) matches trigger this; "hi, what does the bible say about hope"
// still goes through the real pipeline since there's an actual question attached.
function greetingReply(name: string | null): string {
  return companionGreeting(name);
}
const FAREWELL_REPLY = 'Take care — come back anytime. 🙏';
const THANKS_REPLY = "You're so welcome. I'm here whenever you need me. 💛";
// A question about the assistant itself isn't in the Bible/EGW/commentary content, so
// without this it fell through to the real search+model pipeline, found no relevant
// excerpts, and answered with some version of "the app's content doesn't cover that" —
// a poor answer to one of the most basic things someone asks a new assistant.
const IDENTITY_REPLY =
  "I'm Hello C — your Adventist study friend in this app. 😊 I walk with you through the Bible, Ellen White's writings, commentary, and hymns already on your device. I can also offer Scripture-based counsel (grief, worry, temptation, family) without leaving Seventh-day Adventist teaching. I'll always show you where an answer came from.";

const GREETING_PHRASES = new Set([
  'hi', 'hey', 'hello', 'hiya', 'yo', 'howdy', 'greetings',
  'hi there', 'hey there', 'hello there',
  'good morning', 'good afternoon', 'good evening', 'morning', 'evening',
]);
const FAREWELL_PHRASES = new Set([
  'bye', 'goodbye', 'good bye', 'bye bye', 'see you', 'see ya', 'later',
  'take care', 'goodnight', 'good night', 'gotta go',
]);
const THANKS_PHRASES = new Set(['thanks', 'thank you', 'thanks a lot', 'thank you so much', 'ty', 'thx', 'appreciate it']);
const IDENTITY_PHRASES = new Set([
  'who are you', 'what are you', 'what is your name', "what's your name", 'your name',
  'tell me about yourself', 'introduce yourself', 'what can you do', 'what do you do',
  'are you an ai', 'are you a bot', 'are you a robot', 'are you human', 'are you real',
]);

// A closing prompt like ChatGPT/Gemini use, so a real answer doesn't just stop cold —
// appended in code (see askAssistant) rather than asked of the model itself. A
// deterministic append always works.
const FOLLOW_UP_PROMPTS = [
  'Does that meet you where you are, or should we sit with it a bit more?',
  'Want me to go deeper on any part of that?',
  'How does that land with you?',
  'Anything else on your heart about this?',
  'Would a verse to pray with help next?',
];

function randomFollowUp(): string {
  return FOLLOW_UP_PROMPTS[Math.floor(Math.random() * FOLLOW_UP_PROMPTS.length)];
}

function normalize(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[!.?,]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function quickReplyFor(question: string, name: string | null): string | null {
  const normalized = normalize(question);
  if (GREETING_PHRASES.has(normalized)) return greetingReply(name);
  if (FAREWELL_PHRASES.has(normalized)) return name ? `Take care, ${name} — come back anytime. 🙏` : FAREWELL_REPLY;
  if (THANKS_PHRASES.has(normalized)) return THANKS_REPLY;
  if (IDENTITY_PHRASES.has(normalized)) return IDENTITY_REPLY;
  return null;
}

function isNameOnlyMessage(question: string, extracted: string): boolean {
  const stripped = question
    .replace(/^(hi|hey|hello)[,.\s]*/i, '')
    .replace(/^(my name is|i(?:'?m| am)|call me|it'?s)\s+/i, '')
    .replace(new RegExp(extracted.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '')
    .replace(/[.!,]/g, '')
    .trim();
  return stripped.length === 0;
}

// A plain "look up a verse" ask doesn't need the model either — it's not a question to
// reason about, it's a direct row in the bible table. Only fires when the question is
// the reference plus incidental filler ("what does John 3:16 say", "show me Genesis
// 1:1"); anything with real question content beyond that (e.g. "what does John 3:16
// mean") still goes through search + the model, since that needs actual explanation.
const LOOKUP_FILLER_WORDS = new Set([
  'what', 'does', 'do', 'say', 'says', 'said', 'show', 'me', 'look', 'up', 'read',
  'give', 'tell', 'is', 'in', 'the', 'verse', 'text', 'of', 'please', 'can', 'you',
]);

function isDirectVerseLookup(question: string, refStart: number, refEnd: number): boolean {
  const remainder = (question.slice(0, refStart) + question.slice(refEnd))
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return remainder.every((w) => LOOKUP_FILLER_WORDS.has(w));
}

async function directVerseLookup(question: string, db: SQLiteDatabase): Promise<string | null> {
  const refs = findScriptureRefs(question);
  if (refs.length !== 1) return null; // ambiguous or a real question referencing multiple verses — let the model handle it
  const ref = refs[0];
  if (!isDirectVerseLookup(question, ref.start, ref.end)) return null;

  const translation = (await getKv(db, 'bible_translation')) || DEFAULT_TRANSLATION;
  const verses = await getVerseRange(db, translation, ref.book, ref.chapter, ref.verse, ref.verseEnd);
  if (!verses.length) return null; // reference doesn't exist (typo'd chapter/verse) — fall through to the real pipeline

  const label = ref.verseEnd ? `${ref.book} ${ref.chapter}:${ref.verse}-${ref.verseEnd}` : `${ref.book} ${ref.chapter}:${ref.verse}`;
  return `${label} (${translation})\n\n${verses.map((v) => v.text).join(' ')}\n\nWant me to explain this verse?`;
}

// "Which day is the Sabbath" is one of the most basic, most commonly asked questions this
// app's specific audience has, and retrieval can't be trusted to reliably surface the one
// or two best sources for it every time — a narrative EGW chapter that merely mentions "the
// Sabbath day" in passing can out-rank the actual doctrinal answer (Fundamental Belief #20)
// depending on what else is in the top-N results that question. Answered directly and
// deterministically instead, the same reasoning as the identity quick-replies above: a
// question this foundational deserves a guaranteed-correct answer, not a retrieval gamble.
const SABBATH_DAY_RE =
  /\b(which|what)\s+day\s+(is|does|was)?\s*(the\s+)?sabbath\b|\bwhen\s+is\s+(the\s+)?sabbath\b|\bis\s+(the\s+)?sabbath\s+(on\s+)?saturday\b|\bis\s+saturday\s+(the\s+)?sabbath\b/;

const SABBATH_DAY_REPLY =
  'The Sabbath is Saturday — the seventh day, from Friday sunset to Saturday sunset. 🌅 God rested on that day at Creation (Genesis 2:1-3), and the fourth commandment still sets it apart for rest and worship (Exodus 20:8-11). Want help thinking through how to keep it in your week?';

const SABBATH_DAY_SOURCES: SearchChunk[] = [
  { source: 'belief', ref: '20', title: 'Fundamental Belief #20: The Sabbath', text: '' },
  { source: 'bible', ref: 'Genesis|2|2', title: 'Genesis 2:2', text: '' },
  { source: 'bible', ref: 'Exodus|20|8', title: 'Exodus 20:8', text: '' },
];

// "This week's lesson" needs the WHOLE week's content (every day's blocks) as grounding,
// not a handful of keyword-matched excerpts — the normal search pipeline below is the
// wrong tool for it, so these two intents are detected and answered separately, before
// ever reaching search.
const LEADER_GUIDE_RE = /\bleader'?s?\s+guide\b|\bdiscussion\s+leader\b|\bhow\s+to\s+lead\b|\blead(ing)?\s+(this|the)\s+(discussion|lesson|class)\b/i;
// Bounded-distance (rather than the old unbounded [\s\S]*) so "lesson"/"week" and
// "summary"/"summarize"/"overview" can appear in EITHER order within ~30 chars of each
// other — catches natural phrasings like "give me this week's lesson summary" (lesson,
// then summary) as well as "summarize this week's lesson" (summary, then lesson), which
// the old lesson-must-come-before-summary-only ordering missed entirely.
const WEEK_SUMMARY_RE = /\b(lesson|week)\b[\s\S]{0,30}\b(summary|summarize|overview)\b|\b(summary|summarize|overview)\b[\s\S]{0,30}\b(lesson|week)\b/i;

const NO_LESSON_DOWNLOADED_REPLY =
  "I don't see a Sabbath School lesson downloaded for this week — download this quarter under More → Sabbath School first, then ask again.";

// Generous enough to cover a full week condensed for the model, while keeping the
// request bounded.
const WEEKLY_LESSON_MAX_CHARS = 6000;
// The default Groq response cap (see MAX_RESPONSE_TOKENS in groqAssistant.ts) is tuned for
// short Q&A and isn't enough room for a per-day breakdown across a full 7-day lesson —
// generous enough that a full week (overview + per-day talking points + punchline + verse)
// finishes without getting cut off mid-answer; Groq's own latency makes the extra length
// essentially free.
const WEEKLY_LESSON_ONLINE_MAX_TOKENS = 1500;

async function answerAboutWeeklyLesson(
  db: SQLiteDatabase,
  kind: 'summary' | 'leader_guide',
  callbacks?: AssistantCallbacks
): Promise<void> {
  const lesson = await getCurrentWeekLesson(db);
  if (!lesson) {
    callbacks?.onSection?.(NO_LESSON_DOWNLOADED_REPLY);
    return;
  }

  const lessonText = flattenLessonForAI(lesson, WEEKLY_LESSON_MAX_CHARS);
  const chunk: SearchChunk = {
    source: 'sabbath_school',
    ref: `${lesson.quarterId}|${lesson.week}`,
    title: `Sabbath School — Lesson ${lesson.week}: ${lesson.lessonTitle}`,
    text: lessonText,
  };
  const instruction =
    kind === 'summary'
      ? "Give a summary of this week's Sabbath School lesson for someone who hasn't read it yet. Start with the memory verse and a 2-3 sentence overview of the week's theme. Then, for each day in the lesson (using its own day title), give: 2-3 key talking points, and a short punchline — one memorable, quotable takeaway — with the specific Bible verse reference that backs it up. Only use verses that actually appear in the lesson text provided; don't invent references."
      : "I'm leading this week's Sabbath School discussion. Give me a leader's guide: an opening hook, how to walk the class through each day's key idea, and specific discussion questions to ask along the way.";

  if (!GROQ_AVAILABLE) {
    callbacks?.onSection?.("Hello C isn't configured yet. Please try again later.");
    return;
  }
  try {
    const rawText = await answerOnlineFromContext(
      instruction,
      [chunk],
      [],
      callbacks?.onToken,
      WEEKLY_LESSON_ONLINE_MAX_TOKENS,
      await getCompanionName(db)
    );
    const trimmed = rawText.trim();
    callbacks?.onSection?.(trimmed || "I'm not sure — I don't have a confident answer for that one.", [chunk]);
  } catch (error) {
    callbacks?.onSection?.(describeGroqError(error));
  }
}

export type AssistantCallbacks = {
  onToken?: (partialText: string) => void; // live text of whichever section is currently generating
  // fires once per finished section — push each as its own chat message. `sources` is the
  // retrieved chunks backing this whole answer (same set for every section of one question),
  // attached only to the last section so the UI shows one "Sources" row per answer, not one
  // per section.
  onSection?: (sectionText: string, sources?: SearchChunk[]) => void;
};

// Recent real Q&A turns (not greetings or direct verse lookups — those aren't the kind
// of thing a follow-up question refers back to), fed into the model as actual
// conversation history so a short follow-up ("where is that found?", "give me the
// proof", "what about verse 17?") resolves against what was just discussed instead of
// looking like a fresh, context-free (and easily mistaken for off-topic) question.
const MAX_STORED_HISTORY_TURNS = 20;
let conversationHistory: ConversationTurn[] = [];

// Called once after the UI loads the persisted chat transcript, so a re-opened session
// (or one resumed after a full app restart) has the model actually remembering what's
// visibly still on screen — without this, the transcript looked continuous but the
// model treated the very next message as the start of a brand new conversation, since
// `conversationHistory` is otherwise only ever built up from turns exchanged in the
// current in-memory session.
export function restoreConversationHistory(turns: ConversationTurn[]): void {
  conversationHistory = turns.slice(-MAX_STORED_HISTORY_TURNS);
}

export async function askAssistant(question: string, db: SQLiteDatabase, callbacks?: AssistantCallbacks): Promise<void> {
  let companionName = await getCompanionName(db);
  const extracted = extractCompanionName(question, !companionName);
  if (extracted && extracted !== companionName) {
    await setCompanionName(db, extracted);
    companionName = extracted;
    if (isNameOnlyMessage(question, extracted)) {
      callbacks?.onSection?.(nameAck(extracted));
      return;
    }
  }

  const quickReply = quickReplyFor(question, companionName);
  if (quickReply) {
    callbacks?.onSection?.(quickReply);
    return;
  }
  if (SABBATH_DAY_RE.test(question.toLowerCase())) {
    callbacks?.onSection?.(SABBATH_DAY_REPLY, SABBATH_DAY_SOURCES);
    return;
  }
  const verseLookup = await directVerseLookup(question, db);
  if (verseLookup) {
    callbacks?.onSection?.(verseLookup);
    return;
  }

  // Checked before search: both intents need the whole current week's lesson as
  // grounding, which search (built for short, keyword-matched excerpts) can't supply.
  if (LEADER_GUIDE_RE.test(question)) {
    await answerAboutWeeklyLesson(db, 'leader_guide', callbacks);
    return;
  }
  if (WEEK_SUMMARY_RE.test(question)) {
    await answerAboutWeeklyLesson(db, 'summary', callbacks);
    return;
  }

  await ensureSearchIndexBuilt(db);
  // A short follow-up ("what about verse 17?") often has little search signal of its
  // own — folding in the previous question's words gives keyword search something to
  // match even when the new question is mostly pronouns.
  const searchQuery = conversationHistory.length
    ? `${conversationHistory[conversationHistory.length - 1].question} ${question}`
    : question;

  const chunks = await searchContent(db, searchQuery, SEARCH_RESULT_LIMIT);

  if (!GROQ_AVAILABLE) {
    callbacks?.onSection?.("Hello C isn't configured yet. Please try again later.");
    return;
  }
  try {
    const rawText = await answerOnlineFromContext(
      question,
      chunks,
      conversationHistory,
      callbacks?.onToken,
      undefined,
      companionName
    );
    const trimmed = rawText.trim();
    const sectionText = trimmed || "I'm not sure — I don't have a confident answer for that one.";
    const displayText = trimmed ? `${sectionText}\n\n${randomFollowUp()}` : sectionText;
    callbacks?.onSection?.(displayText, chunks.length ? citeableSources(chunks, searchQuery) : undefined);
    conversationHistory.push({ question, answer: sectionText });
    if (conversationHistory.length > MAX_STORED_HISTORY_TURNS) conversationHistory.shift();
  } catch (error) {
    callbacks?.onSection?.(describeGroqError(error));
  }
}
