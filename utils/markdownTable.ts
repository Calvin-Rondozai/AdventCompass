export type ParsedTable = { header: string[]; rows: string[][] };

function stripTags(html: string): string {
  return html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseHtmlTable(text: string): ParsedTable | null {
  const tableMatch = text.match(/<table[\s\S]*?<\/table>/i);
  if (!tableMatch) return null;
  const rowHtml = [...tableMatch[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((m) => m[0]);
  if (rowHtml.length === 0) return null;
  const parsedRows = rowHtml.map((row) =>
    [...row.matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((m) => stripTags(m[1]))
  ).filter((cells) => cells.length > 0);
  if (parsedRows.length === 0) return null;
  const header = parsedRows[0];
  const columns = header.length;
  const rows = parsedRows.slice(1).map((row) => Array.from({ length: columns }, (_, i) => row[i] ?? ''));
  return { header, rows };
}

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes('|') && trimmed.length > 0;
}

function isSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.length > 0 && /^[\s|:-]+$/.test(trimmed) && trimmed.includes('-');
}

function isSepCell(cell: string): boolean {
  return /^:?-+:?$/.test(cell.trim());
}

export function splitTableCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function parseGfmLines(lines: string[]): ParsedTable | null {
  for (let i = 0; i < lines.length - 1; i++) {
    if (!isTableRow(lines[i]) || !isSeparatorRow(lines[i + 1])) continue;
    const header = splitTableCells(lines[i]).filter((c) => !isSepCell(c));
    if (header.length === 0) continue;
    const rows: string[][] = [];
    let j = i + 2;
    while (j < lines.length && isTableRow(lines[j]) && !isSeparatorRow(lines[j])) {
      const cells = splitTableCells(lines[j]);
      rows.push(Array.from({ length: header.length }, (_, ci) => cells[ci] ?? ''));
      j++;
    }
    if (rows.length > 0 || header.length > 1) return { header, rows };
  }
  return null;
}

// Recovers a table from either real markdown (newlines) or the older parser that joined
// table rows with spaces, turning pipes into one long scrambled line.
export function parseTableFromText(text: string): ParsedTable | null {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  const html = parseHtmlTable(normalized);
  if (html) return html;
  if (!normalized.includes('|')) return null;

  const lines = normalized.split('\n').filter((l) => l.trim().length > 0);
  const fromLines = parseGfmLines(lines);
  if (fromLines) return fromLines;

  const pipeRows = lines.filter(isTableRow).map(splitTableCells);
  if (pipeRows.length >= 2) {
    const columns = Math.max(...pipeRows.map((r) => r.length));
    if (columns >= 2) {
      return {
        header: Array.from({ length: columns }, (_, i) => pipeRows[0][i] ?? ''),
        rows: pipeRows.slice(1).map((r) => Array.from({ length: columns }, (_, i) => r[i] ?? '')),
      };
    }
  }

  const parts = normalized
    .split('|')
    .map((s) => s.trim())
    .filter((s, i, arr) => !(s === '' && (i === 0 || i === arr.length - 1)));

  let sepStart = -1;
  let sepCount = 0;
  for (let i = 0; i < parts.length; i++) {
    if (!isSepCell(parts[i])) continue;
    let count = 0;
    while (i + count < parts.length && isSepCell(parts[i + count])) count++;
    if (count > sepCount) {
      sepStart = i;
      sepCount = count;
    }
    i += count - 1;
  }
  if (sepStart <= 0 || sepCount < 2) return null;

  const header = parts.slice(0, sepStart);
  const columns = header.length;
  if (columns < 2) return null;
  const rest = parts.slice(sepStart + sepCount);
  const rows: string[][] = [];
  for (let i = 0; i < rest.length; i += columns) {
    rows.push(Array.from({ length: columns }, (_, ci) => rest[i + ci] ?? ''));
  }
  return { header, rows };
}

export function tableLooksScrambled(text: string): boolean {
  if (/<table/i.test(text)) return true;
  const pipes = (text.match(/\|/g) ?? []).length;
  return pipes >= 3;
}
