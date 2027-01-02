export const CONTACT_EMAIL = 'rondozaicalvin@gmail.com';
export const LEGAL_LAST_UPDATED = 'December 28, 2026';
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.rondozaicalvin.adventcompass&hl=en';

export function withPlayStoreLink(text: string): string {
  const trimmed = text.trimEnd();
  if (trimmed.includes('play.google.com/store/apps/details?id=com.rondozaicalvin.adventcompass')) {
    return trimmed;
  }
  return `${trimmed}\n\nGet AdventCompass: ${PLAY_STORE_URL}`;
}

/** Public GitHub Pages URLs for Play Console (App content / Store listing). */
export const TERMS_URL = 'https://calvin-rondozai.github.io/AdventCompass/terms.html';
export const PRIVACY_URL = 'https://calvin-rondozai.github.io/AdventCompass/privacy.html';
