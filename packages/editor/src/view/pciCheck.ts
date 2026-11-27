import {
  parseItem,
  serializeItem,
  type ItemDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { initialDoc, writeItem } from './itemBridge';
import { elementsOf } from './interactions/model';
import { PCI } from './interactions/pciModel';

/**
 * The PCI is kept lossless (overige.md section 6, ADR 0032 point 4): the model keeps the element
 * with everything in it, the editor changes it in place. Two things make that visible:
 *
 * - the check on opening (6.2): the item is read, brought through the page and written again, and
 *   every PCI is compared with the one on disk by an independent XML parser (`DOMParser`), not by
 *   the model's own parser;
 * - the difference on saving (6.3): the lines that change against the file as it was opened, and
 *   what changed in plain terms.
 */

// ---- independent canonical form ----------------------------------------------------------------

/** One line per node: namespaces resolved, attributes sorted, adjacent text merged, no prefixes. */
function canonicalLines(el: Element, depth: number, out: string[]): void {
  const pad = ' '.repeat(depth);
  const attrs = [...el.attributes]
    .filter((a) => a.name !== 'xmlns' && !a.name.startsWith('xmlns:'))
    .map((a) => `{${a.namespaceURI ?? ''}}${a.localName}=${JSON.stringify(a.value)}`)
    .sort();
  out.push(`${pad}<{${el.namespaceURI ?? ''}}${el.localName} ${attrs.join(' ')}>`);
  let run = '';
  const flush = () => {
    if (run !== '') out.push(`${pad} text ${JSON.stringify(run)}`);
    run = '';
  };
  for (const node of el.childNodes) {
    if (node.nodeType === 3 || node.nodeType === 4) run += node.nodeValue ?? '';
    else {
      flush();
      if (node.nodeType === 1) canonicalLines(node as Element, depth + 1, out);
      else if (node.nodeType === 8)
        out.push(`${pad} comment ${JSON.stringify(node.nodeValue ?? '')}`);
      else if (node.nodeType === 7)
        out.push(`${pad} pi ${node.nodeName} ${JSON.stringify(node.nodeValue ?? '')}`);
    }
  }
  flush();
  out.push(`${pad}</${el.localName}>`);
}

function pcisOf(source: string): Element[][] | null {
  const doc = new DOMParser().parseFromString(source, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length > 0) return null;
  const found = [...doc.getElementsByTagNameNS('*', PCI)];
  return [found];
}

// ---- line difference ----------------------------------------------------------------------------

export interface LineOp {
  sign: ' ' | '-' | '+';
  text: string;
}

/** The lines of `before` that are gone and of `after` that are new; the rest is kept. */
export function lineDiff(before: readonly string[], after: readonly string[]): LineOp[] {
  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start])
    start += 1;
  let endB = before.length;
  let endA = after.length;
  while (endB > start && endA > start && before[endB - 1] === after[endA - 1]) {
    endB -= 1;
    endA -= 1;
  }
  const a = before.slice(start, endB);
  const b = after.slice(start, endA);
  // Longest common subsequence of what is left in the middle.
  const lcs: Uint32Array[] = Array.from(
    { length: a.length + 1 },
    () => new Uint32Array(b.length + 1),
  );
  for (let i = a.length - 1; i >= 0; i -= 1)
    for (let j = b.length - 1; j >= 0; j -= 1)
      (lcs[i] as Uint32Array)[j] =
        a[i] === b[j]
          ? ((lcs[i + 1] as Uint32Array)[j + 1] ?? 0) + 1
          : Math.max((lcs[i + 1] as Uint32Array)[j] ?? 0, (lcs[i] as Uint32Array)[j + 1] ?? 0);
  const ops: LineOp[] = before.slice(0, start).map((text) => ({ sign: ' ', text }));
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      ops.push({ sign: ' ', text: a[i] ?? '' });
      i += 1;
      j += 1;
    } else if (
      j >= b.length ||
      (i < a.length &&
        ((lcs[i + 1] as Uint32Array)[j] ?? 0) >= ((lcs[i] as Uint32Array)[j + 1] ?? 0))
    ) {
      ops.push({ sign: '-', text: a[i] ?? '' });
      i += 1;
    } else {
      ops.push({ sign: '+', text: b[j] ?? '' });
      j += 1;
    }
  }
  for (const text of before.slice(endB)) ops.push({ sign: ' ', text });
  return ops;
}

// ---- check on opening ---------------------------------------------------------------------------

export interface PciOpenCheck {
  /** Every PCI written back is the same as on disk. */
  same: boolean;
  /** How many places differ. */
  count: number;
  /** The first differing lines, `- on disk` / `+ written`, for the message. */
  differences: string[];
}

/**
 * Brings `source` through the page and back and compares each PCI with the one on disk. `null`
 * when the file has no PCI or cannot be read as an item.
 */
