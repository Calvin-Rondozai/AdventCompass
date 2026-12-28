import { Directory, DownloadTask, File, Paths, type DownloadTaskOptions } from 'expo-file-system';
import { Platform } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  EGW_REMOTE_FILES,
  HYMN_AUDIO_NUMBERS,
  HYMN_SHEET_NUMBERS,
  hymnAudioPath,
  hymnSheetPageCount,
  hymnSheetPath,
  REMOTE_BIBLES,
  remoteAssetFallbackUrl,
  remoteAssetUrl,
} from '@/constants/remoteAssets';
import { EGW_BOOK_LIST, insertEgwBook, type EgwBook } from '@/database/egwBooks';
import { insertTranslationVerses } from '@/database/loadFullBible';
import { parseRemoteBible, type VerseTuple } from '@/database/parseRemoteBible';
import { appendEgwBookToSearchIndex } from '@/database/searchIndex';
import { BUNDLED_TRANSLATION_CODES } from '@/database/translations';

export type AssetKind = 'egw' | 'bible' | 'hymn-audio' | 'hymn-sheet';

export type AssetJob = {
  id: string;
  kind: AssetKind;
  key: string;
  label: string;
  priority: number;
  background?: boolean;
};

export type AssetDownloadProgress = { bytesWritten: number; totalBytes: number };

const FOREGROUND_PRIORITY = 0;
const BACKGROUND_PRIORITY = 100;

// Two transfers at a time keeps each stream moving on a slow mobile connection without
// splitting bandwidth across too many sockets. The one-time first-launch EGW library
// download is background priority and takes at most one slot, so anything the user taps
// jumps straight to the front.
const DOWNLOAD_CONCURRENCY = 2;
const MAX_BACKGROUND_DOWNLOADS = 1;
// Total attempts across the CDN and GitHub raw mirrors. Mirrors are alternated on each
// attempt so one unreachable or stalled host never holds an asset for long.
const DOWNLOAD_ATTEMPTS = 6;
const DOWNLOAD_RETRY_DELAY_MS = 800;
const DOWNLOAD_MAX_DELAY_MS = 5000;
const DOWNLOAD_PROGRESS_THROTTLE_MS = 250;
// Transient failures (offline, timeout, server hiccup) are retried indefinitely in the
// background instead of dropping the asset after one failed pass. The backoff caps so a
// connection that comes back is picked up promptly.
const JOB_RETRY_BASE_DELAY_MS = 5_000;
const JOB_RETRY_MAX_DELAY_MS = 2 * 60 * 1000;
// Native Android downloads use a 60s read timeout, which is far too long to wait on a
// stalled host. Abort an attempt that receives no bytes for this long and fail over.
const STALL_TIMEOUT_MS = 20_000;

class PermanentDownloadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PermanentDownloadError';
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Fails the current attempt if progress stops entirely; any incoming bytes push the
// deadline back, so genuinely slow-but-moving downloads are never cut off.
function createStallGuard() {
  const controller = new AbortController();
  let timer = setTimeout(() => controller.abort(), STALL_TIMEOUT_MS);
  let lastReset = Date.now();
  return {
    signal: controller.signal,
    onProgress: () => {
      const now = Date.now();
      if (now - lastReset < 1000) return;
      lastReset = now;
      clearTimeout(timer);
      timer = setTimeout(() => controller.abort(), STALL_TIMEOUT_MS);
    },
    clear: () => clearTimeout(timer),
  };
}

let dbRef: SQLiteDatabase | null = null;
const queue: AssetJob[] = [];
const queuedIds = new Set<string>();
const activeJobs = new Map<string, AssetJob>();
let pumping = false;
let pumpWake: (() => void) | null = null;
const progressByJob = new Map<string, AssetDownloadProgress>();
const retryAtById = new Map<string, number>();
const retryCountById = new Map<string, number>();
const permanentFailures = new Set<string>();
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let installedRevision = 0;
let lastNotifyAt = 0;
const listeners = new Set<() => void>();
let sqliteTail: Promise<void> = Promise.resolve();
// Foreground-priority work outside this queue (the Sabbath School lesson sync) holds a
// concurrency slot while running so background EGW library jobs only use the remaining
// slot — they still run concurrently, but never crowd it out.
let priorityDownloaders = 0;

