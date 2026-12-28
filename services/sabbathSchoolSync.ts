import type { SQLiteDatabase } from 'expo-sqlite';
import { getKv, setKv } from '@/database/kv';
import {
  hasQuarter,
  quarterVariantId,
  saveQuarter,
  SabbathBlock,
  SabbathDay,
  SabbathLesson,
  SabbathQuarterData,
} from '@/database/sabbathSchool';
import { parseTableFromText } from '@/utils/markdownTable';
import { beginPriorityDownload, endPriorityDownload } from '@/services/assetDownloads';

// The official Sabbath School app (Adventech, for the GC Sabbath School & Personal
// Ministries department) has no public API — but its content repo is public, unauthenticated,
// and served as plain files over the raw.githubusercontent.com CDN (no GitHub API rate limit).
// Content itself carries a GC copyright notice restricting reproduction without written
// authorization — this app only caches it locally for the signed-in user's own offline
// reading, the same personal-use basis already applied to other copyrighted sources here.
// Exported for services/sabbathPdfSync.ts — the info.yml files under this root are
// public and shared by every division, even the ones whose actual PDFs live elsewhere.
export const REPO_ROOT = 'https://raw.githubusercontent.com/Adventech/sabbath-school-lessons/stage/src';
const LAST_SYNC_KEY = 'sabbath_school_last_sync';
const WEEKS_PER_QUARTER = 13;
const DAYS_PER_WEEK = 7;

// Module-level (not tied to any one screen's component state): the Sabbath School screen
// can be exited mid-download
// (large quarters are fetched day-file-by-day-file over a slow connection) and the sync
// must keep running and keep reporting progress rather than being silently dropped, and a
// second call — e.g. re-opening the screen — must attach to the one already in flight
// instead of starting a duplicate.
export type SyncProgress = { current: number; total: number; label: string };
let syncTask: Promise<SyncResult> | null = null;
let syncProgress: SyncProgress | null = null;
const syncListeners = new Set<(p: SyncProgress | null) => void>();

export function isSyncingSabbathSchool(): boolean {
  return syncTask !== null;
}

export function getSabbathSyncProgress(): SyncProgress | null {
  return syncProgress;
}

export function getActiveSabbathSyncTask(): Promise<SyncResult> | null {
  return syncTask;
}

export function subscribeSabbathSync(listener: (p: SyncProgress | null) => void): () => void {
  syncListeners.add(listener);
  return () => syncListeners.delete(listener);
}

function setSyncProgress(p: SyncProgress | null): void {
  syncProgress = p;
  syncListeners.forEach((listener) => listener(p));
}

// The app's network can be slow or stalling (mobile data, throttled Wi-Fi). A short
// timeout here used to abort an entire sync whenever a tiny info.yml or day file took
// more than a few seconds, which looked like "nothing downloads". Keep each attempt
// generous, retry transient failures with backoff, and only treat HTTP 4xx (other than
// 408/429) as a real "not published" answer.
const FETCH_TIMEOUT_MS = 90_000;
const FETCH_ATTEMPTS = 4;
const RETRY_BASE_DELAY_MS = 1500;

export function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export type FetchTextResult =
  | { kind: 'ok'; text: string }
  | { kind: 'missing' }
  | { kind: 'error' };

// Exported for services/sabbathPdfSync.ts, which fetches the same repo's public
// info.yml files for title/human_date metadata.
export async function fetchTextDetailed(
  url: string,
  timeoutMs = FETCH_TIMEOUT_MS,
  attempts = FETCH_ATTEMPTS
): Promise<FetchTextResult> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let transient = false;
    try {
      const res = await fetch(url, { signal: controller.signal });
      if (res.ok) {
        return { kind: 'ok', text: await res.text() };
      }
      if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
        return { kind: 'missing' };
      }
      transient = true;
    } catch {
      transient = true;
    } finally {
      clearTimeout(timer);
    }
    if (transient && attempt < attempts) await wait(RETRY_BASE_DELAY_MS * attempt);
  }
  return { kind: 'error' };
}

