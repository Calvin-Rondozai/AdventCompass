import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';

import {
  EGW_REMOTE_FILES,
  hymnAudioPath,
  hymnSheetPageCount,
  hymnSheetPath,
  REMOTE_BIBLES,
  remoteAssetFallbackUrl,
  remoteAssetUrl,
} from '@/constants/remoteAssets';
import { EGW_BOOK_LIST, insertEgwBook, type EgwBook } from '@/database/egwBooks';
import { insertTranslationVerses } from '@/database/loadFullBible';
import { parseRemoteBible } from '@/database/parseRemoteBible';
import { appendEgwBookToSearchIndex } from '@/database/searchIndex';

export type AssetKind = 'egw' | 'bible' | 'hymn-audio' | 'hymn-sheet';

export type AssetJob = {
  id: string;
  kind: AssetKind;
  key: string;
  label: string;
  priority: number;
};

export type AssetDownloadProgress = { bytesWritten: number; totalBytes: number };

const PRIORITY: Record<AssetKind, number> = {
  egw: 0,
  bible: 1,
  'hymn-audio': 2,
  'hymn-sheet': 2,
};

// Slow mobile connections split bandwidth across parallel transfers and are more likely
// to hit the native downloader's idle read timeout — two at a time keeps each stream
// moving without starving the others.
const DOWNLOAD_CONCURRENCY = 2;
// The native download task gives up when the connection stalls for too long. Retry
// transient failures with backoff instead of dropping the asset until the next launch.
const DOWNLOAD_ATTEMPTS = 3;
const DOWNLOAD_RETRY_DELAY_MS = 1200;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

