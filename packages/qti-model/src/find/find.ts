/**
 * Find in the text of a QTI document (ADR 0061). Works on the XML tree, so also for documents
 * that are not open and in a worker. Replacing is in `replace.ts`.
 */
import type { ModelMessage } from '../messages';
import { MATHML_NAMESPACE, QTI_ASI_NAMESPACE } from '../namespaces';
import type { XmlDocument, XmlElement, XmlText } from '../xml/nodes';
import { buildPaths } from '../validation/path';
import type { ModelPath, PathStep } from '../validation/types';

/**
 * Inline elements a match may run across: the ones the page shows as a mark
 * (`MARK_BY_ELEMENT` in packages/editor/src/page/mapping.ts), plus `span`.
 */
export const TRANSPARENT_INLINE: ReadonlySet<string> = new Set([
  'strong',
  'em',
  'b',
  'i',
  'sub',
  'sup',
  'code',
  'kbd',
  'samp',
  'var',
  'cite',
  'dfn',
  'abbr',
  'acronym',
  'q',
  'small',
  'big',
  'tt',
  'label',
  'a',
  'bdi',
  'bdo',
  'span',
]);

/** Attributes a person fills in with text (ADR 0061 §1b). Never identifiers. */
export const TEXT_ATTRIBUTES: ReadonlySet<string> = new Set([
  'alt',
  'title',
  'aria-label',
  'label',
  'placeholder-text',
  'data-patternmask-message',
  'data-min-selections-message',
  'data-max-selections-message',
]);

export interface FindOptions {
  matchCase?: boolean;
  wholeWord?: boolean;
  /** `query` is a JavaScript regular expression (flag `u`). Not offered in the first UI. */
  regex?: boolean;
  /**
   * Replace keeps the capitals of the word that was found, as Word does with Match case off:
   * "Colour" becomes "Color", "COLOUR" becomes "COLOR". Ignored with `matchCase` or `regex`.
   */
  keepCase?: boolean;
  /** Only these kinds of match; all kinds when absent. `index` counts the matches returned. */
  kinds?: readonly FindKind[];
}

export interface TextPoint {
  /** The element that holds the text node, or the element of the attribute. */
  readonly path: ModelPath;
  /** Index of the text node among the element's children; -1 for an attribute. */
  readonly child: number;
  /** UTF-16 offset in the node's value (or the attribute's value). */
  readonly offset: number;
}

export type FindKind = 'text' | 'attribute' | 'readonly';

export type FindPart =
  | 'body'
  | 'modal-feedback'
  | 'catalog'
  | 'stimulus-body'
  | 'rubric'
  | 'test-feedback'
  | 'title'
  | 'scoring';

export interface FindMatch {
  /** Position among all matches of the search, in document order (0-based). */
  readonly index: number;
  /** `readonly`: found, but not replaced (a correct response: it changes the scoring). */
  readonly kind: FindKind;
  /** Package path of the document (`findInPackage`). */
  readonly href?: string;
  /** For a match in an attribute: its name. */
  readonly attribute?: string;
  /** The block the match is in; for an attribute, its element. */
  readonly block: ModelPath;
  readonly part: FindPart;
  readonly start: TextPoint;
  readonly end: TextPoint;
  /** The text found, with white space as the reader sees it. */
  readonly text: string;
  /** About 40 characters before and after, cut at a word, for a list of results. */
  readonly before: string;
  readonly after: string;
}

export interface FindResult {
  readonly matches: FindMatch[];
  /** `find.bad-pattern` for a regular expression that does not compile. */
  readonly messages: ModelMessage[];
}

export const findMessagesEn: Readonly<Record<string, string>> = {
  'find.bad-pattern': 'The search pattern is not a valid regular expression: {message}',
  'find.not-replaceable':
    'This is a correct answer. Replacing it would change the scoring, so it was left as it is.',
  'find.stale': 'The text changed after the search. Search again.',
  'find.bad-character': 'The replacement contains a character that XML does not allow.',
};

const WORD = '[\\p{L}\\p{N}_]';
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const WS = /[ \t\n\r]/;

/** The regular expression for a search, or a message. Exported for `replace.ts`. */
export function compileQuery(
  query: string,
  options: FindOptions,
): { re: RegExp } | { message: ModelMessage } {
  // Literal text: a space finds any run of white space, so "de opties" finds "de\n  opties",
  // also in `pre` (where runs are not collapsed).
  let source = options.regex
    ? query
    : query
        .split(/[ \t\n\r]+/)
        .map(escape)
        .join('[ \\t\\n\\r]+');
  if (options.wholeWord) source = `(?<!${WORD})(?:${source})(?!${WORD})`;
  try {
    return { re: new RegExp(source, `gu${options.matchCase ? '' : 'i'}`) };
  } catch (e) {
    return {
      message: {
        code: 'find.bad-pattern',
        params: { message: e instanceof Error ? e.message : String(e) },
      },
    };
  }
}

const isQti = (el: XmlElement, ...names: string[]): boolean =>
  el.ns === QTI_ASI_NAMESPACE && names.includes(el.name);