export async function fetchText(url: string, timeoutMs = FETCH_TIMEOUT_MS): Promise<string | null> {
  const result = await fetchTextDetailed(url, timeoutMs);
  return result.kind === 'ok' ? result.text : null;
}

// Sabbath School quarters run on calendar quarters (2026-01 = Jan-Mar 2026), though the
// actual start date is the last Saturday of the prior month.
export function quarterCodeForDate(date: Date): string {
  const quarter = Math.floor(date.getMonth() / 3) + 1;
  return `${date.getFullYear()}-0${quarter}`;
}

// A best-effort cover preview for a division that hasn't been downloaded yet — the cover
// path is deterministic (same folder-naming convention fetchQuarter uses), so this can show
// real cover art in the library browser before committing to a full download. If that
// division/quarter isn't actually published yet (e.g. a translation still lags a quarter
// behind), the image simply fails to load and the caller's fallback UI takes over.
export function guessCoverUrl(lang: string, suffix: string, code: string = quarterCodeForDate(new Date())): string {
  return `${REPO_ROOT}/${lang}/${code}${suffix}/cover.png`;
}

// Exported for services/sabbathPdfSync.ts, which needs the same "step back a quarter"
// math when probing for the most recent published quarter on a division's own site.
export function shiftQuarter(code: string, delta: number): string {
  const [yearStr, qStr] = code.split('-');
  let year = Number(yearStr);
  let q = Number(qStr) + delta;
  while (q < 1) {
    q += 4;
    year -= 1;
  }
  while (q > 4) {
    q -= 4;
    year += 1;
  }
  return `${year}-0${q}`;
}

// Exported for services/sabbathPdfSync.ts — it fetches the same repo's info.yml for
// title/human_date metadata (that part is public) even though the PDFs it links to
// aren't (see that file for why).
export function parseYamlScalars(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of raw.split('\n')) {
    const m = line.match(/^\s*([a-zA-Z_]+):\s*"?([^"]*)"?\s*$/);
    if (m && m[2] !== undefined && !line.trim().startsWith('-')) {
      out[m[1]] = m[2].trim();
    }
  }
  return out;
}

