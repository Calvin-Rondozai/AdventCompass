export type Hymn = { number: number; title: string; lyrics: string };

export const HYMNALS = [
  { code: 'english', label: 'English', source: 'Christ in Song' },
  { code: 'shona', label: 'chiShona', source: 'Kristu MuNzwiyo' },
  { code: 'ndebele', label: 'isiNdebele', source: 'UKrestu Esihlabelelweni' },
  { code: 'sdah', label: 'SDA Hymnal', source: 'Seventh-day Adventist Hymnal' },
  { code: 'abagusii', label: 'Ekegusii', source: "Ogotera kw'ogotogia Nyasae" },
  { code: 'afrikaans', label: 'Afrikaans', source: 'Advent Lofliedere' },
  { code: 'chichewa', label: 'Chichewa', source: 'Khristu Mu Nyimbo' },
  { code: 'dholuo', label: 'Dholuo', source: 'Wende Nyasaye' },
  { code: 'french', label: 'Français', source: 'Donnez-Lui Gloire' },
  { code: 'gikuyu', label: 'Gĩkũyũ', source: 'Nyimbo cia Agendi' },
  { code: 'icibemba', label: 'Icibemba', source: 'Kristu Mu Nyimbo' },
  { code: 'kinyarwanda', label: 'Ikinyarwanda', source: 'Indirimbo Zo Guhimbaza Imana' },
  { code: 'luganda', label: 'Luganda', source: 'Enyimba Za Kristo' },
  { code: 'portuguese', label: 'Português', source: 'Hinário Adventista do Sétimo Dia' },
  { code: 'russian', label: 'Русский', source: 'Гимн адвентистов седьмого дня' },
  { code: 'sepedi', label: 'Sepedi', source: 'Kreste Ka Kopelo' },
  { code: 'sotho', label: 'Sesotho', source: 'Keresete Pineng' },
  { code: 'spanish', label: 'Español', source: 'Himnario Adventista' },
  { code: 'swahili', label: 'Kiswahili', source: 'Nyimbo Za Kristo' },
  { code: 'silozi', label: 'Silozi', source: 'Kelesite Mwa Lipina' },
  { code: 'tonga', label: 'Tonga', source: 'Kristu Mu Nyimbo' },
  { code: 'tswana', label: 'Setswana', source: 'Keresete Mo Kopelong' },
  { code: 'tumbuka', label: 'Tumbuka', source: 'Nyimbo za Mpingo wa SDA' },
  { code: 'twi', label: 'Twi', source: 'SDA Twi Hymnal' },
  { code: 'venda', label: 'Tshivenda', source: 'Ngosha YaDzingosha' },
  { code: 'xhosa', label: 'isiXhosa', source: 'UKristu Engomeni' },
  { code: 'xitsonga', label: 'Xitsonga', source: 'Risima Ra Vuyimbeleri' },
] as const;

export type HymnalLanguage = (typeof HYMNALS)[number]['code'];
export type HymnalInfo = (typeof HYMNALS)[number];

export function isHymnalLanguage(value: string | null | undefined): value is HymnalLanguage {
  return HYMNALS.some((h) => h.code === value);
}

// Remembers which hymnal language the landing screen (app/(tabs)/hymnal/index.tsx,
// which just redirects to it) should open by default.
export const HYMNAL_LAST_LANGUAGE_KEY = 'hymnal_last_language';

// Each hymnal is loaded lazily on first access (rather than as a top-level import)
// so its JSON isn't parsed and held in memory unless the user actually opens it.
const HYMN_DATA: Partial<Record<HymnalLanguage, Hymn[]>> = {};

function loadHymns(language: HymnalLanguage): Hymn[] {
  if (!HYMN_DATA[language]) {
    // Metro requires string-literal require() paths — it cannot resolve a
    // dynamically-built path, hence the explicit branches instead of a lookup table.
    switch (language) {
      case 'english':
        HYMN_DATA.english = require('./hymnalEnglish.json');
        break;
      case 'shona':
        HYMN_DATA.shona = require('./hymnalShona.json');
        break;
      case 'ndebele':
        HYMN_DATA.ndebele = require('./hymnalNdebele.json');
        break;
      case 'sdah':
        HYMN_DATA.sdah = require('./hymnalSdah.json');
        break;
      case 'abagusii':
        HYMN_DATA.abagusii = require('./hymnalAbagusii.json');
        break;
      case 'afrikaans':
        HYMN_DATA.afrikaans = require('./hymnalAfrikaans.json');
        break;
      case 'chichewa':
        HYMN_DATA.chichewa = require('./hymnalChichewa.json');
        break;
      case 'dholuo':
        HYMN_DATA.dholuo = require('./hymnalDholuo.json');
        break;
      case 'french':
        HYMN_DATA.french = require('./hymnalFrench.json');
        break;
      case 'gikuyu':
        HYMN_DATA.gikuyu = require('./hymnalGikuyu.json');
        break;
      case 'icibemba':
        HYMN_DATA.icibemba = require('./hymnalIcibemba.json');
        break;
      case 'kinyarwanda':
        HYMN_DATA.kinyarwanda = require('./hymnalKinyarwanda.json');
        break;
      case 'luganda':
        HYMN_DATA.luganda = require('./hymnalLuganda.json');
        break;
      case 'portuguese':
        HYMN_DATA.portuguese = require('./hymnalPortuguese.json');
        break;
      case 'russian':
        HYMN_DATA.russian = require('./hymnalRussian.json');
        break;
      case 'sepedi':
        HYMN_DATA.sepedi = require('./hymnalSepedi.json');
        break;
      case 'sotho':
        HYMN_DATA.sotho = require('./hymnalSotho.json');
        break;
      case 'spanish':
        HYMN_DATA.spanish = require('./hymnalSpanish.json');
        break;
      case 'swahili':
        HYMN_DATA.swahili = require('./hymnalSwahili.json');
        break;
      case 'silozi':
        HYMN_DATA.silozi = require('./hymnalSilozi.json');
        break;
      case 'tonga':
        HYMN_DATA.tonga = require('./hymnalTonga.json');
        break;
      case 'tswana':
        HYMN_DATA.tswana = require('./hymnalTswana.json');
        break;
      case 'tumbuka':
        HYMN_DATA.tumbuka = require('./hymnalTumbuka.json');
        break;
      case 'twi':
        HYMN_DATA.twi = require('./hymnalTwi.json');
        break;
      case 'venda':
        HYMN_DATA.venda = require('./hymnalVenda.json');
        break;
      case 'xhosa':
        HYMN_DATA.xhosa = require('./hymnalXhosa.json');
        break;
      case 'xitsonga':
        HYMN_DATA.xitsonga = require('./hymnalXitsonga.json');
        break;
    }
  }
  return HYMN_DATA[language] ?? [];
}

export function getHymns(language: HymnalLanguage): Hymn[] {
  return loadHymns(language);
}

export function getHymn(language: HymnalLanguage, number: number): Hymn | undefined {
  return loadHymns(language).find((h) => h.number === number);
}

export function isHymnSectionLabel(line: string): boolean {
  const text = line.trim();
  if (!text) return false;
  if (/^chorus[:.]?\s*$/i.test(text)) return true;
  if (!/[:.]$/.test(text) || text.length > 24 || /[,;]/.test(text)) return false;
  return text.split(/\s+/).length <= 2;
}

export function clearHymnCache(): void {
  for (const key of Object.keys(HYMN_DATA)) delete HYMN_DATA[key as HymnalLanguage];
}
