const GLUED_FOLLOWERS = [
  'therefore',
  'because',
  'before',
  'after',
  'which',
  'their',
  'them',
  'they',
  'that',
  'this',
  'shall',
  'unto',
  'upon',
  'into',
  'from',
  'with',
  'and',
  'the',
  'for',
  'not',
  'but',
  'are',
  'was',
  'his',
  'her',
  'him',
  'you',
  'our',
  'all',
  'who',
];

function decodeEntities(text: string): string {
  return text
    .replace(/&nbsp;|&#160;|&thinsp;|&ensp;|&emsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return code > 0 ? String.fromCharCode(code) : ' ';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => {
      const code = parseInt(n, 16);
      return code > 0 ? String.fromCharCode(code) : ' ';
    })
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function splitGluedWords(text: string): string {
  let out = text;
  for (const word of GLUED_FOLLOWERS) {
    out = out.replace(new RegExp(`([a-z]{2,})(${word})([^a-z]|$)`, 'gi'), '$1 $2$3');
  }
  return out.replace(/([a-z]{4,})(is|of|to|in|be)(\s)/gi, '$1 $2$3');
}

/** Repair missing spaces so each word stands alone across every translation. */
export function normalizeVerseText(text: string): string {
  if (!text) return '';
  try {
    return splitGluedWords(
      decodeEntities(text)
        .replace(/<[^>]+>/g, ' ')
        .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
        .replace(/[\x01-\x08\x0B\x0C\x0E-\x1F]/g, '')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/([.,;:!?])([A-Za-z])/g, '$1 $2')
        .replace(/([A-Za-z])(\d)/g, '$1 $2')
        .replace(/(\d)([A-Za-z])/g, '$1 $2')
    )
      .replace(/\s+/g, ' ')
      .trim();
  } catch {
    return text.trim();
  }
}

export function normalizeVerse<T extends { text: string }>(verse: T): T {
  return { ...verse, text: normalizeVerseText(verse.text) };
}

export function normalizeVerses<T extends { text: string }>(verses: T[]): T[] {
  return verses.map(normalizeVerse);
}
