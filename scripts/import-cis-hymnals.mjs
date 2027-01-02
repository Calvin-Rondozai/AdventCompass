import fs from 'fs';
import path from 'path';

const CIS_ROOT = 'C:/Users/CALVIN/Documents/Dev_Mode/cis/cis-hymnals/v2';
const OUT_DIR = path.resolve('database');
const SKIP = new Set(['english', 'shona', 'ndebele']);

const HYMNALS = [
  { code: 'tswana', cisKey: 'tswana', file: 'hymnalTswana.json', sourceRel: 'tswana/tswana.json', label: 'Setswana', source: 'Keresete Mo Kopelong' },
  { code: 'sotho', cisKey: 'sotho', file: 'hymnalSotho.json', sourceRel: 'sotho/sotho.json', label: 'Sesotho', source: 'Keresete Pineng' },
  { code: 'chichewa', cisKey: 'chichewa', file: 'hymnalChichewa.json', sourceRel: 'chichewa/chichewa.json', label: 'Chichewa', source: 'Khristu Mu Nyimbo' },
  { code: 'tonga', cisKey: 'tonga', file: 'hymnalTonga.json', sourceRel: 'tonga/tonga.json', label: 'Tonga', source: 'Kristu Mu Nyimbo', refrain: 'Ciindululo' },
  { code: 'venda', cisKey: 'venda', file: 'hymnalVenda.json', sourceRel: 'venda/venda.json', label: 'Tshivenda', source: 'Ngosha YaDzingosha' },
  { code: 'swahili', cisKey: 'swahili', file: 'hymnalSwahili.json', sourceRel: 'swahili/swahili.json', label: 'Kiswahili', source: 'Nyimbo Za Kristo' },
  { code: 'xhosa', cisKey: 'xhosa', file: 'hymnalXhosa.json', sourceRel: 'isiXhosa/xhosa.json', label: 'isiXhosa', source: 'UKristu Engomeni' },
  { code: 'xitsonga', cisKey: 'xitsonga', file: 'hymnalXitsonga.json', sourceRel: 'xitsonga/xitsonga.json', label: 'Xitsonga', source: 'Risima Ra Vuyimbeleri' },
  { code: 'gikuyu', cisKey: 'gikuyu', file: 'hymnalGikuyu.json', sourceRel: 'kikuyu/gikuyu.json', label: 'Gĩkũyũ', source: 'Nyimbo cia Agendi' },
  { code: 'abagusii', cisKey: 'abagusii', file: 'hymnalAbagusii.json', sourceRel: 'abagusii/abagusii.json', label: 'Ekegusii', source: "Ogotera kw'ogotogia Nyasae" },
  { code: 'dholuo', cisKey: 'dholuo', file: 'hymnalDholuo.json', sourceRel: 'dholuo/dholuo.json', label: 'Dholuo', source: 'Wende Nyasaye' },
  { code: 'sdah', cisKey: 'sdah', file: 'hymnalSdah.json', sourceRel: 'english/sdah.json', label: 'SDA Hymnal', source: 'Seventh-day Adventist Hymnal' },
  { code: 'kinyarwanda', cisKey: 'kinyarwanda', file: 'hymnalKinyarwanda.json', sourceRel: 'kinyarwanda/kinyarwanda.json', label: 'Ikinyarwanda', source: 'Indirimbo Zo Guhimbaza Imana', refrain: 'Gusubiramo' },
  { code: 'portuguese', cisKey: 'pt', file: 'hymnalPortuguese.json', sourceRel: 'portuguese/pt.json', label: 'Português', source: 'Hinário Adventista do Sétimo Dia', refrain: 'Côro' },
  { code: 'spanish', cisKey: 'es', file: 'hymnalSpanish.json', sourceRel: 'español/es.json', label: 'Español', source: 'Himnario Adventista', refrain: 'Coro' },
  { code: 'french', cisKey: 'dg', file: 'hymnalFrench.json', sourceRel: 'français/dg.json', label: 'Français', source: 'Donnez-Lui Gloire', refrain: 'Refrain' },
  { code: 'russian', cisKey: 'ru', file: 'hymnalRussian.json', sourceRel: 'russian/ru.json', label: 'Русский', source: 'Гимн адвентистов седьмого дня', refrain: 'Припев' },
  { code: 'tumbuka', cisKey: 'tumbuka', file: 'hymnalTumbuka.json', sourceRel: 'tumbuka/tumbuka.json', label: 'Tumbuka', source: 'Nyimbo za Mpingo wa SDA' },
  { code: 'sepedi', cisKey: 'sepedi', file: 'hymnalSepedi.json', sourceRel: 'sepedi/sepedi.json', label: 'Sepedi', source: 'Kreste Ka Kopelo', refrain: 'Pušulošo' },
  { code: 'icibemba', cisKey: 'icibemba', file: 'hymnalIcibemba.json', sourceRel: 'icibemba/icibemba.json', label: 'Icibemba', source: 'Kristu Mu Nyimbo', refrain: 'Cibwekesho' },
  { code: 'twi', cisKey: 'twi', file: 'hymnalTwi.json', sourceRel: 'twi/twi.json', label: 'Twi', source: 'SDA Twi Hymnal', refrain: 'Nnyeso' },
  { code: 'afrikaans', cisKey: 'afrikaans', file: 'hymnalAfrikaans.json', sourceRel: 'afrikaans/afrikaans.json', label: 'Afrikaans', source: 'Advent Lofliedere', refrain: 'Refrein' },
  { code: 'luganda', cisKey: 'luganda', file: 'hymnalLuganda.json', sourceRel: 'luganda/luganda.json', label: 'Luganda', source: 'Enyimba Za Kristo', refrain: 'Chorus' },
  { code: 'silozi', cisKey: 'silozi', file: 'hymnalSilozi.json', sourceRel: 'silozi/silozi.json', label: 'Silozi', source: 'Kelesite Mwa Lipina', refrain: 'Makutelo' },
];

