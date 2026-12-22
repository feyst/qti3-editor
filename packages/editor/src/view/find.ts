import {
  findInDocument,
  resolvePath,
  type FindMatch,
  type FindOptions,
  type ItemDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { applyDocToItem } from '../page/mapping';

/**
 * Find on the page (ADR 0061, docs/ontwerpen/find-replace). The model finds: the page is written
 * back into the item, as Save does, and `findInDocument` runs on the result. This module only says
 * where a match is on the page.
 *
 * - `pos`: the node of the page the match belongs to (its block, or the nearest node above it:
 *   the question for a match in an answer, the picture for a match in its description). `null`
 *   for a match that is not on the page (a pop-up feedback, an alternative of the catalog).
 * - `from`/`to`: the range of the text, when the block is text of the page itself. Without it the
 *   page marks the node.
 */
export interface PageFindMatch {
  readonly match: FindMatch;
  readonly pos: number | null;
  readonly from: number | null;
  readonly to: number | null;
}

export interface PageFindResult {
  /** The item the matches belong to: pass it to `replaceMatches`. */
  readonly item: ItemDocument;
  /**
   * The matches in the reading order of the page, not in the order of the model; a match that is
   * not on the page comes after the others. `match.index` is still the place in the model's order.
   */
  readonly matches: PageFindMatch[];
  /** Codes of the model (`find.bad-pattern`). */
  readonly messages: readonly string[];
}

/** The runs of text of a node with inline content: a node that is not text ends a run. */
function runsOf(node: PMNode, pos: number): Array<{ start: number; text: string }> {
  const out: Array<{ start: number; text: string }> = [];
  let open = false;
  node.forEach((child, offset) => {
    if (!child.isText) {
      open = false;
      return;
    }
    const last = out[out.length - 1];
    if (open && last) last.text += child.text ?? '';
    else out.push({ start: pos + 1 + offset, text: child.text ?? '' });
    open = true;
  });
  return out;
}

export function pageFind(
  item: ItemDocument,
  doc: PMNode,
  query: string,
  options: FindOptions = {},
): PageFindResult {
  const positions = new Map<XmlElement, { pos: number; node: PMNode }>();
  const written = applyDocToItem(item, doc, {
    onElement: (el, pos, node) => {
      positions.set(el, { pos, node });
    },
  });
  const found = findInDocument(written, query, options);
  // Per block of the page: its runs of text, and how far the matches of that block have come. The
  // model gives the matches of a block in reading order, so each is looked for after the one before.
  const cursors = new Map<
    number,
    { runs: Array<{ start: number; text: string }>; run: number; offset: number }
  >();
  const matches = found.matches.map((match): PageFindMatch => {
    const steps = match.block.steps;
    for (let n = steps.length; n > 0; n -= 1) {
      const el = resolvePath(written, { steps: steps.slice(0, n) });
      const at = el ? positions.get(el) : undefined;
      if (!at) continue;
      // The body itself is no place: a match that only resolves to it is not on the page.
      if (at.node.type.name === 'doc') break;
      const exact = n === steps.length && match.kind === 'text' && at.node.inlineContent;
      if (!exact) return { match, pos: at.pos, from: null, to: null };
      let cursor = cursors.get(at.pos);
      if (!cursor) {
        cursor = { runs: runsOf(at.node, at.pos), run: 0, offset: 0 };
        cursors.set(at.pos, cursor);
      }
      for (let r = cursor.run; r < cursor.runs.length; r += 1) {
        const run = cursor.runs[r];
        if (!run) break;
        const i = run.text.indexOf(match.text, r === cursor.run ? cursor.offset : 0);
        if (i < 0) continue;
        cursor.run = r;
        cursor.offset = i + match.text.length;
        return { match, pos: at.pos, from: run.start + i, to: run.start + i + match.text.length };
      }
      // The page shows this text another way (white space kept as typed): the block is marked.
      return { match, pos: at.pos, from: null, to: null };
    }
    return { match, pos: null, from: null, to: null };
  });
  // Reading order of the page, as a reader of Word expects; what is not on the page (a correct
  // answer, a pop-up feedback, the title) comes last, in the order of the model.
  const at = (m: PageFindMatch): number => m.from ?? m.pos ?? Number.MAX_SAFE_INTEGER;
  const ordered = matches
    .map((m, i) => ({ m, i }))
    .sort((a, b) => at(a.m) - at(b.m) || a.i - b.i)
    .map(({ m }) => m);
  return { item: written, matches: ordered, messages: found.messages.map((m) => m.code) };
}

/** What the page marks for Find: every result, and the current one apart. */
export interface FindMarks {
  readonly ranges: ReadonlyArray<{ from: number; to: number; current: boolean }>;
  readonly nodes: ReadonlyArray<{ pos: number; current: boolean }>;
}

export function findMarks(matches: readonly PageFindMatch[], current: number): FindMarks {
  const ranges: Array<{ from: number; to: number; current: boolean }> = [];
  const nodes = new Map<number, boolean>();
  matches.forEach((m, i) => {
    if (m.from !== null && m.to !== null)
      ranges.push({ from: m.from, to: m.to, current: i === current });
    else if (m.pos !== null) nodes.set(m.pos, (nodes.get(m.pos) ?? false) || i === current);
  });
  return { ranges, nodes: [...nodes].map(([pos, cur]) => ({ pos, current: cur })) };
}
