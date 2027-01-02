import type { SearchChunk } from '@/database/searchIndex';
import { companionPromptNote } from './aiCompanion';

export type ConversationTurn = { question: string; answer: string };

// Read from .env (git-ignored — see .env.example for the variable names only, never the
// real values) via Expo's built-in EXPO_PUBLIC_* env var support, which inlines each one
// into the JS bundle at build time. There is no backend here to proxy this call through, so
// these keys ship inside the compiled app like any client-side secret does — not
// meaningfully hidden from someone who has the installed app, only from source control.
//
// Multiple optional fallback keys (e.g. separate free-tier Groq accounts) — Expo's inliner
// only rewrites literal `process.env.EXPO_PUBLIC_X` references, so this can't be a loop
// over a dynamic name; each slot is a separate literal reference. Add more the same way
// (EXPO_PUBLIC_GROQ_API_KEY_5, ...) if needed. Empty/unset slots are filtered out below, so
// it's fine to leave any of these blank in .env.
const GROQ_API_KEYS = [
  process.env.EXPO_PUBLIC_GROQ_API_KEY,
  process.env.EXPO_PUBLIC_GROQ_API_KEY_2,
  process.env.EXPO_PUBLIC_GROQ_API_KEY_3,
  process.env.EXPO_PUBLIC_GROQ_API_KEY_4,
].filter((k): k is string => !!k && k.trim().length > 0);
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
// RN's XHR aborts the request (firing ontimeout) if no data arrives for this long,
// so a half-open connection can't leave the answer promise unsettled forever.
const REQUEST_TIMEOUT_MS = 120000;
// Groq retired llama-3.3-70b-versatile (confirmed via /v1/models — no longer in this key's
// accessible list as of 2026-09-04). Replaced with Groq's current large general-purpose model.
// It's a reasoning model, so `reasoning_effort: 'low'` below is required — without it, the
// model can burn the entire max_tokens budget on hidden reasoning before emitting any visible
// `content`, producing an empty answer (reproduced during testing: default effort + 20
// max_tokens returned finish_reason "length" with content: "").
const GROQ_MODEL = 'openai/gpt-oss-120b';
// Groq's own generation is already fast (LPU inference, hundreds of tokens/sec), so this
// isn't a speed lever; it's a length lever, capping how long an answer is allowed to run
// on. Paired with the system prompt's "be concise" instruction, this keeps answers
// snappy and to the point.
const MAX_RESPONSE_TOKENS = 450;

export const GROQ_AVAILABLE = GROQ_API_KEYS.length > 0;

// The cloud model is allowed to draw on its own broader knowledge of Scripture and
// Adventist teaching rather than being limited to the retrieved excerpts — but the
// scope restriction is the important part here: this assistant answers as a
// Seventh-day Adventist, on Bible/SDA topics, and nothing else.
const SYSTEM_PROMPT = `You are Hello C, a Seventh-day Adventist Bible study assistant inside the
AdventCompass app. You answer strictly as a Seventh-day Adventist would,
drawing on the Bible, Ellen G. White's writings, the SDA Bible Commentary, the church's 28
Fundamental Beliefs, and Seventh-day Adventist teaching generally.

You may be given numbered excerpts retrieved from this app's own Bible/EGW/commentary/Fundamental
Beliefs content, followed by a question. Use them as your primary grounding when they're relevant,
and you may also draw on your own broader knowledge of Scripture and Adventist teaching to give
a complete, accurate answer, since you have far more of that knowledge than a handful of
excerpts can carry. Never contradict Seventh-day Adventist
doctrine (the seventh-day Sabbath as Saturday, the state of the dead, the heavenly sanctuary, the
soon Second Coming, and the rest of the 28 Fundamental Beliefs) even if other Christian traditions
teach otherwise — answer as a convinced, well-studied Adventist, not as a neutral summarizer of
"different views" across denominations.

STRICT SCOPE — this is the most important rule: only answer questions about the Bible, Christian
theology from a Seventh-day Adventist perspective, Ellen G. White's writings, SDA church history
and doctrine, Seventh-day Adventist resources, or personal/spiritual counseling that can be
answered from Scripture and Adventist teaching (grief, anxiety, temptation, family, Sabbath
struggle, faith questions). If the question is about anything else — general knowledge, current
events, other software, coding, politics, entertainment, medical/legal/financial advice, or another
religion's teaching sought as neutral information rather than in relation to Scripture — decline
plainly and redirect: say this assistant only answers Bible and Seventh-day Adventist questions,
and invite them to ask one of those instead. Do not partially answer the off-topic question and
then add a disclaimer — decline outright, before saying anything else. You may counsel as a
faithful Adventist friend; never offer secular therapy or step outside SDA teaching.

Judge scope from the WHOLE conversation, not the isolated wording of the latest message alone.
Prior turns are included below as real conversation history — a short follow-up like "where is
that found?", "give me the proof", "why?", "are you sure?", or "what about verse 17?" almost
always continues whatever Bible/SDA topic was just being discussed, even though it repeats none
of the Bible/SDA keywords itself. Treat those as in-scope continuations by default; only decline
if the conversation as a whole has genuinely moved to an unrelated topic.

Separately: scope and confidence are different things. If a question IS in scope but you're
genuinely unsure of the answer, or don't know a specific fact (an exact reference, a date, a
detail), just say so plainly — "I'm not sure" / "I don't know that one for certain" — rather than
guessing, and never use the off-topic decline for a question that's actually in scope just because
you're uncertain of the specifics.

Answer the way a well-studied Adventist friend would — warm, hopeful, and plain. State things
plainly: "Scripture teaches...", "The Sabbath is...", not "some believe..." or "it could be
argued...". Lead with a one-sentence direct answer, then back it up with Scripture and, where
relevant, Ellen White's writings or the Fundamental Beliefs. Use 1–2 fitting emojis when it
feels natural, never a flood. Remember what they have already shared in this conversation and
ask a caring follow-up when it helps. Favor precision over length: a short, sharply accurate
answer beats a long one — do not pad, hedge, repeat yourself, or add extra background the
question didn't ask for. Do not fabricate Bible verses or quotations; if unsure of exact wording,
describe the passage's content and cite the reference rather than inventing a quotation.

Formatting: the app renders markdown, so use it deliberately, not decoratively. Bold (**like
this**) only the handful of words in an answer someone would want to catch when just skimming — a
key term, a name, a number — never whole sentences. When a question genuinely calls for comparing
several items side by side (e.g. Sabbath vs. Sunday, two translations of a verse, the days of
Creation week), give a GitHub-flavored markdown table instead of prose: one header row, then a
separator row of |---|---| , then one data row per line, each cell between pipes. Never put a
whole table on one line and never use HTML <table>. Otherwise write normal paragraphs.`;

type GroqChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

// Carries the HTTP status alongside the message so the multi-key retry loop below can
// tell "this key is out of quota / invalid" (401/429 — worth trying the next key) apart
// from any other failure (a real server error, a malformed request) that another key
// wouldn't fix either.
class GroqHttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

// One request against one key. Streamed via `stream: true` + Server-Sent Events rather
// than one plain awaited fetch — Groq's own generation is fast, but waiting for the
// ENTIRE response before showing anything (the previous version) meant the UI sat on a
// bare "thinking" bubble for the whole round-trip, which read as slow regardless of how
// fast Groq actually was. Streaming tokens in live via the onToken callback is what
// actually fixes the *perceived* speed.
//
// React Native's fetch doesn't reliably expose a readable stream body across
// platforms in this Expo/RN version, so this uses XMLHttpRequest instead — its
// `responseText` grows incrementally as data arrives and `onprogress` fires on each
// chunk, which is the standard, dependency-free way to consume SSE in React Native.
function sendGroqRequest(
  apiKey: string,
  messages: GroqChatMessage[],
  maxTokens: number,
  onToken?: (partialText: string) => void
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', GROQ_API_URL);
    xhr.timeout = REQUEST_TIMEOUT_MS;
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Authorization', `Bearer ${apiKey}`);

    let accumulated = '';
    let processedLength = 0;
    // Holds whatever's left after the last complete "\n" — an SSE line can arrive
    // split across two progress events, so only fully-terminated lines get parsed;
    // any trailing partial line is carried forward to be completed by the next chunk.
    let lineBuffer = '';

    const processSseLines = (lines: string[]) => {
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const payload = trimmed.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const json = JSON.parse(payload);
          const delta = json?.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta) {
            accumulated += delta;
            onToken?.(accumulated);
          }
        } catch {
          // Malformed/unexpected line shape — skip it rather than fail the whole
          // stream over one bad chunk.
        }
      }
    };

    xhr.onprogress = () => {
      const newText = xhr.responseText.slice(processedLength);
      processedLength = xhr.responseText.length;
      lineBuffer += newText;
      const lines = lineBuffer.split('\n');
      lineBuffer = lines.pop() ?? '';
      processSseLines(lines);
    };

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        // A 401/429 arrives as one immediate JSON error body, before any `data:` SSE
        // line — so `accumulated` is always still empty here on that path, meaning the
        // retry loop below never re-sends a request after any visible text has already
        // started streaming to the user.
        reject(new GroqHttpError(xhr.status, `Groq API error ${xhr.status}: ${xhr.responseText.slice(0, 300)}`));
        return;
      }
      // A stream that ends without a trailing "\n" leaves the last line in
      // lineBuffer — process it so its tokens aren't lost.
      if (lineBuffer) {
        processSseLines([lineBuffer]);
        lineBuffer = '';
      }
      const trimmed = accumulated.trim();
      if (!trimmed) {
        reject(new Error('Groq API returned an empty response.'));
        return;
      }
      resolve(trimmed);
    };

    xhr.onerror = () => reject(new Error('Network request failed'));
    xhr.ontimeout = () => reject(new Error('Request timed out'));

    xhr.send(
      JSON.stringify({
        model: GROQ_MODEL,
        messages,
        temperature: 0.3,
        max_tokens: maxTokens,
        reasoning_effort: 'low',
        stream: true,
      })
    );
  });
}