function linesOf(block) {
  return Array.isArray(block?.lines) ? block.lines.map((l) => String(l ?? '').trimEnd()).filter((l) => l.length > 0) : [];
}

function convertHymn(raw, refrainLabel) {
  const number = Number(raw.number);
  const title = String(raw.title ?? `Hymn ${number}`).trim();
  const blocks = Array.isArray(raw.lyrics) ? raw.lyrics : [];
  const parts = [];
  let lastRefrain = null;

  for (const block of blocks) {
    if (!block || typeof block !== 'object') continue;
    if (block.type === 'heading') {
      const heading = [block.number, ...linesOf(block)].filter(Boolean).join('. ').trim();
      if (heading) parts.push(heading);
      continue;
    }
    const lines = linesOf(block);
    if (lines.length === 0) continue;
    if (block.type === 'refrain') {
      const text = lines.join('\n');
      if (lastRefrain === text) continue;
      lastRefrain = text;
      parts.push(`${refrainLabel}:\n${text}`);
      continue;
    }
    parts.push(lines.join('\n'));
  }

  return { number, title, lyrics: parts.join('\n\n').trim() };
}

let total = 0;
const summary = [];

for (const hymnal of HYMNALS) {
  if (SKIP.has(hymnal.cisKey)) continue;
  const src = path.join(CIS_ROOT, hymnal.sourceRel);
  if (!fs.existsSync(src)) throw new Error(`Missing source: ${src}`);
  const data = JSON.parse(fs.readFileSync(src, 'utf8'));
  if (!Array.isArray(data)) throw new Error(`Not an array: ${src}`);
  const refrain = hymnal.refrain ?? 'Chorus';
  const hymns = data
    .map((h) => convertHymn(h, refrain))
    .filter((h) => Number.isFinite(h.number) && h.number > 0 && h.lyrics)
    .sort((a, b) => a.number - b.number);

  const dupes = new Map();
  for (const h of hymns) dupes.set(h.number, (dupes.get(h.number) ?? 0) + 1);
  const repeated = [...dupes.entries()].filter(([, n]) => n > 1);
  if (repeated.length) throw new Error(`Duplicate numbers in ${hymnal.code}: ${repeated.map(([n]) => n).join(',')}`);

  const outPath = path.join(OUT_DIR, hymnal.file);
  fs.writeFileSync(outPath, JSON.stringify(hymns));
  const kb = Math.round(fs.statSync(outPath).size / 1024);
  total += fs.statSync(outPath).size;
  summary.push(`${hymnal.code}\t${hymns.length}\t${kb}KB`);
}

console.log(summary.join('\n'));
console.log('TOTAL_MB', (total / 1024 / 1024).toFixed(2));
console.log('COUNT', HYMNALS.length);
