import type * as SpeechModule from 'expo-speech';

// Shared by hooks/useReadAloud.ts and components/reader/VoiceSettingsSheet.tsx so
// both ever touch expo-speech's native module through the same lazy require().
//
// Deferred require(), never a static top-level import: expo-speech should only be
// touched once the user shows real intent to use Read Aloud (opening the read-aloud
// bar or its settings), not on every one of the four reader screens' visits â€” same
// class of fix as services/notifications.ts
// (expo-notifications) already apply to their own native modules.
let Speech: typeof SpeechModule | null = null;
export function getSpeech(): typeof SpeechModule {
  if (!Speech) Speech = require('expo-speech');
  return Speech!;
}
