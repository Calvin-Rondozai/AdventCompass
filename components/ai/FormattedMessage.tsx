import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { findScriptureRefs } from '@/database/scriptureRefs';
import { parseTableFromText } from '@/utils/markdownTable';
import { Body } from '@/components/ui/Typography';
import type { VerseRef } from '@/components/bible/VersePopup';

type TableBlock = { type: 'table'; header: string[]; rows: string[][] };
type TextBlock = { type: 'text'; text: string };
type Block = TableBlock | TextBlock;

function isTableRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.includes('|') && trimmed.length > 0;
}

function isSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  return trimmed.length > 0 && /^[\s|:-]+$/.test(trimmed) && trimmed.includes('-');
}

function splitCells(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function padTable(header: string[], rows: string[][]): { header: string[]; rows: string[][] } {
  const columns = Math.max(header.length, ...rows.map((r) => r.length), 1);
  return {
    header: Array.from({ length: columns }, (_, i) => header[i] ?? ''),
    rows: rows.map((row) => Array.from({ length: columns }, (_, i) => row[i] ?? '')),
  };
}

function splitGfmTables(text: string): Block[] {
  const lines = text.split('\n');
  const blocks: Block[] = [];
  let buffer: string[] = [];

  const flushBuffer = () => {
    const joined = buffer.join('\n').trim();
    if (joined) {
      const collapsed = parseTableFromText(joined);
      if (collapsed && collapsed.header.length >= 2 && (joined.match(/\|/g) ?? []).length >= 3 && !joined.includes('\n')) {
        blocks.push({ type: 'table', ...padTable(collapsed.header, collapsed.rows) });
      } else {
        blocks.push({ type: 'text', text: joined });
      }
    }
    buffer = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!isTableRow(line) || isSeparatorRow(line)) {
      buffer.push(line);
      continue;
    }

    const collected: string[] = [line];
    let j = i + 1;
    while (j < lines.length) {
      if (isTableRow(lines[j])) {
        collected.push(lines[j]);
        j++;
        continue;
      }
      if (lines[j].trim() === '' && j + 1 < lines.length && isTableRow(lines[j + 1])) {
        j++;
        continue;
      }
      break;
    }

    const hasSeparator = collected.some(isSeparatorRow);
    const dataRows = collected.filter((l) => !isSeparatorRow(l)).map(splitCells);
    const columnCount = Math.max(0, ...dataRows.map((r) => r.length));
    const isTable = dataRows.length >= 2 && columnCount >= 2 && (hasSeparator || dataRows.length >= 2);

    if (!isTable) {
      buffer.push(line);
      continue;
    }

    flushBuffer();
    const header = dataRows[0];
    const rows = dataRows.slice(1);
    blocks.push({ type: 'table', ...padTable(header, rows) });
    i = j - 1;
  }
  flushBuffer();
  return blocks;
}

function splitBlocks(text: string): Block[] {
  const normalized = text.replace(/\r\n/g, '\n');
  const htmlRe = /<table[\s\S]*?<\/table>/gi;
  const pieces: string[] = [];
  const kinds: Array<'html' | 'text'> = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = htmlRe.exec(normalized))) {
    if (match.index > last) {
      pieces.push(normalized.slice(last, match.index));
      kinds.push('text');
    }
    pieces.push(match[0]);
    kinds.push('html');
    last = match.index + match[0].length;
  }
  if (last < normalized.length) {
    pieces.push(normalized.slice(last));
    kinds.push('text');
  }
  if (pieces.length === 0) return splitGfmTables(normalized);

  const blocks: Block[] = [];
  pieces.forEach((piece, i) => {
    if (kinds[i] === 'html') {
      const parsed = parseTableFromText(piece);
      if (parsed) blocks.push({ type: 'table', ...padTable(parsed.header, parsed.rows) });
      return;
    }
    blocks.push(...splitGfmTables(piece));
  });
  return blocks;
}

function splitBold(text: string): { text: string; bold: boolean }[] {
  const parts: { text: string; bold: boolean }[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let cursor = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > cursor) parts.push({ text: text.slice(cursor, m.index), bold: false });
    parts.push({ text: m[1], bold: true });
    cursor = m.index + m[0].length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), bold: false });
  return parts;
}

function renderInlineChildren(
  text: string,
  keyPrefix: string,
  boldFamily: string,
  linkColor?: string,
  onPressRef?: (ref: VerseRef) => void
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  splitBold(text).forEach((part, pi) => {
    const boldStyle = part.bold ? { fontFamily: boldFamily } : undefined;
    const refs = onPressRef && linkColor ? findScriptureRefs(part.text) : [];

    if (refs.length === 0) {
      nodes.push(boldStyle ? <Text key={`${keyPrefix}-${pi}`} style={boldStyle}>{part.text}</Text> : part.text);
      return;
    }

    let cursor = 0;
    refs.forEach((ref, ri) => {
      if (ref.start > cursor) {
        const pre = part.text.slice(cursor, ref.start);
        nodes.push(boldStyle ? <Text key={`${keyPrefix}-${pi}-${ri}-pre`} style={boldStyle}>{pre}</Text> : pre);
      }
      nodes.push(
        <Text
          key={`${keyPrefix}-${pi}-${ri}`}
          style={[boldStyle, { color: linkColor, textDecorationLine: 'underline' }]}
          onPress={() => onPressRef!({ book: ref.book, chapter: ref.chapter, verse: ref.verse, verseEnd: ref.verseEnd })}
        >
          {ref.text}
        </Text>
      );
      cursor = ref.end;
    });
    if (cursor < part.text.length) {
      const tail = part.text.slice(cursor);
      nodes.push(boldStyle ? <Text key={`${keyPrefix}-${pi}-tail`} style={boldStyle}>{tail}</Text> : tail);
    }
  });
  return nodes;
}

