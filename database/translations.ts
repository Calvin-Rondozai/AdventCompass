import { REMOTE_BIBLES } from '@/constants/remoteAssets';

export type TranslationInfo = {
  code: string;
  name: string;
  language: string;
  license: string;
  bundled?: boolean;
};

export const BUNDLED_TRANSLATION: TranslationInfo = {
  code: 'SNA',
  name: 'Bhaibheri Dzvene Rakasununguka (Shona Contemporary Bible, 2017)',
  language: 'chiShona',
  license: 'Biblica, Inc., CC BY-SA 4.0',
  bundled: true,
};

export const BIBLE_TRANSLATIONS: TranslationInfo[] = [
  BUNDLED_TRANSLATION,
  ...REMOTE_BIBLES.map((b) => ({
    code: b.code,
    name: b.name,
    language: b.language,
    license: b.license,
  })),
];

export const DEFAULT_TRANSLATION = 'SNA';

const ALLOWED_CODES = new Set(BIBLE_TRANSLATIONS.map((t) => t.code));

export function isSupportedTranslation(code: string | null | undefined): boolean {
  return !!code && ALLOWED_CODES.has(code);
}
