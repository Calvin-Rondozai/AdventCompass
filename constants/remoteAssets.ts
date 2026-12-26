// Hosted at https://github.com/Calvin-Rondozai/AdventCompass-Assets — Bibles (except the
// bundled Shona SNA), EGW books, hymn tunes, and sheet-music scans are downloaded from
// here on demand and kept on device for offline use.
const ASSET_PATH = (path: string) => path.replace(/^\//, '');

// jsDelivr is a CDN in front of GitHub and is typically much faster than raw.githubusercontent.com.
export const REMOTE_ASSETS_BASE =
  'https://cdn.jsdelivr.net/gh/Calvin-Rondozai/AdventCompass-Assets@main';
export const REMOTE_ASSETS_FALLBACK_BASE =
  'https://raw.githubusercontent.com/Calvin-Rondozai/AdventCompass-Assets/main';

export function remoteAssetUrl(path: string): string {
  return `${REMOTE_ASSETS_BASE}/${ASSET_PATH(path)}`;
}

export function remoteAssetFallbackUrl(path: string): string {
  return `${REMOTE_ASSETS_FALLBACK_BASE}/${ASSET_PATH(path)}`;
}

export type RemoteBibleInfo = {
  code: string;
  name: string;
  language: string;
  license: string;
  path: string;
};

// ASV is no longer offered. Remaining translations (including NKJV) download from the assets repo.
export const REMOTE_BIBLES: RemoteBibleInfo[] = [
  {
    code: 'KJV',
    name: 'King James Version (1769)',
    language: 'English',
    license: 'Public domain',
    path: 'bible/kjv.json',
  },
  {
    code: 'NKJV',
    name: 'New King James Version',
    language: 'English',
    license: 'Thomas Nelson',
    path: 'bible/nkjv.json',
  },
  {
    code: 'NIV',
    name: 'New International Version',
    language: 'English',
    license: 'Biblica, Inc.',
    path: 'bible/niv.json',
  },
  {
    code: 'ESV',
    name: 'English Standard Version',
    language: 'English',
    license: 'Crossway',
    path: 'bible/esv.json',
  },
  {
    code: 'NLT',
    name: 'New Living Translation',
    language: 'English',
    license: 'Tyndale House',
    path: 'bible/nlt.json',
  },
  {
    code: 'CEV',
    name: 'Contemporary English Version',
    language: 'English',
    license: 'American Bible Society',
    path: 'bible/cev.json',
  },
  {
    code: 'NDB',
    name: 'IsiNdebele Bible',
    language: 'isiNdebele',
    license: 'See AdventCompass-Assets licenses',
    path: 'bible/ndebele.json',
  },
];

export const REMOTE_BIBLE_CODES = new Set(REMOTE_BIBLES.map((b) => b.code));

// Filenames match the former bundled modules (egwSc.datjson, egwAdventHome.datjson, …).
export const EGW_REMOTE_FILES: Record<string, string> = {
  sc: 'egw/egwSc.datjson',
  pp: 'egw/egwPp.datjson',
  pk: 'egw/egwPk.datjson',
  da: 'egw/egwDa.datjson',
  aa: 'egw/egwAa.datjson',
  gc: 'egw/egwGc.datjson',
  col: 'egw/egwCol.datjson',
  mb: 'egw/egwMb.datjson',
  mh: 'egw/egwMh.datjson',
  ed: 'egw/egwEd.datjson',
  ew: 'egw/egwEw.datjson',
  sl: 'egw/egwSl.datjson',
  slp: 'egw/egwSlp.datjson',
  ls: 'egw/egwLs.datjson',
  t1: 'egw/egwT1.datjson',
  t2: 'egw/egwT2.datjson',
  t3: 'egw/egwT3.datjson',
  t4: 'egw/egwT4.datjson',
  t5: 'egw/egwT5.datjson',
  t6: 'egw/egwT6.datjson',
  t7: 'egw/egwT7.datjson',
  t8: 'egw/egwT8.datjson',
  t9: 'egw/egwT9.datjson',
  adventhome: 'egw/egwAdventHome.datjson',
  cet: 'egw/egwCet.datjson',
  cthbh: 'egw/egwCthbh.datjson',
  darkness: 'egw/egwDarkness.datjson',
  diet: 'egw/egwDiet.datjson',
  heavenlove: 'egw/egwHeavenLove.datjson',
  lsjw: 'egw/egwLsjw.datjson',
  mcp1: 'egw/egwMcp1.datjson',
  mcp2: 'egw/egwMcp2.datjson',
  mtyp: 'egw/egwMtyp.datjson',
  prayer: 'egw/egwPrayer.datjson',
  sg1: 'egw/egwSg1.datjson',
  sg2: 'egw/egwSg2.datjson',
  sg3: 'egw/egwSg3.datjson',
  sg4: 'egw/egwSg4.datjson',
  sm3: 'egw/egwSm3.datjson',
  solemnappeal: 'egw/egwSolemnAppeal.datjson',
  ste: 'egw/egwSte.datjson',
  temperance: 'egw/egwTemperance.datjson',
  truerevival: 'egw/egwTrueRevival.datjson',
  tsbad: 'egw/egwTsbad.datjson',
  tssw: 'egw/egwTssw.datjson',
  voicesong: 'egw/egwVoiceSong.datjson',
  cptns: 'egw/egwCptns.datjson',
  evangelism: 'egw/egwEvangelism.datjson',
  sdabc7a: 'egw/egwSdabc7a.datjson',
};

// Christ in Song numbering — same subset previously bundled from assets/hymnAudio.
export const HYMN_AUDIO_NUMBERS: number[] = [
  1, 2, 3, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30,
  32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 43, 44, 45, 46, 47, 48, 49, 50, 52, 58, 59, 60, 61, 62,
  63, 64, 65, 66, 67, 68, 74, 76, 77, 78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 93, 94,
  95, 97, 99, 100, 107, 108, 113, 115, 118, 121, 122, 124, 130, 132, 137, 144, 146, 148, 155, 161,
  162, 165, 166, 167, 168, 169, 170, 175, 178, 180, 182, 183, 184, 188, 191, 196, 197, 199, 200,
  202, 206, 211, 214, 218, 219, 225, 227, 228, 233, 237, 242, 250, 255, 256, 265, 269, 274, 282,
  285, 287, 291, 294, 295,
];

export const HYMN_AUDIO_SET = new Set(HYMN_AUDIO_NUMBERS);

export const HYMN_SHEET_NUMBERS: number[] = [
  1, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 17, 18, 19, 20, 21, 23, 24, 26, 28, 29, 30, 31, 33, 36,
  37, 39, 40, 41, 45, 47, 48, 50, 51, 52, 56, 58, 59, 60, 61, 62, 65, 72, 76, 77, 78, 81, 82, 83,
  85, 86, 88, 89, 92, 93, 95, 96, 97, 99, 100, 106, 107, 115, 118, 119, 120, 121, 122, 124, 128,
  131, 132, 135, 137, 139, 140, 141, 142, 143, 144, 146, 148, 150, 155, 161, 162, 166, 169, 170,
  174, 175, 177, 180, 182, 183, 184, 188, 191, 194, 195, 196, 197, 199, 200, 206, 208, 209, 210,
  211, 214, 218, 219, 220, 225, 227, 228, 233, 237, 242, 243, 252, 255, 256, 265, 282, 287, 291,
  294, 295,
];

export const HYMN_SHEET_SET = new Set(HYMN_SHEET_NUMBERS);

const HYMN_SHEET_TWO_PAGES = new Set([
  8, 41, 77, 78, 92, 107, 128, 155, 162, 180, 191, 199, 220, 228, 233, 243,
]);

export function hymnSheetPageCount(number: number): number {
  return HYMN_SHEET_TWO_PAGES.has(number) ? 2 : 1;
}

export function hymnAudioPath(number: number): string {
  return `audios/${number}.m4a`;
}

export function hymnSheetPath(number: number, page: number): string {
  return `hymn-notes/${number}_p${page}.png`;
}
