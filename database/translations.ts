export type TranslationInfo = {
  code: string;
  name: string;
  language: string;
  license: string;
};

export const BIBLE_TRANSLATIONS: TranslationInfo[] = [
  { code: 'KJV', name: 'King James Version (1769)', language: 'English', license: 'Public domain' },
  { code: 'ASV', name: 'American Standard Version (1901)', language: 'English', license: 'Public domain' },
  {
    code: 'SNA',
    name: 'Bhaibheri Dzvene Rakasununguka (Shona Contemporary Bible, 2017)',
    language: 'chiShona',
    license: 'Biblica, Inc., CC BY-SA 4.0',
  },
];

export const DEFAULT_TRANSLATION = 'KJV';

const ALLOWED_CODES = new Set(BIBLE_TRANSLATIONS.map((t) => t.code));

export function isSupportedTranslation(code: string | null | undefined): boolean {
  return !!code && ALLOWED_CODES.has(code);
}