export function checkOpenedPci(source: string): PciOpenCheck | null {
  let item: ItemDocument;
  try {
    item = parseItem(source);
  } catch {
    return null;
  }
  const original = pcisOf(source)?.[0];
  if (!original || original.length === 0) return null;
  let written: string;
  try {
    written = serializeItem(writeItem(item, initialDoc(item)));
  } catch {
    return { same: false, count: 1, differences: ['- (the item could not be written)'] };
  }
  const after = pcisOf(written)?.[0] ?? [];
  const ops: LineOp[] = [];
  const total = Math.max(original.length, after.length);
  for (let n = 0; n < total; n += 1) {
    const a: string[] = [];
    const b: string[] = [];
    const left = original[n];
    const right = after[n];
    if (left) canonicalLines(left, 0, a);
    if (right) canonicalLines(right, 0, b);
    ops.push(...lineDiff(a, b).filter((o) => o.sign !== ' '));
  }
  const removed = ops.filter((o) => o.sign === '-').length;
  const added = ops.length - removed;
  return {
    same: ops.length === 0,
    count: Math.max(removed, added),
    differences: ops.slice(0, 12).map((o) => `${o.sign} ${o.text.trim()}`),
  };
}

// ---- difference on saving -----------------------------------------------------------------------

export interface PciChange {
  kind:
    | 'setting'
    | 'settingAdded'
    | 'settingRemoved'
    | 'attr'
    | 'attrAdded'
    | 'attrRemoved'
    | 'prompt'
    | 'modules'
    | 'markup'
    | 'variables'
    | 'child'
    | 'added'
    | 'removed';
  /** `response-identifier` of the question. */
  rid: string;
  name?: string;
  from?: string;
  to?: string;
}

function pcisInItem(item: ItemDocument): Map<string, XmlElement> {
  const out = new Map<string, XmlElement>();
  const walk = (el: XmlElement) => {
    if (el.name === PCI)
      out.set(el.attributes['response-identifier'] ?? `#${String(out.size)}`, el);
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  walk(item.root);
  return out;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function changesOf(rid: string, a: XmlElement, b: XmlElement): PciChange[] {
  const out: PciChange[] = [];
  const names = new Set([...Object.keys(a.attributes), ...Object.keys(b.attributes)]);
  for (const name of names) {
    const from = a.attributes[name];
    const to = b.attributes[name];
    if (from === to) continue;
    const setting = name.startsWith('data-');
    const shown = setting ? name.slice(5) : name;
    if (from === undefined)
      out.push({ kind: setting ? 'settingAdded' : 'attrAdded', rid, name: shown, to: to ?? '' });
    else if (to === undefined)
      out.push({ kind: setting ? 'settingRemoved' : 'attrRemoved', rid, name: shown, from });
    else out.push({ kind: setting ? 'setting' : 'attr', rid, name: shown, from, to });
  }
  const pick = (el: XmlElement, name: string) => elementsOf(el, name);
  const kinds: [string, PciChange['kind']][] = [
    ['qti-prompt', 'prompt'],
    ['qti-interaction-modules', 'modules'],
    ['qti-interaction-markup', 'markup'],
  ];
  for (const [element, kind] of kinds)
    if (!same(pick(a, element), pick(b, element))) out.push({ kind, rid });
  const variables = (el: XmlElement) => [
    ...pick(el, 'qti-template-variable'),
    ...pick(el, 'qti-context-variable'),
  ];
  if (!same(variables(a), variables(b))) out.push({ kind: 'variables', rid });
  for (const element of ['qti-stylesheet', 'qti-catalog-info'])
    if (!same(pick(a, element), pick(b, element))) out.push({ kind: 'child', rid, name: element });
  return out;
}

/** What changed in the PCIs between two versions of an item, in terms the author knows. */
export function pciChanges(before: ItemDocument, after: ItemDocument): PciChange[] {
  const a = pcisInItem(before);
  const b = pcisInItem(after);
  const out: PciChange[] = [];
  for (const [rid, el] of b) {
    const old = a.get(rid);
    if (!old) out.push({ kind: 'added', rid });
    else out.push(...changesOf(rid, old, el));
  }
  for (const rid of a.keys()) if (!b.has(rid)) out.push({ kind: 'removed', rid });
  return out;
}

export interface PciSaveDiff {
  /** Lines of the new file that are not in the old one. */
  changed: number;
  /** Lines that stay exactly as they were. */
  kept: number;
  changes: PciChange[];
  /** Only the changed lines, `-` before `+`. */
  lines: LineOp[];
  identical: boolean;
}

/** The difference between the file as it was opened (or saved) and the file Save would write. */
export function pciSaveDiff(
  before: { text: string; item: ItemDocument },
  after: { text: string; item: ItemDocument },
): PciSaveDiff {
  const ops = lineDiff(before.text.split('\n'), after.text.split('\n'));
  const lines = ops.filter((o) => o.sign !== ' ');
  return {
    changed: lines.filter((o) => o.sign === '+').length,
    kept: ops.filter((o) => o.sign === ' ').length,
    changes: pciChanges(before.item, after.item),
    lines,
    identical: lines.length === 0,
  };
}

/** True when the item holds a PCI. */
export const hasPci = (item: ItemDocument): boolean => pcisInItem(item).size > 0;