/** Parts of a document that are searched, with their name. */
function partOf(el: XmlElement): FindPart | undefined {
  if (el.ns !== QTI_ASI_NAMESPACE) return undefined;
  switch (el.name) {
    case 'qti-item-body':
      return 'body';
    case 'qti-modal-feedback':
      return 'modal-feedback';
    case 'qti-catalog-info':
      return 'catalog';
    case 'qti-stimulus-body':
      return 'stimulus-body';
    case 'qti-rubric-block':
      return 'rubric';
    case 'qti-test-feedback':
      return 'test-feedback';
    default:
      return undefined;
  }
}

/** Subtrees with no text for a reader (values and rules), and formulas. */
const SKIPPED = new Set([
  'qti-response-declaration',
  'qti-outcome-declaration',
  'qti-template-declaration',
  'qti-context-declaration',
  'qti-response-processing',
  'qti-outcome-processing',
  'qti-template-processing',
  'qti-stylesheet',
]);

/** One piece of a run: a text node with where it stands. */
interface Segment {
  readonly node: XmlText;
  readonly holder: XmlElement;
  readonly child: number;
}

/**
 * A run of text between two things a match cannot cross, with white space collapsed (unless
 * preserved). `map[i]` is where character `i` of `text` comes from: segment and offsets.
 */
interface Run {
  readonly block: XmlElement;
  readonly part: FindPart;
  readonly kind: 'text' | 'readonly';
  readonly segments: Segment[];
  text: string;
  readonly from: Array<{ seg: number; off: number }>;
  readonly to: Array<{ seg: number; off: number }>;
  /** The last character is a space that stands for collapsed white space. */
  collapsing: boolean;
}

function newRun(block: XmlElement, part: FindPart, kind: Run['kind']): Run {
  return { block, part, kind, segments: [], text: '', from: [], to: [], collapsing: false };
}

function addText(run: Run, seg: Segment, preserve: boolean): void {
  const index = run.segments.length;
  run.segments.push(seg);
  const v = seg.node.value;
  for (let k = 0; k < v.length; k++) {
    const c = v.charAt(k);
    if (!preserve && WS.test(c)) {
      const last = run.text.length - 1;
      if (last >= 0 && run.text.charAt(last) === ' ' && run.collapsing) {
        // Extend the collapsed space over this character.
        run.to[last] = { seg: index, off: k + 1 };
        continue;
      }
      run.text += ' ';
      run.from.push({ seg: index, off: k });
      run.to.push({ seg: index, off: k + 1 });
      run.collapsing = true;
      continue;
    }
    run.text += c;
    run.from.push({ seg: index, off: k });
    run.to.push({ seg: index, off: k + 1 });
    run.collapsing = false;
  }
}

/** Every run and every searchable attribute of a document, in document order. */
type Unit =
  | { readonly t: 'run'; readonly run: Run }
  | {
      readonly t: 'attr';
      readonly el: XmlElement;
      readonly name: string;
      readonly part: FindPart;
      readonly kind: 'attribute' | 'readonly';
    };

function collectUnits(doc: XmlDocument): Unit[] {
  const units: Unit[] = [];
  const root = doc.root;

  /** Text below a scoring declaration: string correct responses and map keys (§1c). */
  const scoring = (decl: XmlElement): void => {
    if (decl.attributes['base-type'] !== 'string') return;
    for (const c of decl.children) {
      if (c.kind !== 'element') continue;
      if (isQti(c, 'qti-correct-response')) {
        for (const v of c.children) {
          if (v.kind !== 'element' || !isQti(v, 'qti-value')) continue;
          const run = newRun(v, 'scoring', 'readonly');
          v.children.forEach((t, i) => {
            if (t.kind === 'text') addText(run, { node: t, holder: v, child: i }, true);
          });
          if (run.text) units.push({ t: 'run', run });
        }
      } else if (isQti(c, 'qti-mapping')) {
        for (const e of c.children) {
          if (e.kind === 'element' && isQti(e, 'qti-map-entry') && e.attributes['map-key'])
            units.push({ t: 'attr', el: e, name: 'map-key', part: 'scoring', kind: 'readonly' });
        }
      }
    }
  };

  const attributes = (el: XmlElement, part: FindPart): void => {
    for (const name of Object.keys(el.attributes)) {
      if (TEXT_ATTRIBUTES.has(name) && el.attributes[name])
        units.push({ t: 'attr', el, name, part, kind: 'attribute' });
    }
  };

  /** A block: an element whose text is searched apart from the text around it. */
  const block = (el: XmlElement, part: FindPart, preserve: boolean): void => {
    const ctx = { run: newRun(el, part, 'text') };
    const flush = (): void => {
      if (ctx.run.text.trim() !== '') units.push({ t: 'run', run: ctx.run });
      ctx.run = newRun(el, part, 'text');
    };
    inline(el, part, ctx, preserve, flush);
    flush();
  };

  /** The content of `el`, which is the block or transparent inline in it. */
  const inline = (
    el: XmlElement,
    part: FindPart,
    ctx: { run: Run },
    preserve: boolean,
    flush: () => void,
  ): void => {
    attributes(el, part);
    const keep =
      preserve ||
      el.attributes['xml:space'] === 'preserve' ||
      (el.ns === QTI_ASI_NAMESPACE && el.name === 'pre');
    el.children.forEach((c, i) => {
      if (c.kind === 'text') {
        addText(ctx.run, { node: c, holder: el, child: i }, keep);
        return;
      }
      if (c.kind !== 'element') return;
      if (c.ns === MATHML_NAMESPACE || SKIPPED.has(c.name)) {
        flush();
        return;
      }
      if (c.ns === QTI_ASI_NAMESPACE && TRANSPARENT_INLINE.has(c.name)) {
        inline(c, part, ctx, keep, flush);
        return;
      }
      // Anything else ends the run: a block, an interaction, an image, a printed variable.
      flush();
      block(c, partOf(c) ?? part, keep);
    });
  };

  const visit = (el: XmlElement): void => {
    if (el.ns === MATHML_NAMESPACE) return;
    if (isQti(el, 'qti-response-declaration')) {
      scoring(el);
      return;
    }
    if (SKIPPED.has(el.name)) return;
    const part = partOf(el);
    if (part) {
      block(el, part, false);
      return;
    }
    // Outside the searched parts only titles and labels count (item, test, part, section).
    attributes(el, 'title');
    for (const c of el.children) if (c.kind === 'element') visit(c);
  };
  visit(root);
  return units;
}