let dbRef: SQLiteDatabase | null = null;
const queue: AssetJob[] = [];
const queuedIds = new Set<string>();
const activeJobs = new Map<string, AssetJob>();
let pumping = false;
let lastProgress: AssetDownloadProgress | null = null;
let lastNotifyAt = 0;
const listeners = new Set<() => void>();
let sqliteTail: Promise<void> = Promise.resolve();

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function subscribeAssetDownloads(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getAssetQueueSnapshot(): {
  current: AssetJob | null;
  queuedIds: Set<string>;
  progress: AssetDownloadProgress | null;
} {
  const current = activeJobs.values().next().value ?? null;
  return { current, queuedIds: new Set(queuedIds), progress: lastProgress };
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
  return new Set(rows.map((r) => r.translation));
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

function enqueueJob(job: AssetJob): void {
  if (activeJobs.has(job.id) || queuedIds.has(job.id)) return;
  queuedIds.add(job.id);
  const index = queue.findIndex((item) => item.priority > job.priority);
  if (index === -1) queue.push(job);
  else queue.splice(index, 0, job);
  notify();
  void pump();
}

export function enqueueEgwBook(code: string): void {
  const meta = EGW_BOOK_LIST.find((b) => b.code === code);
  if (!meta || !EGW_REMOTE_FILES[code]) return;
  enqueueJob({
    id: jobId('egw', code),
    kind: 'egw',
    key: code,
    label: meta.title,
    priority: PRIORITY.egw,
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
    priority: PRIORITY.bible,
  });
}

export function enqueueHymnAudio(number: number): void {
  enqueueJob({
    id: jobId('hymn-audio', String(number)),
    kind: 'hymn-audio',
    key: String(number),
    label: `Hymn ${number} audio`,
    priority: PRIORITY['hymn-audio'],
  });
}

export function enqueueHymnSheet(number: number): void {
  enqueueJob({
    id: jobId('hymn-sheet', String(number)),
    kind: 'hymn-sheet',
    key: String(number),
    label: `Hymn ${number} sheet music`,
    priority: PRIORITY['hymn-sheet'],
  });
}

export async function enqueueMissingBibles(db: SQLiteDatabase): Promise<void> {
  const installed = await getInstalledTranslations(db);
  for (const bible of REMOTE_BIBLES) {
    if (!installed.has(bible.code)) enqueueBible(bible.code);
  }
}

export function startAssetDownloads(db: SQLiteDatabase): void {
  dbRef = db;
  enqueueMissingBibles(db).catch(() => {});
}

function withSqlite<T>(work: () => Promise<T>): Promise<T> {
  const next = sqliteTail.then(work, work);
  sqliteTail = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function downloadFrom(url: string, destination: File): Promise<void> {
  let lastError: unknown = null;
  for (let attempt = 1; attempt <= DOWNLOAD_ATTEMPTS; attempt++) {
    if (destination.exists) destination.delete();
    try {
      const task = File.createDownloadTask(url, destination, {
        onProgress: (p) => {
          lastProgress = { bytesWritten: p.bytesWritten, totalBytes: p.totalBytes };
          const now = Date.now();
          if (now - lastNotifyAt > 400) {
            lastNotifyAt = now;
            notify();
          }
        },
      });
      const file = await task.downloadAsync();
      if (!file) throw new Error('Download did not complete');
      return;
    } catch (error) {
      lastError = error;
      // A partial file from a stalled transfer must not look like a completed download
      // (e.g. isHymnAudioDownloaded checks file existence) and would corrupt retries.
      if (destination.exists) {
        try {
          destination.delete();
        } catch {
          // ignore cleanup failure
        }
      }
      if (attempt < DOWNLOAD_ATTEMPTS) await delay(DOWNLOAD_RETRY_DELAY_MS * attempt);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Download failed');
}

async function downloadTo(path: string, destination: File): Promise<void> {
  try {
    await downloadFrom(remoteAssetUrl(path), destination);
  } catch {
    await downloadFrom(remoteAssetFallbackUrl(path), destination);
  }
}

async function runJob(job: AssetJob): Promise<void> {
  const db = dbRef;
  if (!db) throw new Error('Database not ready');

  if (job.kind === 'bible') {
    const meta = REMOTE_BIBLES.find((b) => b.code === job.key);
    if (!meta) return;
    ensureDir('bible');
    const dest = new File(Paths.document, 'remote-assets', 'bible', `${meta.code}.json`);
    await downloadTo(meta.path, dest);
    const verses = parseRemoteBible(JSON.parse(await dest.text()));
    if (verses.length < 1000) {
      if (dest.exists) dest.delete();
      throw new Error(`Bible file for ${meta.code} parsed too few verses (${verses.length})`);
    }
    await withSqlite(() => insertTranslationVerses(db, meta.code, verses));
    if (dest.exists) dest.delete();
    return;
  }

  if (job.kind === 'egw') {
    const path = EGW_REMOTE_FILES[job.key];
    if (!path) return;
    ensureDir('egw');
    const dest = new File(Paths.document, 'remote-assets', 'egw', `${job.key}.datjson`);
    await downloadTo(path, dest);
    const book = JSON.parse(await dest.text()) as EgwBook;
    if (!Array.isArray(book.chapters) || book.chapters.length === 0) {
      if (dest.exists) dest.delete();
      throw new Error(`Empty EGW file for ${job.key}`);
    }
    await withSqlite(async () => {
      await insertEgwBook(db, { ...book, code: job.key });
      try {
        await appendEgwBookToSearchIndex(db, job.key);
      } catch (error) {
        console.warn(`Search index update failed for EGW ${job.key}`, error);
      }
    });
    if (dest.exists) dest.delete();
    return;
  }

  if (job.kind === 'hymn-audio') {
    const number = Number(job.key);
    await downloadTo(hymnAudioPath(number), hymnAudioFile(number));
    return;
  }

  const number = Number(job.key);
  const pages = hymnSheetPageCount(number);
  for (let page = 1; page <= pages; page++) {
    await downloadTo(hymnSheetPath(number, page), hymnSheetFile(number, page));
  }
}

async function pump(): Promise<void> {
  if (pumping) return;
  pumping = true;
  const running = new Map<string, Promise<void>>();
  try {
    const startNext = () => {
      while (running.size < DOWNLOAD_CONCURRENCY && queue.length > 0) {
        const job = queue.shift();
        if (!job) break;
        queuedIds.delete(job.id);
        activeJobs.set(job.id, job);
        lastProgress = null;
        notify();
        const task = runJob(job)
          .catch((error) => {
            console.warn(`Asset download failed (${job.id})`, error);
          })
          .finally(() => {
            activeJobs.delete(job.id);
            running.delete(job.id);
            lastProgress = null;
            notify();
          });
        running.set(job.id, task);
      }
    };

    startNext();
    while (running.size > 0) {
      await Promise.race(running.values());
      startNext();
    }
  } finally {
    pumping = false;
  }
}