function columnWidths(header: string[], rows: string[][], tableWidth: number): number[] {
  const columns = Math.max(header.length, ...rows.map((r) => r.length), 1);
  const raw = Array.from({ length: columns }, (_, ci) => {
    const samples = [header[ci] ?? '', ...rows.map((r) => r[ci] ?? '')];
    const longest = samples.reduce((n, s) => Math.max(n, s.length), 0);
    return Math.min(220, Math.max(72, longest * 7.2 + 20));
  });
  const total = raw.reduce((a, b) => a + b, 0);
  if (total <= tableWidth) {
    const extra = tableWidth - total;
    const grow = raw.map((w, i) => (i === columns - 1 ? 1 : 0.35));
    const growSum = grow.reduce((a, b) => a + b, 0);
    return raw.map((w, i) => w + extra * (grow[i] / growSum));
  }
  const scale = tableWidth / total;
  return raw.map((w) => Math.max(72, w * scale));
}

function MarkdownTable({ header, rows }: { header: string[]; rows: string[][] }) {
  const theme = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const columns = Math.max(header.length, ...rows.map((r) => r.length), 1);
  const available = Math.max(220, screenWidth - 72);
  const needsScroll = columns >= 4;
  const tableWidth = needsScroll ? Math.max(available, columns * 120) : available;
  const widths = columnWidths(header, rows, tableWidth);

  const cellWrap = (ci: number, headerCell?: boolean) => ({
    width: widths[ci],
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRightWidth: ci < columns - 1 ? StyleSheet.hairlineWidth : 0,
    borderRightColor: theme.colors.border,
    justifyContent: 'flex-start' as const,
    backgroundColor: headerCell ? theme.colors.primarySoft : undefined,
  });

  const grid = (
    <View
      style={{
        width: tableWidth,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: theme.colors.border,
        borderRadius: theme.radius.sm,
        overflow: 'hidden',
        backgroundColor: theme.colors.surface,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'stretch' }}>
        {Array.from({ length: columns }).map((_, ci) => (
          <View key={`h-${ci}`} style={cellWrap(ci, true)}>
            <Text
              style={{
                fontFamily: theme.fontFamily.sansBold,
                fontSize: 13,
                lineHeight: 18,
                color: theme.colors.text,
              }}
            >
              {renderInlineChildren(header[ci] ?? '', `h-${ci}`, theme.fontFamily.sansBold)}
            </Text>
          </View>
        ))}
      </View>
      {rows.map((row, ri) => (
        <View
          key={ri}
          style={{
            flexDirection: 'row',
            alignItems: 'stretch',
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: theme.colors.border,
            backgroundColor: ri % 2 === 1 ? theme.colors.surfaceMuted : theme.colors.surface,
          }}
        >
          {Array.from({ length: columns }).map((_, ci) => (
            <View key={ci} style={cellWrap(ci)}>
              <Text style={{ fontSize: 13, lineHeight: 18, color: theme.colors.text }}>
                {renderInlineChildren(row[ci] ?? '', `r${ri}-${ci}`, theme.fontFamily.sansBold)}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  );

  if (!needsScroll) {
    return <View style={{ marginVertical: theme.spacing.xs }}>{grid}</View>;
  }

  return (
    <ScrollView
      horizontal
      nestedScrollEnabled
      showsHorizontalScrollIndicator
      style={{ marginVertical: theme.spacing.xs }}
    >
      {grid}
    </ScrollView>
  );
}

type Props = {
  text: string;
  textColor: string;
  linkColor?: string;
  onPressRef?: (ref: VerseRef) => void;
};

export function FormattedMessage({ text, textColor, linkColor, onPressRef }: Props) {
  const theme = useTheme();
  const blocks = useMemo(() => splitBlocks(text), [text]);

  return (
    <View style={{ gap: theme.spacing.xs, alignSelf: 'stretch' }}>
      {blocks.map((block, bi) => {
        if (block.type === 'table') {
          return <MarkdownTable key={bi} header={block.header} rows={block.rows} />;
        }
        return block.text.split('\n').map((line, li) => (
          <Body key={`${bi}-${li}`} style={{ color: textColor, lineHeight: theme.lineHeight.base }}>
            {line.trim() === ''
              ? ' '
              : renderInlineChildren(line, `${bi}-${li}`, theme.fontFamily.sansBold, linkColor, onPressRef)}
          </Body>
        ));
      })}
    </View>
  );
}
