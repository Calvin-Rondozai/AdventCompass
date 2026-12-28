import { REMOTE_BIBLES } from '@/constants/remoteAssets';

export type TranslationInfo = {
  code: string;
  name: string;
  language: string;
  license: string;
  bundled?: boolean;
};

// Bundled with the app so they work offline from the very first launch.
export const BUNDLED_TRANSLATIONS: TranslationInfo[] = [
  {
    code: 'KJV',
    name: 'King James Version (1769)',
    language: 'English',
    license: 'Public domain',
    bundled: true,
  },
  {
    code: 'SNA',
    name: 'Bhaibheri Dzvene Rakasununguka (Shona Contemporary Bible, 2017)',
    language: 'chiShona',
    license: 'Biblica, Inc., CC BY-SA 4.0',
    bundled: true,
  },
];

export const BUNDLED_TRANSLATION = BUNDLED_TRANSLATIONS[0];

export const BIBLE_TRANSLATIONS: TranslationInfo[] = [
  ...BUNDLED_TRANSLATIONS,
  ...REMOTE_BIBLES.map((b) => ({
    code: b.code,
    name: b.name,
    language: b.language,
    license: b.license,
  })),
];

export const DEFAULT_TRANSLATION = 'KJV';

const ALLOWED_CODES = new Set(BIBLE_TRANSLATIONS.map((t) => t.code));
export const BUNDLED_TRANSLATION_CODES = new Set(BUNDLED_TRANSLATIONS.map((t) => t.code));

export function isSupportedTranslation(code: string | null | undefined): boolean {
  return !!code && ALLOWED_CODES.has(code);
}

export function isBundledTranslation(code: string | null | undefined): boolean {
  return !!code && BUNDLED_TRANSLATION_CODES.has(code);
}