export function beginPriorityDownload(): void {
  priorityDownloaders++;
  notify();
}

export function endPriorityDownload(): void {
  priorityDownloaders = Math.max(0, priorityDownloaders - 1);
  notify();
  requestPump();
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

function notifyThrottled(): void {
  const now = Date.now();
  if (now - lastNotifyAt > DOWNLOAD_PROGRESS_THROTTLE_MS) {
    lastNotifyAt = now;
    notify();
  }
}

export function subscribeAssetDownloads(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAssetQueueSnapshot(): {
  current: AssetJob | null;
  queuedIds: Set<string>;
  progress: AssetDownloadProgress | null;
  queuedCount: number;
  revision: number;
} {
  const active = Array.from(activeJobs.values());
  const current = active.find((job) => !job.background) ?? active[0] ?? null;
  return {
    current,
    queuedIds: new Set(queuedIds),
    progress: current ? progressByJob.get(current.id) ?? null : null,
    queuedCount: queue.length + active.length,
    revision: installedRevision,
  };
}

export function getAssetProgress(id: string): AssetDownloadProgress | null {
  return progressByJob.get(id) ?? null;
}

export function isAssetQueuedOrActive(id: string): boolean {
  return queuedIds.has(id) || activeJobs.has(id);
}

function ensureDir(...parts: string[]): Directory {
  const root = new Directory(Paths.document, 'remote-assets');
  if (!root.exists) root.create({ intermediates: true, idempotent: true });
  if (parts.length === 0) return root;
  const dir = new Directory(Paths.document, 'remote-assets', ...parts);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export function hymnAudioFile(number: number): File {
  ensureDir('audios');
  return new File(Paths.document, 'remote-assets', 'audios', `${number}.m4a`);
}

export function hymnSheetFile(number: number, page: number): File {
  ensureDir('hymn-notes');
  return new File(Paths.document, 'remote-assets', 'hymn-notes', `${number}_p${page}.png`);
}

export function isHymnAudioDownloaded(number: number): boolean {
  return hymnAudioFile(number).exists;
}

export function isHymnSheetDownloaded(number: number): boolean {
  const pages = hymnSheetPageCount(number);
  for (let page = 1; page <= pages; page++) {
    if (!hymnSheetFile(number, page).exists) return false;
  }
  return true;
}

export async function getInstalledTranslations(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ translation: string }>(
    'SELECT DISTINCT translation FROM bible'
  );
  return new Set([...BUNDLED_TRANSLATION_CODES, ...rows.map((r) => r.translation)]);
}

export async function getInstalledEgwCodes(db: SQLiteDatabase): Promise<Set<string>> {
  const rows = await db.getAllAsync<{ book_code: string }>(
    'SELECT DISTINCT book_code FROM egw_chapters'
  );
  return new Set(rows.map((r) => r.book_code));
}

function jobId(kind: AssetKind, key: string): string {
  return `${kind}:${key}`;
}

function insertQueue(job: AssetJob): void {
  const index = queue.findIndex((item) => item.priority > job.priority);
  if (index === -1) queue.push(job);
  else queue.splice(index, 0, job);
}

function enqueueJob(job: AssetJob): void {
  if (job.background && permanentFailures.has(job.id)) return;
  if (!job.background) {
    // A deliberate tap always tries immediately, even after a background pass gave up
    // on a mirror or is currently waiting out a retry backoff.
    permanentFailures.delete(job.id);
    retryAtById.delete(job.id);
    retryCountById.delete(job.id);
  }

  const queuedIndex = queue.findIndex((item) => item.id === job.id);
  if (queuedIndex !== -1) {
    const existing = queue[queuedIndex];
    if (!job.background && existing.background) {
      queue.splice(queuedIndex, 1);
      existing.background = false;
      existing.priority = job.priority;
      insertQueue(existing);
      notify();
      requestPump();
    } else if (!job.background) {
      requestPump();
    }
    return;
  }

  const active = activeJobs.get(job.id);
  if (active) {
    if (!job.background && active.background) {
      active.background = false;
      active.priority = job.priority;
      notify();
      requestPump();
    }
    return;
  }

  queuedIds.add(job.id);
  insertQueue(job);
  notify();
  requestPump();
}

export function enqueueEgwBook(code: string, options?: { background?: boolean }): void {
  const meta = EGW_BOOK_LIST.find((b) => b.code === code);
  if (!meta || !EGW_REMOTE_FILES[code]) return;
  const background = options?.background === true;
  enqueueJob({
    id: jobId('egw', code),
    kind: 'egw',
    key: code,
    label: meta.title,
    priority: background ? BACKGROUND_PRIORITY : FOREGROUND_PRIORITY,
    background,
  });
}

export function enqueueBible(code: string): void {
  const meta = REMOTE_BIBLES.find((b) => b.code === code);
  if (!meta) return;
  enqueueJob({
    id: jobId('bible', code),
    kind: 'bible',
    key: code,
    label: meta.name,
    priority: FOREGROUND_PRIORITY,
  });
}

export function enqueueHymnAudio(number: number): void {
  enqueueJob({
    id: jobId('hymn-audio', String(number)),
    kind: 'hymn-audio',
    key: String(number),
    label: `Hymn ${number} audio`,
    priority: FOREGROUND_PRIORITY,
  });
}

export function enqueueHymnSheet(number: number): void {
  enqueueJob({
    id: jobId('hymn-sheet', String(number)),
    kind: 'hymn-sheet',
    key: String(number),
    label: `Hymn ${number} sheet music`,
    priority: FOREGROUND_PRIORITY,
  });
}

function enqueueRemoteJob(
  kind: AssetKind,
  key: string,
  label: string,
  options?: { background?: boolean }
): void {
  const background = options?.background === true;
  enqueueJob({
    id: jobId(kind, key),
    kind,
    key,
    label,
    priority: background ? BACKGROUND_PRIORITY : FOREGROUND_PRIORITY,
    background,
  });
}

// Queue every remote resource that is not on the device yet. Runs automatically on app
// start and from the background worker each pass, so nothing waits for the user to open a
// particular page. Already-installed items are skipped, which also makes this safe to call
// repeatedly after partial/failed passes.
export async function enqueueAllMissingAssets(
  db: SQLiteDatabase,
  options?: { background?: boolean }
): Promise<void> {
  const background = options?.background === true;
  const installedBibles = await getInstalledTranslations(db);
  for (const meta of REMOTE_BIBLES) {
    if (!installedBibles.has(meta.code)) {
      enqueueRemoteJob('bible', meta.code, meta.name, { background });
    }
  }

  const installedEgw = await getInstalledEgwCodes(db);
  for (const book of EGW_BOOK_LIST) {
    if (EGW_REMOTE_FILES[book.code] && !installedEgw.has(book.code)) {
      enqueueRemoteJob('egw', book.code, book.title, { background });
    }
  }

  for (const number of HYMN_AUDIO_NUMBERS) {
    if (!isHymnAudioDownloaded(number)) {
      enqueueRemoteJob('hymn-audio', String(number), `Hymn ${number} audio`, { background });
    }
  }
  for (const number of HYMN_SHEET_NUMBERS) {
    if (!isHymnSheetDownloaded(number)) {
      enqueueRemoteJob('hymn-sheet', String(number), `Hymn ${number} sheet music`, { background });
    }
  }
}

export async function hasMissingRemoteAssets(db: SQLiteDatabase): Promise<boolean> {
  const installedBibles = await getInstalledTranslations(db);
  if (REMOTE_BIBLES.some((meta) => !installedBibles.has(meta.code))) return true;
  const installedEgw = await getInstalledEgwCodes(db);
  if (EGW_BOOK_LIST.some((book) => EGW_REMOTE_FILES[book.code] && !installedEgw.has(book.code))) {
    return true;
  }
  if (HYMN_AUDIO_NUMBERS.some((number) => !isHymnAudioDownloaded(number))) return true;
  if (HYMN_SHEET_NUMBERS.some((number) => !isHymnSheetDownloaded(number))) return true;
  return false;
}

export function hasActiveAssetDownloads(): boolean {
  return queue.length > 0 || activeJobs.size > 0;
}

// Resolves once the queue has no queued or active jobs left (including jobs waiting out a
// retry backoff). Callers running under a time budget race this against their own timer.
export function waitForAssetQueueIdle(): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const check = () => {
      if (settled) return;
      if (queue.length === 0 && activeJobs.size === 0 && !pumping) {
        settled = true;
        unsubscribe();
        resolve();
      }
    };
    const unsubscribe = subscribeAssetDownloads(check);
    check();
  });
}

