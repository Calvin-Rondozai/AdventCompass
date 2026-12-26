import { HYMN_AUDIO_SET } from '@/constants/remoteAssets';
import { hymnAudioFile, isHymnAudioDownloaded } from '@/services/assetDownloads';

export function isHymnAudioOffered(number: number): boolean {
  return HYMN_AUDIO_SET.has(number);
}

export function hasHymnAudio(number: number): boolean {
  return isHymnAudioDownloaded(number);
}

export function getHymnAudioUri(number: number): string | undefined {
  const file = hymnAudioFile(number);
  return file.exists ? file.uri : undefined;
}
