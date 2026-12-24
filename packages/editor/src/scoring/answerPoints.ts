import type { XmlElement, XmlNode } from '@qti3-editor/qti-model';
import { elementsOf, fmtNum, qel } from './xmlUtil';
import { isFloat } from './responseDecl';

/**
 * *Points per answer* (scoring.md section 3, kaart.md section 2; ADR 0034): a `qti-mapping` on the
 * response declaration with one `qti-map-entry` per answer that has points (info§5.88, info§7.21).
 * A filled-in field is an entry, an empty field is none; the rule `sum(SCORE, map-response R)` or
 * the template `map_response` follows from the mapping (`ruleKindOf`, ADR 0029 section 2). It is
 * offered for questions whose answers the student picks: multiple choice, dropdown in text, select
 * words, hotspots; and for pairs (lead 2026-12-12, kaart.md section 2, the same gesture): match and
 * gap match (`directedPair`, "source target", info§5.88 map-key) and associate (`pair`, unordered).
 * Each function changes `root` in place (call it on a copy, as `withRoot` gives).
 */

/**
 * One answer of the question: its `map-key` and its own text. A pair also has the text of its
 * second half (`to`), or, for a gap, the number of the gap in the text (`gap`, from 1).
 */
export interface AnswerOption {
  readonly key: string;
  readonly text: string;
  readonly to?: string;
  readonly gap?: number;
  /**
   * An answer without text of its own, by what it is and its number from 1: an area on a picture
   * (`qti-hotspot-choice`, `qti-associable-hotspot` without `hotspot-label`) or a picture to drag
   * (`qti-gap-img` without `alt`). The shell names it ("Area 2"); `to` is then empty for the second half.
   */
  readonly unnamed?: Unnamed;
  readonly toUnnamed?: Unnamed;
}

export interface Unnamed {
  readonly kind: 'area' | 'picture';
  readonly n: number;
}

const ANSWERS: Readonly<Record<string, string>> = {
  'qti-choice-interaction': 'qti-simple-choice',
  'qti-inline-choice-interaction': 'qti-inline-choice',
  'qti-hottext-interaction': 'qti-hottext',
  'qti-hotspot-interaction': 'qti-hotspot-choice',
};

/** The words of an answer: what the feedback inside it says (`qti-feedback-inline`) is not part of it. */
const textOf = (n: XmlNode): string =>
  n.kind === 'text'
    ? n.value
    : n.kind === 'element' && n.name !== 'qti-feedback-inline'
      ? n.children.map(textOf).join('')
      : '';

const clean = (el: XmlElement): string => textOf(el).replace(/\s+/g, ' ').trim();

/** Elements named `names`, in document order, anywhere under `el`. */
function deep(el: XmlElement, names: readonly string[]): XmlElement[] {
  const out: XmlElement[] = [];
  const walk = (e: XmlElement) => {
    for (const c of elementsOf(e)) {
      if (names.includes(c.name)) out.push(c);
      else walk(c);
    }
  };
  walk(el);
  return out;
}

/** An area on a picture: its `hotspot-label`, else unnamed with its number. */
const area = (el: XmlElement, i: number): { text: string; unnamed?: Unnamed } => {
  const label = (el.attributes['hotspot-label'] ?? '').trim();
  return label ? { text: label } : { text: '', unnamed: { kind: 'area', n: i + 1 } };
};

/** A piece to drag onto a picture: its text, the `alt` of its picture, else unnamed. */
const piece = (el: XmlElement, i: number): { text: string; unnamed?: Unnamed } => {
  const text = clean(el);
  if (text) return { text };
  const alt = (deep(el, ['img'])[0] ?? el).attributes['alt']?.trim() ?? '';
  return alt ? { text: alt } : { text: '', unnamed: { kind: 'picture', n: i + 1 } };
};