export function startAssetDownloads(db: SQLiteDatabase): void {
  dbRef = db;
  enqueueAllMissingAssets(db, { background: true }).catch((error) => {
    console.warn('Could not queue missing remote resources', error);
  });
}

function withSqlite<T>(work: () => Promise<T>): Promise<T> {
  const next = sqliteTail.then(work, work);
  sqliteTail = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

function assetUrls(path: string): string[] {
  return [remoteAssetUrl(path), remoteAssetFallbackUrl(path)];
}

function partFileFor(destination: File): File {
  return new File(`${destination.uri}.part`);
}

function progressHandler(jobId: string, onActivity: () => void) {
  return (progress: { bytesWritten: number; totalBytes: number }) => {
    progressByJob.set(jobId, {
      bytesWritten: progress.bytesWritten,
      totalBytes: progress.totalBytes,
    });
    onActivity();
    notifyThrottled();
  };
}

// Downloads into `destination` (a .part file), resuming any already-written bytes via an
// HTTP Range request on Android instead of throwing away a partial transfer. On iOS the
// native task writes to its own temp file and only moves it on success, so a fresh task
// already preserves that behavior. Mirrors are alternated after each failure so an
// unreachable CDN fails over to GitHub raw almost immediately.
async function downloadToPart(jobId: string, path: string, destination: File): Promise<void> {
  const urls = assetUrls(path);
  const deadMirrors = new Set<number>();
  let cursor = 0;
  let attempts = 0;
  let lastError: unknown = null;

  while (attempts < DOWNLOAD_ATTEMPTS && deadMirrors.size < urls.length) {
    while (deadMirrors.has(cursor % urls.length)) cursor++;
    const mirrorIndex = cursor % urls.length;
    cursor++;
    attempts++;
    const url = urls[mirrorIndex];
    const offsetBefore = Platform.OS === 'android' && destination.exists ? destination.size : 0;
    const guard = createStallGuard();

    try {
      const options: DownloadTaskOptions = {
        signal: guard.signal,
        onProgress: progressHandler(jobId, guard.onProgress),
      };
      if (Platform.OS === 'android' && offsetBefore > 0) {
        const task = DownloadTask.fromSavable(
          {
            url,
            fileUri: destination.uri,
            isDirectory: false,
            resumeData: String(offsetBefore),
          },
          {
            ...options,
            // The .part file holds decompressed body bytes; ask for an identity-encoded
            // Range response so the server's byte offset matches our file size instead of
            // ranging into the middle of a gzip stream.
            headers: { 'Accept-Encoding': 'identity' },
          }
        );
        const file = await task.resumeAsync();
        if (!file) throw new Error('Download did not complete');
      } else {
        if (Platform.OS !== 'android' && destination.exists) destination.delete();
        const task = File.createDownloadTask(url, destination, options);
        const file = await task.downloadAsync();
        if (!file) throw new Error('Download did not complete');
      }
      return;
    } catch (error) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const statusMatch = message.match(/HTTP (\d{3})/);
      const status = statusMatch ? Number(statusMatch[1]) : 0;
      const otherMirrorAlive = urls.some((_, i) => i !== mirrorIndex && !deadMirrors.has(i));

      if (status === 416) {
        // The partial file no longer matches what the server can resume from.
        if (destination.exists) destination.delete();
      } else if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
        // Permanent error for this mirror (e.g. missing file); don't retry it.
        deadMirrors.add(mirrorIndex);
      }

      const offsetAfter = Platform.OS === 'android' && destination.exists ? destination.size : 0;
      const madeProgress = offsetAfter > offsetBefore;
      if (attempts < DOWNLOAD_ATTEMPTS && deadMirrors.size < urls.length) {
        let wait = 0;
        if (status !== 416) {
          if (madeProgress) wait = 300;
          else if (otherMirrorAlive) wait = 150;
          else wait = Math.min(DOWNLOAD_RETRY_DELAY_MS * 2 ** (attempts - 1), DOWNLOAD_MAX_DELAY_MS);
        }
        if (wait > 0) await delay(wait);
      }
    } finally {
      guard.clear();
    }
  }

  if (deadMirrors.size >= urls.length) {
    const reason = lastError instanceof Error ? lastError.message : 'Asset not found';
    throw new PermanentDownloadError(reason);
  }
  throw lastError instanceof Error ? lastError : new Error('Download failed');
}

