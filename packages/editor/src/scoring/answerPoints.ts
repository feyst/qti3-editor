import type { XmlElement, XmlNode } from '@qti3-editor/qti-model';
import { elementsOf, fmtNum, qel } from './xmlUtil';
import { isFloat } from './responseDecl';

/**
 * *Points per answer* (scoring.md section 3, kaart.md section 2; ADR 0034): a `qti-mapping` on the
 * response declaration with one `qti-map-entry` per answer that has points (info§5.88, info§7.21).
 * A filled-in field is an entry, an empty field is none; the rule `sum(SCORE, map-response R)` or
 * the template `map_response` follows from the mapping (`ruleKindOf`, ADR 0029 section 2). It is
 * offered for questions whose answers are single identifiers the student picks: multiple choice,
 * dropdown in text, select words, hotspots. Pairs (match, connect, gaps) have pair keys and are not
 * offered here. Each function changes `root` in place (call it on a copy, as `withRoot` gives).
 */

/** One answer of the question: its identifier (the `map-key`) and its own text. */
export interface AnswerOption {
  readonly key: string;
  readonly text: string;
}

const ANSWERS: Readonly<Record<string, string>> = {
  'qti-choice-interaction': 'qti-simple-choice',
  'qti-inline-choice-interaction': 'qti-inline-choice',
  'qti-hottext-interaction': 'qti-hottext',
  'qti-hotspot-interaction': 'qti-hotspot-choice',
};

const textOf = (n: XmlNode): string =>
  n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(textOf).join('') : '';

/** The answers points can be given to, in order; null when the question has no such answers. */
export function answerOptionsOf(interaction: XmlElement): AnswerOption[] | null {
  const name = ANSWERS[interaction.name];
  if (!name) return null;
  const out: AnswerOption[] = [];
  const walk = (el: XmlElement) => {
    for (const c of elementsOf(el)) {
      if (c.name === name) {
        const key = c.attributes['identifier'];
        if (key) out.push({ key, text: textOf(c).replace(/\s+/g, ' ').trim() });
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

/** The points per answer of response `id` (map-key → mapped-value); null without a mapping. */
export function answerPoints(root: XmlElement, id: string): Map<string, string> | null {
  const decl = responseOf(root, id);
  const map = decl ? mappingOf(decl) : undefined;
  if (!map) return null;
  return new Map(
    elementsOf(map)
      .filter((e) => e.name === 'qti-map-entry')
      .map((e) => [e.attributes['map-key'] ?? '', e.attributes['mapped-value'] ?? '']),
  );
}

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
  const key = elementsOf(decl)
    .filter((c) => c.name === 'qti-correct-response')
    .flatMap((c) => elementsOf(c))
    .map((v) => textOf(v).trim());
  const map = qel(
    'qti-mapping',
    { 'default-value': '0' },
    options.map((o) => entry(o.key, key.includes(o.key) ? fmtNum(points) : '0')),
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
  const others = map.children.filter(
    (c) => !(c.kind === 'element' && c.name === 'qti-map-entry' && c.attributes['map-key'] === key),
  );
  const at = map.children.findIndex(
    (c) => c.kind === 'element' && c.name === 'qti-map-entry' && c.attributes['map-key'] === key,
  );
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
