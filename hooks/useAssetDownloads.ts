import { useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';

import { BUNDLED_TRANSLATION_CODES } from '@/database/translations';
import {
  enqueueBible,
  enqueueEgwBook,
  enqueueHymnAudio,
  enqueueHymnSheet,
  getAssetProgress,
  getAssetQueueSnapshot,
  getInstalledEgwCodes,
  getInstalledTranslations,
  isAssetQueuedOrActive,
  isHymnAudioDownloaded,
  isHymnSheetDownloaded,
  subscribeAssetDownloads,
  type AssetDownloadProgress,
  type AssetJob,
} from '@/services/assetDownloads';

export function useAssetDownloads() {
  const db = useSQLiteContext();
  const [, setTick] = useState(0);
  const [installedBibles, setInstalledBibles] = useState<Set<string>>(
    () => new Set(BUNDLED_TRANSLATION_CODES)
  );
  const [installedEgw, setInstalledEgw] = useState<Set<string>>(() => new Set());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => subscribeAssetDownloads(() => setTick((n) => n + 1)), []);

  const snap = getAssetQueueSnapshot();

  // Refetch installed rows only when a job actually completes (revision changes), not
  // on every download-progress notification — otherwise these full-table DISTINCT
  // queries ran several times a second throughout a large Bible/EGW download.
  useEffect(() => {
    let cancelled = false;
    Promise.all([getInstalledTranslations(db), getInstalledEgwCodes(db)]).then(
      ([bibles, egw]) => {
        if (cancelled) return;
        setInstalledBibles(bibles);
        setInstalledEgw(egw);
        setHydrated(true);
      }
    ).catch(() => {
      // A DB failure shouldn't leave the hook permanently unhydrated.
      if (!cancelled) setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [db, snap.revision]);

  const progressFor = (id: string): number | null => {
    const progress = getAssetProgress(id);
    if (!progress || progress.totalBytes <= 0) return null;
    return Math.min(100, Math.max(0, Math.round((progress.bytesWritten / progress.totalBytes) * 100)));
  };

  return {
    current: snap.current as AssetJob | null,
    progress: snap.progress as AssetDownloadProgress | null,
    queuedCount: snap.queuedCount,
    hydrated,
    installedBibles,
    installedEgw,
    progressFor,
    isQueued: isAssetQueuedOrActive,
    isBibleReady: (code: string) => installedBibles.has(code),
    isEgwReady: (code: string) => installedEgw.has(code),
    isHymnAudioReady: isHymnAudioDownloaded,
    isHymnSheetReady: isHymnSheetDownloaded,
    enqueueBible,
    enqueueEgwBook,
    enqueueHymnAudio,
    enqueueHymnSheet,
  };
}
