/**
 * Splits lesson markdown into reader cards without ever cutting inside a
 * list item, table, quote or code block, and without dropping text.
 * `scripts/check-cards.mts` proves the no-loss invariant over every lesson.
 */

export type Block =
  | { kind: 'heading'; text: string }
  | { kind: 'paragraph'; text: string }
  | { kind: 'list'; ordered: boolean; start: number; items: string[] }
  | { kind: 'table'; lines: string[] }
  | { kind: 'quote'; lines: string[] }
  | { kind: 'code'; lines: string[] }
  | { kind: 'rule' };

export interface CardSection {
  header?: string;
  body: string;
}

const ORDERED = /^(\d+)[.)]\s+/;
const UNORDERED = /^[-*+•]\s+/;
const HEADING = /^#{1,6}\s+(.+?)\s*#*$/;
const BOLD_HEADING = /^\*\*([^*]+)\*\*:?$/;

function listMarker(line: string): { ordered: boolean; n: number } | null {
  const t = line.trim();
  const o = t.match(ORDERED);
  if (o) return { ordered: true, n: Number(o[1]) };
  if (UNORDERED.test(t)) return { ordered: false, n: 0 };
  return null;
}

export function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();

    if (!t) { i++; continue; }

    if (t.startsWith('```')) {
      const code = [line];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) code.push(lines[i++]);
      if (i < lines.length) code.push(lines[i++]);
      blocks.push({ kind: 'code', lines: code });
      continue;
    }

    const h = t.match(HEADING) ?? t.match(BOLD_HEADING);
    if (h) { blocks.push({ kind: 'heading', text: h[1].trim() }); i++; continue; }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(t)) { blocks.push({ kind: 'rule' }); i++; continue; }

    if (t.startsWith('|')) {
      const rows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++].trim());
      blocks.push({ kind: 'table', lines: rows });
      continue;
    }

    if (t.startsWith('>')) {
      const quote: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) quote.push(lines[i++].trim());
      blocks.push({ kind: 'quote', lines: quote });
      continue;
    }

    const marker = listMarker(line);
    if (marker) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = listMarker(lines[i]);
        if (m && m.ordered === marker.ordered) {
          items.push(lines[i].trim().replace(marker.ordered ? ORDERED : UNORDERED, ''));
          i++;
          continue;
        }
        const cur = lines[i];
        if (!cur.trim()) {
          // A blank line only continues the list when the next text line is another item of the same kind.
          let j = i;
          while (j < lines.length && !lines[j].trim()) j++;
          const next = j < lines.length ? listMarker(lines[j]) : null;
          if (next && next.ordered === marker.ordered) { i = j; continue; }
          break;
        }
        // Indented continuation or nested bullet belongs to the current item.
        if (/^\s{2,}\S/.test(cur) && items.length) {
          items[items.length - 1] += '\n' + cur;
          i++;
          continue;
        }
        break;
      }
      blocks.push({ kind: 'list', ordered: marker.ordered, start: marker.n || 1, items });
      continue;
    }

    const para: string[] = [];
    while (i < lines.length) {
      const cur = lines[i];
      const ct = cur.trim();
      if (!ct || ct.startsWith('```') || ct.startsWith('|') || ct.startsWith('>') || HEADING.test(ct) || listMarker(cur)) break;
      para.push(ct);
      i++;
    }
    blocks.push({ kind: 'paragraph', text: para.join('\n') });
  }

  return blocks;
}

export function renderBlock(b: Block): string {
  switch (b.kind) {
    case 'heading': return `### ${b.text}`;
    case 'paragraph': return b.text;
    case 'list': return b.items.map((it, k) => (b.ordered ? `${b.start + k}. ` : '- ') + it).join('\n');
    case 'table':
    case 'quote':
    case 'code': return b.lines.join('\n');
    case 'rule': return '---';
  }
}

// Sentence ends: punctuation followed by space and an uppercase letter, quote or digit.
// A lone list number like "5." never qualifies because it has no sentence before it on the line.
const SENTENCE_END = /(?<=[a-zÀ-ɏ)\]"'”’%][.!?])\s+(?=["“‘(\[]?[A-Z0-9])/g;

/** Sentences of plain text, cut where `splitParagraph` cuts: for reading aloud and speed reading. */
export const sentencesOf = (text: string): string[] => text.split(SENTENCE_END).map((s) => s.trim()).filter(Boolean);

function splitParagraph(text: string, budget: number): string[] {
  if (text.length <= budget) return [text];
  const sentences = text.split(SENTENCE_END);
  const out: string[] = [];
  let buf = '';
  for (const s of sentences) {
    if (buf && buf.length + 1 + s.length > budget) { out.push(buf); buf = s; }
    else buf = buf ? `${buf} ${s}` : s;
  }
  if (buf) out.push(buf);
  return out;
}

/** Breaks one oversized block into pieces that each fit the budget where the block allows it. */
function splitBlock(b: Block, budget: number): Block[] {
  // A list reads as one idea, so it may take up to two cards' worth of space before it is split.
  if (b.kind === 'list') budget *= 2;
  if (renderBlock(b).length <= budget) return [b];
  if (b.kind === 'paragraph') return splitParagraph(b.text, budget).map(text => ({ kind: 'paragraph', text }));
  if (b.kind === 'list') {
    const parts: Block[] = [];
    let items: string[] = [];
    let start = b.start;
    let size = 0;
    for (const it of b.items) {
      const len = it.length + 5;
      if (items.length && size + len > budget) {
        parts.push({ ...b, start, items });
        start += items.length;
        items = [];
        size = 0;
      }
      items.push(it);
      size += len;
    }
    if (items.length) parts.push({ ...b, start, items });
    return parts;
  }
  return [b];
}

/**
 * Groups blocks under headings, then packs each section's blocks into cards of
 * about `budget` characters. The first card of a section keeps the heading.
 * An intro paragraph that ends with a colon stays with the list it introduces.
 */
export function splitIntoCards(markdown: string, budget = 480): CardSection[] {
  const sections: { header?: string; blocks: Block[] }[] = [];
  let cur: { header?: string; blocks: Block[] } = { blocks: [] };
  for (const b of parseBlocks(markdown)) {
    if (b.kind === 'heading') {
      if (cur.blocks.length || cur.header) sections.push(cur);
      cur = { header: b.text, blocks: [] };
    } else {
      cur.blocks.push(b);
    }
  }
  if (cur.blocks.length || cur.header) sections.push(cur);

  const cards: CardSection[] = [];
  for (const section of sections) {
    if (!section.blocks.length) {
      cards.push({ header: section.header, body: '' });
      continue;
    }
    const pieces = section.blocks.flatMap(b => splitBlock(b, budget));
    let body: string[] = [];
    let size = 0;
    let header = section.header;
    const flush = () => {
      if (!body.length) return;
      cards.push({ header, body: body.join('\n\n') });
      header = undefined;
      body = [];
      size = 0;
    };
    pieces.forEach((p, k) => {
      const text = renderBlock(p);
      const prev = body[body.length - 1];
      const leadsIntoThis = prev !== undefined && prev.length < 240 && /:\s*$/.test(prev) && k > 0;
      const limit = p.kind === 'list' ? budget * 2 : budget;
      if (body.length && size + text.length > limit) {
        if (!leadsIntoThis) flush();
        else if (body.length > 1) {
          // Carry the short intro line onto the new card with the list it introduces.
          const intro = body.pop()!;
          flush();
          body.push(intro);
          size = intro.length + 2;
        }
      }
      body.push(text);
      size += text.length + 2;
    });
    flush();
  }
  return cards;
}