async function downloadFinal(jobId: string, path: string, destination: File): Promise<void> {
  const part = partFileFor(destination);
  await downloadToPart(jobId, path, part);
  if (destination.exists) destination.delete();
  await part.move(destination, { overwrite: true });
}

async function runJob(job: AssetJob): Promise<void> {
  const db = dbRef;
  if (!db) throw new Error('Database not ready');

  if (job.kind === 'bible') {
    const meta = REMOTE_BIBLES.find((b) => b.code === job.key);
    if (!meta) return;
    ensureDir('bible');
    const part = new File(Paths.document, 'remote-assets', 'bible', `${meta.code}.json.part`);
    let verses: VerseTuple[];
    try {
      await downloadToPart(job.id, meta.path, part);
      verses = parseRemoteBible(JSON.parse(await part.text()));
      if (verses.length < 1000) {
        throw new Error(`Bible file for ${meta.code} parsed too few verses (${verses.length})`);
      }
    } catch (error) {
      // Never keep a corrupt/incomplete JSON part: resuming it would fail forever.
      if (part.exists) part.delete();
      throw error;
    }
    try {
      await withSqlite(() => insertTranslationVerses(db, meta.code, verses));
      installedRevision++;
    } finally {
      if (part.exists) part.delete();
    }
    return;
  }

  if (job.kind === 'egw') {
    const path = EGW_REMOTE_FILES[job.key];
    if (!path) return;
    ensureDir('egw');
    const part = new File(Paths.document, 'remote-assets', 'egw', `${job.key}.datjson.part`);
    let book: EgwBook;
    try {
      await downloadToPart(job.id, path, part);
      book = JSON.parse(await part.text()) as EgwBook;
      if (!Array.isArray(book.chapters) || book.chapters.length === 0) {
        throw new Error(`Empty EGW file for ${job.key}`);
      }
    } catch (error) {
      if (part.exists) part.delete();
      throw error;
    }
    try {
      await withSqlite(async () => {
        await insertEgwBook(db, { ...book, code: job.key });
        try {
          await appendEgwBookToSearchIndex(db, job.key);
        } catch (error) {
          console.warn(`Search index update failed for EGW ${job.key}`, error);
        }
      });
      installedRevision++;
    } finally {
      if (part.exists) part.delete();
    }
    return;
  }

  if (job.kind === 'hymn-audio') {
    const number = Number(job.key);
    await downloadFinal(job.id, hymnAudioPath(number), hymnAudioFile(number));
    return;
  }

  const number = Number(job.key);
  const pages = hymnSheetPageCount(number);
  for (let page = 1; page <= pages; page++) {
    const destination = hymnSheetFile(number, page);
    // A retry after page 1 succeeded and page 2 failed should only fetch page 2.
    if (destination.exists) continue;
    await downloadFinal(job.id, hymnSheetPath(number, page), destination);
  }
}

