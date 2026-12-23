/**
 * Replace what `findInDocument` found (ADR 0061 §5). A pure function: a new document that shares
 * every element outside the changed blocks with the old one, so a document gets one undo step.
 */
import type { XmlDocument, XmlElement, XmlNode, XmlText } from '../xml/nodes';
import type { PathStep } from '../validation/types';
import {
  TRANSPARENT_INLINE,
  collapse,
  compileQuery,
  type FindMatch,
  type FindOptions,
} from './find';

export type SkipReason = 'not-replaceable' | 'stale' | 'bad-character';

export interface ReplaceResult<D extends XmlDocument> {
  /** The new document; `doc` itself when nothing was replaced. */
  readonly doc: D;
  readonly replaced: number;
  readonly skipped: ReadonlyArray<{ readonly match: FindMatch; readonly reason: SkipReason }>;
}

const INVALID_CHAR = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u;

const qualified = (el: XmlElement): string => (el.prefix ? `${el.prefix}:${el.name}` : el.name);

/** The child of `el` that step `s` names. */
function childBy(el: XmlElement, s: PathStep): XmlElement | undefined {
  let seen = 0;
  for (const c of el.children) {
    if (c.kind !== 'element' || qualified(c) !== s.name) continue;
    if (seen === s.index) return c;
    seen++;
  }
  return undefined;
}

function descend(el: XmlElement, steps: readonly PathStep[]): XmlElement | undefined {
  let cur: XmlElement | undefined = el;
  for (const s of steps) cur = cur && childBy(cur, s);
  return cur;
}

/** `root` with the element at `steps` (below the root) replaced by `edit(element)`; copies the chain. */
function withElement(
  root: XmlElement,
  steps: readonly PathStep[],
  edit: (el: XmlElement) => XmlElement | undefined,
): XmlElement | undefined {
  if (steps.length === 0) return edit(root);
  const [s, ...rest] = steps as [PathStep, ...PathStep[]];
  const child = childBy(root, s);
  if (!child) return undefined;
  const next = withElement(child, rest, edit);
  if (!next) return undefined;
  return { ...root, children: root.children.map((c) => (c === child ? next : c)) };
}

/** The replacement with the capitals of the found word: all capitals, or a capital at the start. */
export function withCapitalsOf(found: string, replacement: string): string {
  const letters = found.match(/\p{L}/gu) ?? [];
  if (letters.length === 0 || replacement === '') return replacement;
  const upper = (c: string): boolean => c === c.toUpperCase();
  if (letters.length > 1 && letters.every(upper)) return replacement.toUpperCase();
  const [first = ''] = letters;
  if (upper(first) && letters.slice(1).every((c) => !upper(c)))
    return replacement.replace(/^./su, (c) => c.toUpperCase());
  return replacement;
}

/** Every text node below `el` in document order, with its parent and the parents above it. */
function textNodes(
  el: XmlElement,
  out: Array<{ node: XmlText; parent: XmlElement; chain: XmlElement[] }> = [],
  chain: XmlElement[] = [],
): typeof out {
  for (const c of el.children) {
    if (c.kind === 'text') out.push({ node: c, parent: el, chain: [...chain, el] });
    else if (c.kind === 'element') textNodes(c, out, [...chain, el]);
  }
  return out;
}

/** Removes the emptied text nodes, and transparent elements that the removal left empty. */
function prune(
  el: XmlElement,
  emptied: ReadonlySet<XmlNode>,
  touched: ReadonlySet<XmlElement>,
): void {
  el.children = el.children.filter((c) => {
    if (c.kind === 'text') return !emptied.has(c);
    if (c.kind !== 'element') return true;
    prune(c, emptied, touched);
    return !(touched.has(c) && TRANSPARENT_INLINE.has(c.name) && c.children.length === 0);
  });
}

/**
 * Replaces `matches` (of this document, from one search with `query` and `options`) by
 * `replacement`. With `options.regex`, `$1` and `$<name>` in the replacement refer to groups.
 * The replacement takes the formatting of the first character of the match, as in Word; what
 * else the match covered is removed, and a formatting element that becomes empty with it.
 */