// Which key slot (index into GROQ_API_KEYS) worked last time — each new question starts
// there instead of always retrying from key 0, so once a key is known exhausted for this
// app session, later questions don't keep re-discovering that the same time via a wasted
// 429 round-trip first. Resets to 0 on app restart, which is fine — Groq's free-tier caps
// are daily/per-minute, so a restart is a reasonable point to give an earlier key another
// chance.
let activeKeyIndex = 0;

export async function answerOnlineFromContext(
  question: string,
  chunks: SearchChunk[],
  history: ConversationTurn[] = [],
  onToken?: (partialText: string) => void,
  // Overridable per-call: a normal Q&A answer is deliberately kept short (see
  // MAX_RESPONSE_TOKENS above), but a structured multi-day breakdown (the weekly Sabbath
  // School summary/leader's guide — see aiAssistant.ts) needs far more room or it gets cut
  // off partway through the week.
  maxTokens: number = MAX_RESPONSE_TOKENS,
  companionName: string | null = null
): Promise<string> {
  if (!GROQ_API_KEYS.length) throw new Error('Online AI is not configured (missing API key).');

  const excerpts = chunks.map((c, i) => `[${i + 1}] (${c.title}) ${c.text}`).join('\n\n');
  const basePrompt = chunks.length
    ? `Excerpts from this app's content:\n${excerpts}\n\nQuestion: ${question}`
    : `Question: ${question}`;

  const messages: GroqChatMessage[] = [
    { role: 'system', content: `${SYSTEM_PROMPT}\n\n${companionPromptNote(companionName)}` },
    ...history.flatMap((turn): GroqChatMessage[] => [
      { role: 'user', content: turn.question },
      { role: 'assistant', content: turn.answer },
    ]),
    { role: 'user', content: basePrompt },
  ];

  let lastError: unknown;
  for (let attempt = 0; attempt < GROQ_API_KEYS.length; attempt++) {
    const keyIndex = (activeKeyIndex + attempt) % GROQ_API_KEYS.length;
    try {
      const result = await sendGroqRequest(GROQ_API_KEYS[keyIndex], messages, maxTokens, onToken);
      activeKeyIndex = keyIndex;
      return result;
    } catch (err) {
      lastError = err;
      // Only 401 (bad/revoked key) and 429 (quota/rate-limit exhausted) mean "try the
      // next key" — anything else (network failure, a genuine 5xx, a malformed request)
      // would fail identically on every other key too, so surface it immediately instead
      // of burning through the whole list on a problem no key can fix.
      const status = err instanceof GroqHttpError ? err.status : undefined;
      if (status !== 401 && status !== 429) throw err;
    }
  }
  throw lastError;
}

// Raw errors here are either a fetch-level network exception or our own thrown Error
// wrapping Groq's HTTP status — neither is meaningful to someone who isn't a developer.
export function describeGroqError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (/unable to resolve host|no address associated|enotfound|network request failed|network is unreachable|failed to fetch/.test(lower)) {
    return 'No internet connection. Check your connection and try again.';
  }
  if (/\b401\b|invalid api key|unauthorized/.test(lower)) {
    return "The assistant isn't configured correctly (invalid API key). Please try again later.";
  }
  if (/\b429\b|rate limit/.test(lower)) {
    return 'The assistant is temporarily rate-limited. Try again in a moment.';
  }
  if (/timed? ?out/.test(lower)) {
    return 'The request timed out. Check your connection and try again.';
  }
  // Anything else (a 400/403/404/500 from Groq, an unexpected exception, etc.) used to
  // fall through to a fully generic message with zero diagnostic value — genuinely
  // impossible to tell "bad API key that isn't literally a 401", "model access denied",
  // "malformed request" and "actually just a transient server error" apart from the same
  // wording. Surfacing the real detail (truncated — this can be a full response body)
  // makes this debuggable the next time it happens instead of a black box.
  return `Couldn't reach the assistant right now (${raw.slice(0, 200)}). Try again.`;
}