function requestPump(): void {
  if (!pumping) {
    void pump();
    return;
  }
  // A job can be added while pump() is waiting on an existing transfer and a
  // concurrency slot is still free — wake the loop so it starts immediately.
  const wake = pumpWake;
  pumpWake = null;
  wake?.();
}

function nextQueueIndex(): number {
  const now = Date.now();
  const backgroundActive = Array.from(activeJobs.values()).filter((job) => job.background).length;
  const activeTotal = activeJobs.size + priorityDownloaders;
  for (let i = 0; i < queue.length; i++) {
    const job = queue[i];
    const readyAt = retryAtById.get(job.id);
    if (readyAt !== undefined && readyAt > now) continue;
    if (job.background) {
      if (backgroundActive >= MAX_BACKGROUND_DOWNLOADS) continue;
      // Leave the slot held by any priority/foreground work free.
      if (activeTotal >= DOWNLOAD_CONCURRENCY) continue;
    }
    return i;
  }
  return -1;
}

function scheduleRetryWake(): void {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  let earliest = Infinity;
  for (const job of queue) {
    const readyAt = retryAtById.get(job.id);
    if (readyAt !== undefined && readyAt < earliest) earliest = readyAt;
  }
  if (!Number.isFinite(earliest)) return;
  const waitMs = Math.max(0, earliest - Date.now());
  retryTimer = setTimeout(() => {
    retryTimer = null;
    requestPump();
  }, waitMs);
}