export function replaceMatches<D extends XmlDocument>(
  doc: D,
  matches: readonly FindMatch[],
  replacement: string,
  query: string,
  options: FindOptions = {},
): ReplaceResult<D> {
  const skipped: Array<{ match: FindMatch; reason: SkipReason }> = [];
  let root: XmlElement = doc.root;
  let replaced = 0;
  const compiled = options.regex
    ? compileQuery(query, { ...options, wholeWord: false })
    : undefined;
  const full =
    compiled && 're' in compiled
      ? new RegExp(`^(?:${compiled.re.source})$`, compiled.re.flags.replace('g', ''))
      : undefined;
  const keepCase = options.keepCase === true && options.matchCase !== true && !options.regex;
  const replacementFor = (text: string): string =>
    full
      ? text.replace(full, replacement)
      : keepCase
        ? withCapitalsOf(text, replacement)
        : replacement;

  // Back to front: a change never moves what comes before it.
  for (const m of [...matches].sort((a, b) => b.index - a.index)) {
    if (m.kind === 'readonly') {
      skipped.push({ match: m, reason: 'not-replaceable' });
      continue;
    }
    const value = replacementFor(m.text);
    if (INVALID_CHAR.test(value)) {
      skipped.push({ match: m, reason: 'bad-character' });
      continue;
    }
    const steps = m.block.steps.slice(1);
    const next = withElement(root, steps, (block) => {
      if (m.attribute !== undefined) {
        const v = block.attributes[m.attribute];
        if (v === undefined || v.slice(m.start.offset, m.end.offset) !== m.text) return undefined;
        const attributes = {
          ...block.attributes,
          [m.attribute]: v.slice(0, m.start.offset) + value + v.slice(m.end.offset),
        };
        return { ...block, attributes };
      }
      const copy = structuredClone(block);
      const base = m.block.steps.length;
      const startHolder = descend(copy, m.start.path.steps.slice(base));
      const endHolder = descend(copy, m.end.path.steps.slice(base));
      const sn = startHolder?.children[m.start.child];
      const en = endHolder?.children[m.end.child];
      if (sn?.kind !== 'text' || en?.kind !== 'text') return undefined;
      const all = textNodes(copy);
      const si = all.findIndex((t) => t.node === sn);
      const ei = all.findIndex((t) => t.node === en);
      if (si === -1 || ei < si) return undefined;
      const between = all.slice(si + 1, ei);
      const now =
        si === ei
          ? sn.value.slice(m.start.offset, m.end.offset)
          : sn.value.slice(m.start.offset) +
            between.map((t) => t.node.value).join('') +
            en.value.slice(0, m.end.offset);
      if (collapse(now, false) !== collapse(m.text, false)) return undefined;
      const emptied = new Set<XmlNode>();
      const touched = new Set<XmlElement>();
      if (si === ei) {
        sn.value = sn.value.slice(0, m.start.offset) + value + sn.value.slice(m.end.offset);
      } else {
        sn.value = sn.value.slice(0, m.start.offset) + value;
        for (const t of between) {
          t.node.value = '';
          emptied.add(t.node);
          t.chain.forEach((e) => touched.add(e));
        }
        en.value = en.value.slice(m.end.offset);
        if (en.value === '') {
          emptied.add(en);
          (all[ei]?.chain ?? []).forEach((e) => touched.add(e));
        }
      }
      if (sn.value === '') {
        emptied.add(sn);
        (all[si]?.chain ?? []).forEach((e) => touched.add(e));
      }
      prune(copy, emptied, touched);
      return copy;
    });
    if (!next) {
      skipped.push({ match: m, reason: 'stale' });
      continue;
    }
    root = next;
    replaced++;
  }
  skipped.sort((a, b) => a.match.index - b.match.index);
  return { doc: replaced === 0 ? doc : { ...doc, root }, replaced, skipped };
}

export interface ReplaceInDocumentsResult {
  /** The documents that changed, by href; the others are not in the map. */
  readonly documents: ReadonlyMap<string, XmlDocument>;
  readonly replaced: number;
  readonly skipped: ReadonlyArray<{ readonly match: FindMatch; readonly reason: SkipReason }>;
}

/**
 * Replace All over a package (ADR 0061 §5): `replaceMatches` per document, for the matches of
 * `findInPackage`. The caller makes one undo step of the whole result. A match without `href`, or
 * whose document is not in `documents`, is skipped as `stale`.
 */
export function replaceInDocuments(
  documents: ReadonlyMap<string, XmlDocument>,
  matches: readonly FindMatch[],
  replacement: string,
  query: string,
  options: FindOptions = {},
): ReplaceInDocumentsResult {
  const byHref = new Map<string, FindMatch[]>();
  const skipped: Array<{ match: FindMatch; reason: SkipReason }> = [];
  for (const m of matches) {
    if (m.href === undefined || !documents.has(m.href)) {
      skipped.push({ match: m, reason: 'stale' });
      continue;
    }
    const list = byHref.get(m.href) ?? [];
    list.push(m);
    byHref.set(m.href, list);
  }
  const changed = new Map<string, XmlDocument>();
  let replaced = 0;
  for (const [href, list] of byHref) {
    const doc = documents.get(href);
    if (!doc) continue;
    const r = replaceMatches(doc, list, replacement, query, options);
    replaced += r.replaced;
    skipped.push(...r.skipped);
    if (r.replaced > 0) changed.set(href, r.doc);
  }
  skipped.sort((a, b) => a.match.index - b.match.index);
  return { documents: changed, replaced, skipped };
}