/** The pairs of a match, gap match or associate question; null for any other question. */
function pairsOf(interaction: XmlElement): AnswerOption[] | null {
  const id = (e: XmlElement) => e.attributes['identifier'] ?? '';
  if (interaction.name === 'qti-graphic-gap-match-interaction') {
    const pieces = elementsOf(interaction).filter(
      (c) => c.name === 'qti-gap-text' || c.name === 'qti-gap-img',
    );
    const areas = elementsOf(interaction).filter((c) => c.name === 'qti-associable-hotspot');
    return pieces.flatMap((p, i) => {
      const from = piece(p, i);
      return areas.map((a, j) => {
        const to = area(a, j);
        return {
          key: `${id(p)} ${id(a)}`,
          text: from.text,
          to: to.text,
          ...(from.unnamed ? { unnamed: from.unnamed } : {}),
          ...(to.unnamed ? { toUnnamed: to.unnamed } : {}),
        };
      });
    });
  }
  if (interaction.name === 'qti-graphic-associate-interaction') {
    const areas = elementsOf(interaction).filter((c) => c.name === 'qti-associable-hotspot');
    return areas.flatMap((a, i) =>
      areas.slice(i + 1).map((b, k) => {
        const from = area(a, i);
        const to = area(b, i + 1 + k);
        return {
          key: [id(a), id(b)].sort().join(' '),
          text: from.text,
          to: to.text,
          ...(from.unnamed ? { unnamed: from.unnamed } : {}),
          ...(to.unnamed ? { toUnnamed: to.unnamed } : {}),
        };
      }),
    );
  }
  if (interaction.name === 'qti-match-interaction') {
    const sets = elementsOf(interaction).filter((c) => c.name === 'qti-simple-match-set');
    const [from = [], to = []] = sets.map((set) =>
      elementsOf(set).filter((c) => c.name === 'qti-simple-associable-choice'),
    );
    return from.flatMap((a) =>
      to.map((b) => ({ key: `${id(a)} ${id(b)}`, text: clean(a), to: clean(b) })),
    );
  }
  if (interaction.name === 'qti-gap-match-interaction') {
    const words = elementsOf(interaction).filter(
      (c) => c.name === 'qti-gap-text' || c.name === 'qti-gap-img',
    );
    const gaps = deep(interaction, ['qti-gap']);
    return words.flatMap((w) =>
      gaps.map((g, i) => ({ key: `${id(w)} ${id(g)}`, text: clean(w), gap: i + 1 })),
    );
  }
  if (interaction.name === 'qti-associate-interaction') {
    const all = elementsOf(interaction).filter((c) => c.name === 'qti-simple-associable-choice');
    return all.flatMap((a, i) =>
      all
        .slice(i + 1)
        .map((b) => ({ key: [id(a), id(b)].sort().join(' '), text: clean(a), to: clean(b) })),
    );
  }
  return null;
}

/**
 * A `map-key` as the editor compares it: one space between the halves, and for an unordered pair
 * (`pair`, info§4.5 base-type) the halves sorted, so "B A" and "A B" are the same answer.
 */
const norm = (key: string, unordered: boolean): string => {
  const parts = key.trim().split(/\s+/);
  return (unordered ? parts.sort() : parts).join(' ');
};
const unorderedOf = (decl: XmlElement): boolean => decl.attributes['base-type'] === 'pair';

/** The answers points can be given to, in order; null when the question has no such answers. */
export function answerOptionsOf(interaction: XmlElement): AnswerOption[] | null {
  const pairs = pairsOf(interaction);
  if (pairs) return pairs.filter((p) => !p.key.startsWith(' ') && !p.key.endsWith(' '));
  const name = ANSWERS[interaction.name];
  if (!name) return null;
  const out: AnswerOption[] = [];
  const walk = (el: XmlElement) => {
    for (const c of elementsOf(el)) {
      if (c.name === name) {
        const key = c.attributes['identifier'];
        if (key && name === 'qti-hotspot-choice') out.push({ key, ...area(c, out.length) });
        else if (key) out.push({ key, text: textOf(c).replace(/\s+/g, ' ').trim() });
      } else walk(c);
    }
  };
  walk(interaction);
  return out;
}

const responseOf = (root: XmlElement, id: string): XmlElement | undefined =>
  elementsOf(root).find(
    (d) => d.name === 'qti-response-declaration' && d.attributes['identifier'] === id,
  );
const mappingOf = (decl: XmlElement): XmlElement | undefined =>
  elementsOf(decl).find((c) => c.name === 'qti-mapping');

/**
 * The points per answer of response `id` (map-key → mapped-value); null without a mapping. The
 * keys are compared as {@link norm} writes them; look one up with {@link pointsFor}.
 */
export function answerPoints(root: XmlElement, id: string): Map<string, string> | null {
  const decl = responseOf(root, id);
  const map = decl ? mappingOf(decl) : undefined;
  if (!decl || !map) return null;
  const unordered = unorderedOf(decl);
  return new Map(
    elementsOf(map)
      .filter((e) => e.name === 'qti-map-entry')
      .map((e) => [
        norm(e.attributes['map-key'] ?? '', unordered),
        e.attributes['mapped-value'] ?? '',
      ]),
  );
}

