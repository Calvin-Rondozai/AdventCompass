import { useEffect, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';

import { DEFAULT_TRANSLATION } from '@/database/translations';
import {
  enqueueBible,
  enqueueEgwBook,
  enqueueHymnAudio,
  enqueueHymnSheet,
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
  const [tick, setTick] = useState(0);
  const [installedBibles, setInstalledBibles] = useState<Set<string>>(
    () => new Set([DEFAULT_TRANSLATION])
  );
  const [installedEgw, setInstalledEgw] = useState<Set<string>>(() => new Set());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => subscribeAssetDownloads(() => setTick((n) => n + 1)), []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getInstalledTranslations(db), getInstalledEgwCodes(db)]).then(
      ([bibles, egw]) => {
        if (cancelled) return;
        setInstalledBibles(bibles);
        setInstalledEgw(egw);
        setHydrated(true);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [db, tick]);

  const snap = getAssetQueueSnapshot();
  return {
    current: snap.current as AssetJob | null,
    progress: snap.progress as AssetDownloadProgress | null,
    hydrated,
    installedBibles,
    installedEgw,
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
