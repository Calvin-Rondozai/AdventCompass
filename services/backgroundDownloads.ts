import { AppRegistry } from 'react-native';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Directory, File, Paths } from 'expo-file-system';

import { migrateDbIfNeeded } from '@/database/migrate';
import { getHeadlessDb } from '@/database/headlessDb';
import {
  enqueueAllMissingAssets,
  hasActiveAssetDownloads,
  waitForAssetQueueIdle,
} from '@/services/assetDownloads';
import { syncSabbathSchool, syncSpecificQuarter } from '@/services/sabbathSchoolSync';
import { syncPdfDivision } from '@/services/sabbathPdfSync';

export const BACKGROUND_DOWNLOAD_TASK = 'AdventAssetDownloadTask';

// Keep one pass comfortably under WorkManager's ~10 minute worker limit so the pass can
// save its state and let the next chained worker pick up where it stopped.
const PASS_BUDGET_MS = 8 * 60 * 1000;
const STATE_DIR = 'remote-assets';
const STATE_FILE = 'background-download-state.json';

function stateFile(): File {
  const dir = new Directory(Paths.document, STATE_DIR);
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return new File(Paths.document, STATE_DIR, STATE_FILE);
}

// Native AssetDownloadWorker reads this JSON after the headless task finishes to decide
// whether another WorkManager pass should be queued immediately.
function writeBackgroundState(pending: boolean): void {
  try {
    stateFile().write(JSON.stringify({ pending, updatedAt: new Date().toISOString() }));
  } catch (error) {
    console.warn('Could not write background download state', error);
  }
}

// Downloads every regular Sabbath School division that isn't on the device yet (current
// standard quarter in English and chiShona, Easy Reading, InVerse, and the two PDF
// divisions). Shared by the foreground launch hook and the background worker. Returns
// whether a transient failure means another pass should retry it.
export async function syncAutoSabbathSchool(db: SQLiteDatabase): Promise<boolean> {
  // These share module-level singleton tasks, so run them one after another rather than
  // having a second call just attach to the first one's in-flight promise.
  const steps: (() => Promise<{ retry?: boolean }>)[] = [
    () => syncSabbathSchool(db),
    () => syncSpecificQuarter(db, 'en', '-er'),
    () => syncSpecificQuarter(db, 'en', '-cq'),
    () => syncPdfDivision(db, '-cc'),
    () => syncPdfDivision(db, '-pp'),
  ];
  let needsRetry = false;
  for (const step of steps) {
    try {
      const result = await step();
      if (result.retry) needsRetry = true;
    } catch {
      needsRetry = true;
    }
  }
  return needsRetry;
}

let inFlightTask: Promise<void> | null = null;

async function executeBackgroundDownloadPass(): Promise<void> {
  let pending = true;
  // Mark pending before starting so a killed process or native timeout chains another pass.
  writeBackgroundState(true);
  try {
    const db = getHeadlessDb();
    await migrateDbIfNeeded(db);
    await enqueueAllMissingAssets(db, { background: true });

    let schoolRetry = false;
    const schoolTask = syncAutoSabbathSchool(db)
      .then((retry) => {
        schoolRetry = retry;
      })
      .catch(() => {
        schoolRetry = true;
      });
    const queueTask = waitForAssetQueueIdle();

    let timer: ReturnType<typeof setTimeout> | null = null;
    const timedOut = await Promise.race([
      Promise.allSettled([queueTask, schoolTask]).then(() => false),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(true), PASS_BUDGET_MS);
      }),
    ]);
    if (timer) clearTimeout(timer);

    pending = timedOut || hasActiveAssetDownloads() || schoolRetry;
  } catch (error) {
    console.warn('Background download pass failed', error);
    pending = true;
  } finally {
    writeBackgroundState(pending);
  }
}

// Registers the headless entry point invoked by the native Android worker. Runs outside
// the React tree (same pattern as the home-screen widget task handler), so it uses the
// shared headless database connection (see database/headlessDb.ts).
export function runBackgroundDownloadTask(): Promise<void> {
  if (!inFlightTask) {
    inFlightTask = executeBackgroundDownloadPass().finally(() => {
      inFlightTask = null;
    });
  }
  return inFlightTask;
}

export function registerBackgroundDownloadTask(): void {
  AppRegistry.registerHeadlessTask(BACKGROUND_DOWNLOAD_TASK, () => async () => {
    await runBackgroundDownloadTask();
  });
}