function scheduleJobRetry(job: AssetJob, error: unknown): void {
  if (error instanceof PermanentDownloadError) {
    permanentFailures.add(job.id);
    retryAtById.delete(job.id);
    retryCountById.delete(job.id);
    console.warn(`Asset unavailable on all mirrors (${job.id})`, error.message);
    return;
  }
  const attempts = (retryCountById.get(job.id) ?? 0) + 1;
  retryCountById.set(job.id, attempts);
  const waitMs = Math.min(
    JOB_RETRY_BASE_DELAY_MS * 2 ** Math.min(attempts - 1, 6),
    JOB_RETRY_MAX_DELAY_MS
  );
  retryAtById.set(job.id, Date.now() + waitMs);
  if (!queue.some((item) => item.id === job.id)) {
    queuedIds.add(job.id);
    insertQueue(job);
  }
  scheduleRetryWake();
}

async function pump(): Promise<void> {
  if (pumping) return;
  pumping = true;
  const running = new Map<string, Promise<void>>();
  try {
    const startNext = () => {
      while (running.size < DOWNLOAD_CONCURRENCY) {
        const index = nextQueueIndex();
        if (index === -1) break;
        const [job] = queue.splice(index, 1);
        if (!job) break;
        queuedIds.delete(job.id);
        retryAtById.delete(job.id);
        activeJobs.set(job.id, job);
        progressByJob.delete(job.id);
        notify();
        const task = runJob(job)
          .then(() => {
            retryCountById.delete(job.id);
          })
          .catch((error) => {
            console.warn(`Asset download failed (${job.id}), will retry`, error);
            scheduleJobRetry(job, error);
          })
          .finally(() => {
            activeJobs.delete(job.id);
            progressByJob.delete(job.id);
            running.delete(job.id);
            notify();
          });
        running.set(job.id, task);
      }
    };

    startNext();
    while (running.size > 0) {
      await Promise.race([
        ...running.values(),
        new Promise<void>((resolve) => {
          pumpWake = resolve;
        }),
      ]);
      pumpWake = null;
      startNext();
    }
  } finally {
    pumping = false;
    pumpWake = null;
    notify();
    if (nextQueueIndex() !== -1) requestPump();
    else scheduleRetryWake();
  }
}
