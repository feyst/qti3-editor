import type { ItemDocument, XmlNode } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { Step, StepResult } from '@tiptap/pm/transform';

/**
 * One change of a run of the item's parts outside the body: the nodes `removed` at `at` are
 * replaced by the nodes `added`. `head` is what stands before the body (declarations, template
 * processing), `tail` what stands after it (response processing, modal feedback).
 */
export interface ListHunk {
  readonly zone: 'head' | 'tail';
  readonly at: number;
  readonly removed: readonly XmlNode[];
  readonly added: readonly XmlNode[];
}

/**
 * A change of the attributes of the item itself (title, label, language, ...): the attributes that
 * differ, as they were (`removed`) and as they are (`added`); `null` is "not there" (ADR 0062, G1).
 */
export interface RootHunk {
  readonly zone: 'root';
  readonly removed: Readonly<Record<string, string | null>>;
  readonly added: Readonly<Record<string, string | null>>;
}

export type PartsHunk = ListHunk | RootHunk;

const isBody = (n: XmlNode): boolean => n.kind === 'element' && n.name === 'qti-item-body';
/** The node as text with the keys in order, so a node that was written and read again is the same. */
const canon = (n: unknown): string =>
  JSON.stringify(n, (_key, value: unknown) =>
    value !== null && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0)))
      : value,
  );
const same = (a: XmlNode, b: XmlNode): boolean => a === b || canon(a) === canon(b);

/** The parts of the item outside the body, before and after it. */
function zonesOf(item: ItemDocument): { head: XmlNode[]; tail: XmlNode[] } {
  const kids = item.root.children;
  const at = kids.findIndex(isBody);
  return at < 0
    ? { head: [...kids], tail: [] }
    : { head: kids.slice(0, at), tail: kids.slice(at + 1) };
}

function hunkOf(
  zone: 'head' | 'tail',
  before: readonly XmlNode[],
  after: readonly XmlNode[],
): ListHunk | null {
  let start = 0;
  const eq = (x: XmlNode | undefined, y: XmlNode | undefined): boolean =>
    x !== undefined && y !== undefined && same(x, y);
  while (start < before.length && start < after.length && eq(before[start], after[start]))
    start += 1;
  let end = 0;
  while (
    end < before.length - start &&
    end < after.length - start &&
    eq(before[before.length - 1 - end], after[after.length - 1 - end])
  )
    end += 1;
  const removed = before.slice(start, before.length - end);
  const added = after.slice(start, after.length - end);
  return removed.length === 0 && added.length === 0 ? null : { zone, at: start, removed, added };
}

/** What changed outside the body between two versions of an item: only the parts that differ. */
export function partsPatch(before: ItemDocument, after: ItemDocument): PartsHunk[] {
  const a = zonesOf(before);
  const b = zonesOf(after);
  return [
    hunkOf('head', a.head, b.head),
    hunkOf('tail', a.tail, b.tail),
    rootHunk(before, after),
  ].filter((h): h is PartsHunk => h !== null);
}

/** The attributes of the item root that differ between two versions; `null` when none do. */
function rootHunk(before: ItemDocument, after: ItemDocument): RootHunk | null {
  const x = before.root.attributes;
  const y = after.root.attributes;
  const removed: Record<string, string | null> = {};
  const added: Record<string, string | null> = {};
  for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
    const was = x[key] ?? null;
    const now = y[key] ?? null;
    if (was === now) continue;
    removed[key] = was;
    added[key] = now;
  }
  return Object.keys(added).length === 0 ? null : { zone: 'root', removed, added };
}

/** Where `run` stands in `list`, the place nearest to `near` first; -1 when it does not. */
function find(list: readonly XmlNode[], run: readonly XmlNode[], near: number): number {
  let best = -1;
  for (let i = 0; i + run.length <= list.length; i += 1)
    if (
      run.every((n, k) => list[i + k] !== undefined && same(n, list[i + k] as XmlNode)) &&
      (best < 0 || Math.abs(i - near) < Math.abs(best - near))
    )
      best = i;
  return best;
}

/** The list with the hunk applied, or `null` when it does not apply (or is already applied). */
function applyHunk(list: readonly XmlNode[], hunk: ListHunk): XmlNode[] | null {
  let at: number;
  if (hunk.removed.length > 0) {
    at = find(list, hunk.removed, hunk.at);
    if (at < 0) return null;
  } else {
    if (hunk.added.length > 0 && find(list, hunk.added, hunk.at) >= 0) return null;
    at = Math.min(hunk.at, list.length);
  }
  return [...list.slice(0, at), ...hunk.added, ...list.slice(at + hunk.removed.length)];
}

/** The item with the hunks applied to its parts outside the body; `null` when one does not apply. */
export function applyParts(item: ItemDocument, hunks: readonly PartsHunk[]): ItemDocument | null {
  const kids = item.root.children;
  const bodyAt = kids.findIndex(isBody);
  let { head, tail } = zonesOf(item);
  let attributes = item.root.attributes;
  for (const h of hunks) {
    if (h.zone === 'root') {
      const next: Record<string, string | undefined> = {};
      for (const [key, value] of Object.entries(attributes))
        if (!(key in h.added)) next[key] = value;
      for (const [key, value] of Object.entries(h.added)) if (value !== null) next[key] = value;
      attributes = next;
      continue;
    }
    const next = applyHunk(h.zone === 'head' ? head : tail, h);
    if (!next) return null;
    if (h.zone === 'head') head = next;
    else tail = next;
  }
  const bodyNode = kids[bodyAt];
  const body = bodyNode ? [bodyNode] : [];
  return { ...item, root: { ...item.root, attributes, children: [...head, ...body, ...tail] } };
}

/**
 * Makes `tr` one undo step with the change of the text made just before it (after
 * `closeHistory`). The history joins steps that touch the same place of the document, and an
 * {@link ItemPartsStep} touches none: without this, Ctrl+Z takes back the catalog and leaves the
 * reference to it in the text. Equal `composition` marks are what the history also joins; -1 is
 * the mark it holds right after `closeHistory`.
 */
export const withTheText = <T extends { setMeta(key: string, value: unknown): T }>(tr: T): T =>
  tr.setMeta('composition', -1);

/**
 * A change of the item outside its body that travels in a page transaction next to the change of
 * the body (a fix from the margin, a solution from a note): Ctrl+Z takes the text and the
 * declarations and rules back in one step, Ctrl+Y brings them back. A patch, not a snapshot: only
 * the parts that differ are in it, so what other views changed in the meantime stays.
 *
 * The step leaves the document alone; the page host applies it to the item (`applyItemStep`).
 */
export class ItemPartsStep extends Step {
  constructor(readonly hunks: readonly PartsHunk[]) {
    super();
  }

  apply(doc: PMNode): StepResult {
    return StepResult.ok(doc);
  }

  invert(): Step {
    return new ItemPartsStep(
      this.hunks.map((h): PartsHunk =>
        h.zone === 'root'
          ? { zone: 'root', removed: h.added, added: h.removed }
          : { ...h, removed: h.added, added: h.removed },
      ),
    );
  }

  map(): Step {
    return this;
  }

  toJSON(): { stepType: string; hunks: readonly PartsHunk[] } {
    return { stepType: 'qtiItemParts', hunks: this.hunks };
  }

  static override fromJSON(_schema: unknown, json: { hunks: PartsHunk[] }): Step {
    return new ItemPartsStep(json.hunks);
  }
}

Step.jsonID('qtiItemParts', ItemPartsStep);
