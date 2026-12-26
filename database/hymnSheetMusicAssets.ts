import { HYMN_SHEET_SET, hymnSheetPageCount } from '@/constants/remoteAssets';
import { hymnSheetFile, isHymnSheetDownloaded } from '@/services/assetDownloads';

export function isHymnSheetOffered(number: number): boolean {
  return HYMN_SHEET_SET.has(number);
}

export function hasHymnSheetMusic(number: number): boolean {
  return isHymnSheetDownloaded(number);
}

export function getHymnSheetMusicUris(number: number): string[] | undefined {
  if (!isHymnSheetDownloaded(number)) return undefined;
  const pages = hymnSheetPageCount(number);
  return Array.from({ length: pages }, (_, i) => hymnSheetFile(number, i + 1).uri);
}