function context(text: string, s: number, e: number): { before: string; after: string } {
  let b = Math.max(0, s - 40);
  while (b > 0 && b < s && !/\s/.test(text.charAt(b - 1))) b++;
  let a = Math.min(text.length, e + 40);
  while (a < text.length && a > e && !/\s/.test(text.charAt(a))) a--;
  return { before: text.slice(b, s).trimStart(), after: text.slice(e, a).trimEnd() };
}

/** Finds in one document; `href` and `first` are for `findInPackage`. */
export function findInDocument(
  doc: XmlDocument,
  query: string,
  options: FindOptions = {},
  href?: string,
  first = 0,
): FindResult {
  if (query === '') return { matches: [], messages: [] };
  const compiled = compileQuery(query, options);
  if ('message' in compiled) return { matches: [], messages: [compiled.message] };
  const re = compiled.re;
  const paths = buildPaths(doc.root);
  const pathOf = (el: XmlElement): ModelPath => ({
    steps: paths.get(el) ?? ([] as PathStep[]),
  });
  const matches: FindMatch[] = [];
  const each = (text: string, found: (s: number, e: number) => void): void => {
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) {
      if (m[0] === '') {
        re.lastIndex++;
        continue;
      }
      found(m.index, m.index + m[0].length);
    }
  };
  const wanted = (k: FindKind): boolean => !options.kinds || options.kinds.includes(k);
  for (const u of collectUnits(doc)) {
    if (!wanted(u.t === 'attr' ? u.kind : u.run.kind)) continue;
    if (u.t === 'attr') {
      const value = u.el.attributes[u.name] ?? '';
      each(value, (s, e) => {
        const path = pathOf(u.el);
        matches.push({
          index: first + matches.length,
          kind: u.kind,
          ...(href === undefined ? {} : { href }),
          attribute: u.name,
          block: path,
          part: u.part,
          start: { path, child: -1, offset: s },
          end: { path, child: -1, offset: e },
          text: value.slice(s, e),
          ...context(value, s, e),
        });
      });
      continue;
    }
    const run = u.run;
    each(run.text, (s, e) => {
      const a = run.from[s];
      const z = run.to[e - 1];
      const sa = a && run.segments[a.seg];
      const sz = z && run.segments[z.seg];
      if (!a || !z || !sa || !sz) return;
      matches.push({
        index: first + matches.length,
        kind: run.kind,
        ...(href === undefined ? {} : { href }),
        block: pathOf(run.block),
        part: run.part,
        start: { path: pathOf(sa.holder), child: sa.child, offset: a.off },
        end: { path: pathOf(sz.holder), child: sz.child, offset: z.off },
        text: run.text.slice(s, e),
        ...context(run.text, s, e),
      });
    });
  }
  return { matches, messages: [] };
}

/**
 * Finds in the documents of a package, in the order of the map (manifest order). Yields the
 * matches one by one, so a list can fill while the search goes on; `index` counts over all.
 * A bad pattern yields nothing: check it first with `findInDocument` or `compileQuery`.
 */
export function* findInPackage(
  documents: ReadonlyMap<string, XmlDocument>,
  query: string,
  options: FindOptions = {},
): Generator<FindMatch> {
  let next = 0;
  for (const [href, doc] of documents) {
    const { matches } = findInDocument(doc, query, options, href, next);
    next += matches.length;
    yield* matches;
  }
}

/** @internal For `replace.ts`: the text a match covers now, as the reader sees it. */
export function collapse(text: string, preserve: boolean): string {
  return preserve ? text : text.replace(/[ \t\n\r]+/g, ' ');
}