/**
 * The lowest score the points per answer allow when nothing stops it at 0: the sum of the negative
 * entries for a list, the lowest entry for one answer. Null when it cannot go below 0 or when the
 * question has a lower bound of its own ("Total at least").
 */
export function lowestPossible(root: XmlElement, id: string): number | null {
  const decl = responseOf(root, id);
  const map = decl ? mappingOf(decl) : undefined;
  if (!decl || !map) return null;
  if ((map.attributes['lower-bound'] ?? '').trim() !== '') return null;
  const values = elementsOf(map)
    .filter((e) => e.name === 'qti-map-entry')
    .map((e) => Number.parseFloat(e.attributes['mapped-value'] ?? ''))
    .filter((n) => Number.isFinite(n) && n < 0);
  if (values.length === 0) return null;
  const low =
    decl.attributes['cardinality'] === 'single'
      ? Math.min(...values)
      : values.reduce((a, b) => a + b, 0);
  return low < 0 ? low : null;
}

/** The points of one answer in {@link answerPoints}; '' when it has no entry. */
export const pointsFor = (points: ReadonlyMap<string, string>, key: string): string =>
  points.get(norm(key, false)) ?? points.get(norm(key, true)) ?? '';

const entry = (key: string, value: string): XmlElement =>
  qel('qti-map-entry', { 'map-key': key, 'mapped-value': value });

/**
 * Switches response `id` to points per answer: each answer of its key (`qti-correct-response`)
 * gets `points`, every other answer 0, so the right answer gives what it gave. A list question
 * now gives points for each right answer picked, not only for all of them. False when nothing
 * changed: no declaration, no answers, or a mapping that is there already.
 */
export function startAnswerPoints(
  root: XmlElement,
  id: string,
  options: readonly AnswerOption[],
  points: number,
): boolean {
  const decl = responseOf(root, id);
  if (!decl || options.length === 0 || mappingOf(decl)) return false;
  const unordered = unorderedOf(decl);
  const key = elementsOf(decl)
    .filter((c) => c.name === 'qti-correct-response')
    .flatMap((c) => elementsOf(c))
    .map((v) => norm(textOf(v), unordered));
  const map = qel(
    'qti-mapping',
    { 'default-value': '0' },
    options.map((o) => entry(o.key, key.includes(norm(o.key, unordered)) ? fmtNum(points) : '0')),
  );
  // XSD order: qti-default-value?, qti-correct-response?, qti-mapping?, qti-area-mapping?
  const at = decl.children.findIndex(
    (c) =>
      c.kind === 'element' && c.name !== 'qti-default-value' && c.name !== 'qti-correct-response',
  );
  const children = [...decl.children];
  children.splice(at < 0 ? children.length : at, 0, map);
  decl.children = children;
  return true;
}

/**
 * Sets the points of one answer: a number is its entry, '' takes the entry away. The mapping needs
 * at least one entry (XSD `qti-map-entry+`), so the last one stays, with 0. False when the value is
 * not a number or there is no mapping.
 */
export function setAnswerPoint(root: XmlElement, id: string, key: string, value: string): boolean {
  const decl = responseOf(root, id);
  const map = decl ? mappingOf(decl) : undefined;
  if (!map) return false;
  const v = value.trim();
  if (v !== '' && !isFloat(v)) return false;
  const unordered = decl ? unorderedOf(decl) : false;
  const mine = (c: XmlNode): boolean =>
    c.kind === 'element' &&
    c.name === 'qti-map-entry' &&
    norm(c.attributes['map-key'] ?? '', unordered) === norm(key, unordered);
  const others = map.children.filter((c) => !mine(c));
  const at = map.children.findIndex(mine);
  const keep = others.some((c) => c.kind === 'element' && c.name === 'qti-map-entry');
  if (v === '' && keep) {
    map.children = others;
    return true;
  }
  const next = entry(key, v === '' ? '0' : fmtNum(Number(v)));
  const children = [...others];
  children.splice(at < 0 ? children.length : at, 0, next);
  map.children = children;
  return true;
}

/** Back to right or wrong: the mapping goes; the key stays. False when there was none. */
export function stopAnswerPoints(root: XmlElement, id: string): boolean {
  const decl = responseOf(root, id);
  const map = decl ? mappingOf(decl) : undefined;
  if (!decl || !map) return false;
  decl.children = decl.children.filter((c) => c !== map);
  return true;
}