function parseDayFile(raw: string): { title: string; date: string; blocks: SabbathBlock[] } | null {
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!fmMatch) return null;
  const meta = parseYamlScalars(fmMatch[1]);
  const body = fmMatch[2];

  const blocks: SabbathBlock[] = [];
  const lines = body.split('\n');
  let buf: string[] = [];
  let bufType: SabbathBlock['type'] = 'paragraph';
  const flush = () => {
    if (buf.length) {
      const text = bufType === 'table' ? buf.join('\n') : cleanInline(buf.join(' '));
      if (text) blocks.push({ type: bufType, text });
    }
    buf = [];
    bufType = 'paragraph';
  };
  const isSepLine = (value: string) => /^[\s|:-]+$/.test(value.trim()) && value.includes('-') && value.includes('|');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    const next = lines[i + 1]?.trimEnd() ?? '';
    if (!line.trim()) {
      flush();
      continue;
    }
    if (/^#{2,6}\s+/.test(line)) {
      flush();
      blocks.push({ type: 'heading', text: cleanInline(line.replace(/^#{2,6}\s+/, '')) });
      continue;
    }
    if (line.includes('|') && isSepLine(next)) {
      flush();
      const tableLines = [line, next];
      i += 2;
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        tableLines.push(lines[i].trimEnd());
        i++;
      }
      i--;
      const parsed = parseTableFromText(tableLines.join('\n'));
      if (parsed) {
        blocks.push({
          type: 'table',
          text: tableLines.join('\n'),
          header: parsed.header.map(cleanInline),
          rows: parsed.rows.map((row) => row.map(cleanInline)),
        });
      } else {
        blocks.push({ type: 'paragraph', text: cleanInline(tableLines.join(' ')) });
      }
      continue;
    }
    // Discussion questions are wrapped in a single backtick-fenced line in the source —
    // the only reliable signal separating them from ordinary prose (some end in "?" too).
    const questionMatch = line.trim().match(/^`(.+)`$/);
    if (questionMatch) {
      flush();
      blocks.push({ type: 'question', text: cleanInline(questionMatch[1]) });
      continue;
    }
    // A lone "**Discussion Questions**:" style line is a bold sub-heading, not body prose.
    const boldLabelMatch = line.trim().match(/^\*\*(.+?)\*\*(:?)\s*$/);
    if (boldLabelMatch) {
      flush();
      blocks.push({ type: 'heading', text: cleanInline(boldLabelMatch[1]) + boldLabelMatch[2] });
      continue;
    }
    if (/^>\s?/.test(line)) {
      if (bufType !== 'quote') flush();
      bufType = 'quote';
      buf.push(line.replace(/^>\s?/, ''));
      continue;
    }
    if (/^-{3,}\s*$/.test(line)) {
      flush();
      continue;
    }
    if (bufType === 'quote') flush();
    buf.push(line.trim());
  }
  flush();

  return { title: meta.title ?? '', date: meta.date ?? '', blocks };
}

function cleanInline(text: string): string {
  return text
    .replace(/<\/?p>/g, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/_\*?/g, '')
    .replace(/\\/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

type QuarterFetchResult =
  | { state: 'ok'; data: SabbathQuarterData }
  | { state: 'missing' }
  | { state: 'error' };

async function fetchQuarter(
  lang: string,
  code: string,
  edition: string,
  onDay?: () => void
): Promise<QuarterFetchResult> {
  const folder = `${code}${edition}`;
  const base = `${REPO_ROOT}/${lang}/${folder}`;
  const infoResult = await fetchTextDetailed(`${base}/info.yml`);
  if (infoResult.kind === 'missing') return { state: 'missing' };
  if (infoResult.kind === 'error') return { state: 'error' };
  const info = parseYamlScalars(infoResult.text);

  const lessons: SabbathLesson[] = [];
  for (let week = 1; week <= WEEKS_PER_QUARTER; week++) {
    const weekCode = String(week).padStart(2, '0');
    const days: SabbathDay[] = [];
    for (let day = 1; day <= DAYS_PER_WEEK; day++) {
      const dayCode = String(day).padStart(2, '0');
      const result = await fetchTextDetailed(`${base}/${weekCode}/${dayCode}.md`);
      onDay?.();
      // A genuine 404 just means this edition doesn't publish that day. A transient
      // failure means the connection stalled or dropped: abort the whole quarter
      // instead of caching an incomplete one that would never be retried.
      if (result.kind === 'missing') continue;
      if (result.kind === 'error') return { state: 'error' };
      const parsed = parseDayFile(result.text);
      if (parsed) days.push({ day, title: parsed.title, date: parsed.date, blocks: parsed.blocks });
    }
    if (days.length === 0) continue;
    lessons.push({ week, title: days[0].title, startDate: days[0].date, days });
  }
  if (lessons.length === 0) return { state: 'missing' };

  return {
    state: 'ok',
    data: {
      id: quarterVariantId(lang, code, edition),
      code,
      lang,
      edition,
      title: info.title ?? code,
      description: info.description ?? '',
      humanDate: info.human_date ?? '',
      startDate: info.start_date ?? '',
      endDate: info.end_date ?? '',
      cover: `${base}/cover.png`,
      lessons,
    },
  };
}

export type SyncResult = { synced: boolean; code?: string; reason?: string; retry?: boolean };

// Called on app launch/foreground, from the manual Update button, and from the background
// sync pass — the standard edition in English and chiShona. Other editions (Easy Reading,
// InVerse) are downloaded via syncSpecificQuarter by the background sync pass and the
// language picker. Only ever moves forward: the current quarter and the next one — past
// quarters are never auto-downloaded, only kept if already on the device.
export function syncSabbathSchool(db: SQLiteDatabase, options: { force?: boolean } = {}): Promise<SyncResult> {
  if (syncTask) return syncTask;

  syncTask = (async () => {
    beginPriorityDownload();
    try {
      const today = new Date();
      const candidates = [quarterCodeForDate(today), shiftQuarter(quarterCodeForDate(today), 1)];
      const languages = ['en', 'sn'];

      // Figure out which (lang, code) pairs actually need fetching up front, so the
      // progress total reflects real work instead of counting quarters that'll be
      // skipped instantly because they're already on disk.
      const pending: { lang: string; code: string }[] = [];
      for (const lang of languages) {
        for (const code of candidates) {
          const id = quarterVariantId(lang, code, '');
          if (options.force || !(await hasQuarter(db, id))) pending.push({ lang, code });
        }
      }

      const totalDays = pending.length * WEEKS_PER_QUARTER * DAYS_PER_WEEK;
      let doneDays = 0;
      let syncedAny = false;
      let needsRetry = false;
      if (totalDays > 0) setSyncProgress({ current: 0, total: totalDays, label: 'Downloading lessons…' });

      for (const { lang, code } of pending) {
        const result = await fetchQuarter(lang, code, '', () => {
          doneDays += 1;
          setSyncProgress({ current: doneDays, total: totalDays, label: 'Downloading lessons…' });
        });
        if (result.state === 'error') {
          needsRetry = true;
          continue;
        }
        if (result.state !== 'ok') continue;
        await saveQuarter(db, result.data);
        syncedAny = true;
      }

      if (syncedAny) {
        await setKv(db, LAST_SYNC_KEY, new Date().toISOString());
        return { synced: true, retry: needsRetry };
      }
      return { synced: false, reason: 'No new quarter available or offline', retry: needsRetry };
    } finally {
      endPriorityDownload();
      syncTask = null;
      setSyncProgress(null);
    }
  })();

  return syncTask;
}

const TRANSLATION_LAG_LOOKBACK = 4;

// Explicit, user-triggered download of a specific language/edition — used by the
// Sabbath School screen's language picker, never called automatically. Non-English
// translations (and Easy Reading) commonly lag a quarter or more behind the English
// original, so if the current quarter isn't translated yet, step backward until we find
// the most recent one that is, rather than reporting "not available" for a quarter that
// simply hasn't been translated yet.
export function syncSpecificQuarter(
  db: SQLiteDatabase,
  lang: string,
  edition: string,
  code: string = quarterCodeForDate(new Date())
): Promise<SyncResult> {
  if (syncTask) return syncTask;

  syncTask = (async () => {
    beginPriorityDownload();
    try {
      const daysPerCandidate = WEEKS_PER_QUARTER * DAYS_PER_WEEK;
      const totalDays = (TRANSLATION_LAG_LOOKBACK + 1) * daysPerCandidate;
      let doneDays = 0;
      let candidate = code;
      for (let i = 0; i <= TRANSLATION_LAG_LOOKBACK; i++) {
        if (await hasQuarter(db, quarterVariantId(lang, candidate, edition))) {
          return { synced: false, code: candidate };
        }
        setSyncProgress({ current: doneDays, total: totalDays, label: `Checking ${candidate}…` });
        const result = await fetchQuarter(lang, candidate, edition, () => {
          doneDays += 1;
          setSyncProgress({ current: doneDays, total: totalDays, label: `Downloading ${candidate}…` });
        });
        if (result.state === 'error') {
          // Don't fall back to an older quarter just because this connection stalled —
          // report the failure so the user can simply try again.
          return { synced: false, reason: 'Connection interrupted. Try again.', retry: true };
        }
        if (result.state === 'ok') {
          await saveQuarter(db, result.data);
          return { synced: true, code: candidate };
        }
        // Whether this candidate failed at the info.yml stage (nothing fetched yet) or
        // partway through its days, count its whole slice as "checked" now so the bar
        // keeps moving candidate-to-candidate instead of sitting frozen at 0% while
        // several quarters in a row turn out not to be published for this division/
        // language yet — it should visibly climb even before any real download starts.
        doneDays = (i + 1) * daysPerCandidate;
        candidate = shiftQuarter(candidate, -1);
      }
      return { synced: false, reason: 'Not available for this language/edition yet' };
    } finally {
      endPriorityDownload();
      syncTask = null;
      setSyncProgress(null);
    }
  })();

  return syncTask;
}

export async function getLastSyncTime(db: SQLiteDatabase): Promise<string | null> {
  return getKv(db, LAST_SYNC_KEY);
}
