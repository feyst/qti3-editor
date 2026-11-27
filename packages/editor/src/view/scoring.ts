import { createElement, rp, text, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { elementsOf } from './interactions/model';

/**
 * The scoring of the item follows its interactions (ADR 0029): one question gets the standard
 * template, several questions get one recognisable response processing, an item nobody scores by
 * machine gets `external-scored`. Own response processing is never touched.
 *
 * This module only works on the child list of `qti-assessment-item` (the part `writeItem` writes);
 * it is called after the declarations are in step. It writes only when the interactions or their
 * response declarations differ from the item that was opened, so opening and saving an item the
 * author did not change leaves its scoring byte for byte as it was.
 */

export type ScoringForm = 'none' | 'template' | 'standard' | 'custom' | 'external';

export interface ScoringInfo {
  form: ScoringForm;
  /** The maximum score is known (otherwise the UI says "maximum unknown"). */
  maxKnown: boolean;
  /** i18n keys of what changed in this write (`editor.scoring.notice.*`). */
  notices: string[];
  /** Response identifiers of interactions that no rule of a custom response processing mentions. */
  unreferenced: string[];
}

export interface ScoredInteraction {
  id: string;
  xml: XmlElement;
}

const RULE_SCORE = 'SCORE';
const TEMPLATES = ['match_correct', 'map_response', 'map_response_point'] as const;
type TemplateName = (typeof TEMPLATES)[number];

/** Interactions a person scores: no rule, no key. */
const EXTERNAL = new Set([
  'qti-extended-text-interaction',
  'qti-drawing-interaction',
  'qti-upload-interaction',
]);

// ---- XML helpers --------------------------------------------------------------------------------

const isEl = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' && (name === undefined || n.name === name);

const q = (name: string, attrs: Record<string, string> = {}, kids: XmlNode[] = []): XmlElement =>
  createElement(name as 'qti-value', attrs as never, kids as never);

const textNode = (v: string): XmlNode => text(v);

/** A structural signature: names, sorted attributes and children; blanks and comments ignored. */
function sig(n: XmlNode): string {
  if (n.kind === 'text') return n.value.trim() === '' ? '' : JSON.stringify(n.value.trim());
  if (n.kind !== 'element') return '';
  const attrs = Object.entries(n.attributes)
    .filter((e): e is [string, string] => e[1] !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join(' ');
  return `<${n.name} ${attrs}>${n.children.map(sig).join('')}</>`;
}

const meaningful = (el: XmlElement): XmlNode[] =>
  el.children.filter((c) => c.kind === 'element' || (c.kind === 'text' && c.value.trim() !== ''));

const variable = (id: string) => q('qti-variable', { identifier: id });
const float = (v: string) => q('qti-base-value', { 'base-type': 'float' }, [textNode(v)]);
const setScore = (value: XmlElement) =>
  q('qti-set-outcome-value', { identifier: RULE_SCORE }, [value]);
const sumScore = (term: XmlElement) => setScore(q('qti-sum', {}, [variable(RULE_SCORE), term]));

const zeroing = () => setScore(float('0'));
const condition = (test: XmlElement, action: XmlElement) =>
  q('qti-response-condition', {}, [q('qti-response-if', {}, [test, action])]);

export type RuleKind = 'area' | 'mapping' | 'correct';

function rule(kind: RuleKind, id: string): XmlElement {
  if (kind === 'correct') {
    return condition(
      q('qti-match', {}, [variable(id), q('qti-correct', { identifier: id })]),
      sumScore(float('1')),
    );
  }
  const map = kind === 'area' ? 'qti-map-response-point' : 'qti-map-response';
  return condition(
    q('qti-not', {}, [q('qti-is-null', {}, [variable(id)])]),
    sumScore(q(map, { identifier: id })),
  );
}

// ---- reading the declarations -------------------------------------------------------------------

const responseDecl = (children: readonly XmlNode[], id: string): XmlElement | undefined =>
  children.find(
    (c): c is XmlElement =>
      isEl(c, 'qti-response-declaration') && c.attributes['identifier'] === id,
  );

const outcomeDecl = (children: readonly XmlNode[], id: string): XmlElement | undefined =>
  children.find(
    (c): c is XmlElement => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === id,
  );

/** The rule an interaction's declaration asks for (ADR 0029 section 2), or `null` without a key. */
export function ruleKindOf(decl: XmlElement | undefined): RuleKind | null {
  if (!decl) return null;
  if (decl.attributes['base-type'] === 'point' && elementsOf(decl, 'qti-area-mapping').length > 0)
    return 'area';
  if (elementsOf(decl, 'qti-mapping').length > 0) return 'mapping';
  const correct = elementsOf(decl, 'qti-correct-response')[0];
  if (correct && elementsOf(correct, 'qti-value').length > 0) return 'correct';
  return null;
}

const num = (v: string | undefined, fallback = 0): number => {
  const n = Number(v);
  return v !== undefined && Number.isFinite(n) ? n : fallback;
};

/**
 * The highest score of one response (ADR 0029 section 3); `null` when it has no upper limit or
 * cannot be computed (a positive default value without `upper-bound`).
 */
export function maxOf(
  kind: RuleKind | 'range',
  decl: XmlElement | undefined,
  interaction: XmlElement,
): number | null {
  if (kind === 'correct' || kind === 'range') return 1;
  const mapping = decl
    ? (elementsOf(decl, kind === 'area' ? 'qti-area-mapping' : 'qti-mapping')[0] ?? null)
    : null;
  if (!mapping) return 1;
  const entries = elementsOf(mapping, kind === 'area' ? 'qti-area-map-entry' : 'qti-map-entry').map(
    (e) => num(e.attributes['mapped-value']),
  );
  const defaultValue = num(mapping.attributes['default-value']);
  const upper = mapping.attributes['upper-bound'];
  if (upper !== undefined && Number.isFinite(Number(upper))) return Number(upper);
  if (defaultValue > 0) return null;
  const cardinality = decl?.attributes['cardinality'];
  if (cardinality !== 'multiple' && cardinality !== 'ordered')
    return Math.max(0, defaultValue, ...entries);
  const limit = num(
    interaction.attributes['max-choices'] ?? interaction.attributes['max-associations'],
    0,
  );
  const positive = entries.filter((v) => v > 0).sort((a, b) => b - a);
  return (limit > 0 ? positive.slice(0, limit) : positive).reduce((a, b) => a + b, 0);
}

// ---- recognising the response processing --------------------------------------------------------

type Known = { kind: RuleKind | 'range'; id: string; element: XmlElement };

interface Recognised {
  form: 'none' | 'template' | 'standard' | 'custom';
  template?: TemplateName;
  rules: Known[];
  /** Feedback conditions after the scoring rules (kept as they are). */
  tail: XmlNode[];
}

const templateOf = (rpEl: XmlElement): TemplateName | null => {
  const uri = rpEl.attributes['template'];
  if (uri === undefined || meaningful(rpEl).length > 0) return null;
  return TEMPLATES.find((t) => uri === `${rp.RPTEMPLATE_BASE}${t}.xml`) ?? null;
};

const mentionsScore = (n: XmlNode): boolean =>
  n.kind === 'element' &&
  ((n.name === 'qti-set-outcome-value' && n.attributes['identifier'] === RULE_SCORE) ||
    n.children.some(mentionsScore));

function knownRule(el: XmlElement, ids: readonly string[]): Known | null {
  const s = sig(el);
  for (const id of ids) {
    for (const kind of ['correct', 'mapping', 'area'] as const) {
      if (sig(rule(kind, id)) === s) return { kind, id, element: el };
    }
  }
  // The range rule (slider): and(gte(R, lo), lte(R, hi)) adds 1; kept as it is.
  const ifs = el.name === 'qti-response-condition' ? meaningful(el) : [];
  const first = ifs[0];
  if (ifs.length === 1 && first && isEl(first, 'qti-response-if')) {
    const [test, action] = meaningful(first);
    if (test && isEl(test, 'qti-and')) {
      const [gte, lte] = meaningful(test);
      const id =
        gte && isEl(gte)
          ? (meaningful(gte)[0] as XmlElement | undefined)?.attributes['identifier']
          : undefined;
      if (
        id !== undefined &&
        ids.includes(id) &&
        gte &&
        lte &&
        isEl(gte, 'qti-gte') &&
        isEl(lte, 'qti-lte') &&
        action &&
        sig(action) === sig(sumScore(float('1'))) &&
        (meaningful(lte)[0] as XmlElement | undefined)?.attributes['identifier'] === id
      )
        return { kind: 'range', id, element: el };
    }
  }
  return null;
}

/** What the response processing is, against the response identifiers of the item. */
export function recognise(children: readonly XmlNode[], ids: readonly string[]): Recognised {
  const rpEl = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
  if (!rpEl) return { form: 'none', rules: [], tail: [] };
  if (rpEl.attributes['template'] !== undefined) {
    const template = templateOf(rpEl);
    return template
      ? { form: 'template', template, rules: [], tail: [] }
      : { form: 'custom', rules: [], tail: [] };
  }
  const parts = meaningful(rpEl);
  const [first, ...rest] = parts;
  if (!first || sig(first) !== sig(zeroing())) return { form: 'custom', rules: [], tail: [] };
  const rules: Known[] = [];
  const tail: XmlNode[] = [];
  const seen = new Set<string>();
  for (const part of rest) {
    if (!isEl(part)) return { form: 'custom', rules: [], tail: [] };
    const known = tail.length === 0 ? knownRule(part, ids) : null;
    if (known) {
      if (seen.has(known.id)) return { form: 'custom', rules: [], tail: [] };
      seen.add(known.id);
      rules.push(known);
    } else if (part.name === 'qti-response-condition' && !mentionsScore(part)) tail.push(part);
    else return { form: 'custom', rules: [], tail: [] };
  }
  return { form: 'standard', rules, tail };
}

// ---- writing ------------------------------------------------------------------------------------

const ORDER = [
  'qti-context-declaration',
  'qti-response-declaration',
  'qti-outcome-declaration',
  'qti-template-declaration',
  'qti-template-processing',
  'qti-assessment-stimulus-ref',
  'qti-companion-materials-info',
  'qti-stylesheet',
  'qti-catalog-info',
  'qti-item-body',
  'qti-response-processing',
  'qti-modal-feedback',
];

function insertInOrder(children: XmlNode[], el: XmlElement): void {
  const rank = ORDER.indexOf(el.name);
  let at = 0;
  children.forEach((c, i) => {
    if (isEl(c) && ORDER.indexOf(c.name) <= rank) at = i + 1;
  });
  children.splice(at, 0, el);
}

function outcome(
  id: string,
  attrs: Record<string, string>,
  defaultValue: string | null,
): XmlElement {
  return q(
    'qti-outcome-declaration',
    { identifier: id, cardinality: 'single', 'base-type': 'float', ...attrs },
    defaultValue === null
      ? []
      : [q('qti-default-value', {}, [q('qti-value', {}, [textNode(defaultValue)])])],
  );
}

/** Sets or removes an attribute of the outcome declaration `id`, creating it when it is missing. */
function putOutcome(
  children: XmlNode[],
  id: string,
  edit: (decl: XmlElement) => XmlElement,
  fresh: () => XmlElement,
): void {
  const at = children.findIndex(
    (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === id,
  );
  if (at < 0) {
    insertInOrder(children, edit(fresh()));
    return;
  }
  const decl = children[at];
  if (decl && isEl(decl)) children[at] = edit(decl);
}

const withAttr = (el: XmlElement, name: string, value: string | null): XmlElement => {
  const attributes = { ...el.attributes };
  if (value === null) Reflect.deleteProperty(attributes, name);
  else attributes[name] = value;
  return { ...el, attributes };
};

const withDefault = (el: XmlElement, value: string | null): XmlElement => {
  const rest = el.children.filter((c) => !isEl(c, 'qti-default-value'));
  return {
    ...el,
    children:
      value === null
        ? rest
        : [q('qti-default-value', {}, [q('qti-value', {}, [textNode(value)])]), ...rest],
  };
};

function setRp(children: XmlNode[], next: XmlElement | null): void {
  const at = children.findIndex((c) => isEl(c, 'qti-response-processing'));
  if (next === null) {
    if (at >= 0) children.splice(at, 1);
  } else if (at >= 0) children[at] = next;
  else insertInOrder(children, next);
}

const fmt = (n: number): string => String(Math.round(n * 1e6) / 1e6);

export interface SyncOptions {
  adaptive: boolean;
  interactions: readonly ScoredInteraction[];
  /** Response identifiers of the interactions of the opened item (rules of removed ones are dropped). */
  previousIds?: readonly string[];
  /** The interactions or their response declarations differ from the opened item. */
  changed: boolean;
}

/** The scoring form of the item as it stands. */
export function formOf(children: readonly XmlNode[], ids: readonly string[]): ScoringForm {
  const known = recognise(children, ids);
  if (known.form === 'custom') return 'custom';
  if (known.form === 'none') {
    return outcomeDecl(children, RULE_SCORE)?.attributes['external-scored'] ? 'external' : 'none';
  }
  return known.form;
}

/**
 * Brings the response processing and the score declarations in step with the interactions. Works
 * on `children` in place. Never touches an adaptive item or a response processing it does not
 * recognise (ADR 0029 section 4).
 */
export function syncScoring(children: XmlNode[], options: SyncOptions): ScoringInfo {
  const { interactions } = options;
  const ids = interactions.map((i) => i.id);
  const before = recognise(children, [...new Set([...ids, ...(options.previousIds ?? [])])]);
  const info: ScoringInfo = { form: 'none', maxKnown: true, notices: [], unreferenced: [] };
  const finish = (): ScoringInfo => {
    info.form = formOf(children, ids);
    const scoreDecl = outcomeDecl(children, RULE_SCORE);
    info.maxKnown =
      info.form === 'standard'
        ? outcomeDecl(children, 'MAXSCORE') !== undefined
        : info.form === 'external'
          ? scoreDecl?.attributes['normal-maximum'] !== undefined
          : true;
    if (info.form === 'custom') {
      const rpEl = children.find((c): c is XmlElement => isEl(c, 'qti-response-processing'));
      const body = rpEl ? JSON.stringify(rpEl) : '';
      info.unreferenced = ids.filter(
        (id) => !body.includes(`"identifier":"${id}"`) && responseDecl(children, id) !== undefined,
      );
    }
    return info;
  };

  if (options.adaptive || before.form === 'custom' || !options.changed) return finish();

  const external = interactions.filter((i) => EXTERNAL.has(i.xml.name));
  const automatic = interactions.filter((i) => !EXTERNAL.has(i.xml.name));
  const keptRange = new Map(before.rules.filter((r) => r.kind === 'range').map((r) => [r.id, r]));
  const planned = automatic.flatMap((i): { i: ScoredInteraction; kind: RuleKind | 'range' }[] => {
    const range = keptRange.get(i.id);
    if (range) return [{ i, kind: 'range' }];
    const kind = ruleKindOf(responseDecl(children, i.id));
    return kind ? [{ i, kind }] : [];
  });

  // ---- external scoring (section 5) ----
  const scoreBefore = outcomeDecl(children, RULE_SCORE);
  const externalBefore = scoreBefore?.attributes['external-scored'] !== undefined;
  const splitBefore = children.filter(
    (c): c is XmlElement =>
      isEl(c, 'qti-outcome-declaration') &&
      (c.attributes['identifier'] ?? '').startsWith('SCORE_') &&
      c.attributes['external-scored'] !== undefined,
  );
  const onlyExternal = external.length > 0 && planned.length === 0 && automatic.length === 0;
  const mixed = external.length > 0 && !onlyExternal;
  // Outcomes `SCORE_<rid>` of questions that are gone, or that are scored with SCORE again.
  const wanted = new Map<string, string>();
  if (mixed) {
    const taken = new Set(
      children
        .filter((c): c is XmlElement => isEl(c, 'qti-outcome-declaration'))
        .map((c) => c.attributes['identifier'] ?? ''),
    );
    for (const e of external) {
      const existing = splitBefore.find((o) => o.attributes['identifier'] === `SCORE_${e.id}`);
      let name = `SCORE_${e.id}`;
      if (!existing) {
        for (let n = 2; taken.has(name); n += 1) name = `SCORE_${e.id}_${String(n)}`;
        taken.add(name);
      }
      wanted.set(e.id, name);
    }
  }
  for (const old of splitBefore) {
    const name = old.attributes['identifier'] ?? '';
    if ([...wanted.values()].includes(name)) continue;
    const at = children.indexOf(old);
    if (at >= 0) children.splice(at, 1);
  }
  for (const name of wanted.values()) {
    putOutcome(
      children,
      name,
      (d) => withAttr(withAttr(d, 'external-scored', 'human'), 'normal-maximum', '1'),
      () => outcome(name, {}, null),
    );
  }
  // The first automatically scored question moves `external-scored` from SCORE to SCORE_<rid>.
  if (mixed && externalBefore) info.notices.push('editor.scoring.notice.externalMoved');
  // The last one gone: the SCORE_<rid> outcomes go back into SCORE.
  if (onlyExternal && splitBefore.length > 0)
    info.notices.push('editor.scoring.notice.externalMerged');

  if (onlyExternal) {
    const total = fmt(external.length);
    putOutcome(
      children,
      RULE_SCORE,
      (d) =>
        withDefault(
          withAttr(withAttr(d, 'external-scored', 'human'), 'normal-maximum', total),
          null,
        ),
      () => outcome(RULE_SCORE, {}, null),
    );
    putOutcome(
      children,
      'MAXSCORE',
      (d) => withDefault(d, total),
      () => outcome('MAXSCORE', {}, total),
    );
    // Feedback rules after the scoring stay where they are; without any, no response processing.
    if (before.tail.length === 0) setRp(children, null);
    return finish();
  }

  // ---- automatic scoring ----
  const single =
    interactions.length === 1 &&
    interactions[0]?.id === 'RESPONSE' &&
    external.length === 0 &&
    before.tail.length === 0 &&
    planned.every((p) => p.kind !== 'range');

  if (interactions.length === 0) {
    if (before.form === 'standard' || before.form === 'template') setRp(children, null);
    return finish();
  }

  const ensureScore = (edit: (d: XmlElement) => XmlElement) => {
    putOutcome(children, RULE_SCORE, edit, () => outcome(RULE_SCORE, {}, '0'));
  };

  if (single) {
    const kind = planned[0]?.kind as RuleKind | undefined;
    const name: TemplateName =
      kind === 'area'
        ? 'map_response_point'
        : kind === 'mapping'
          ? 'map_response'
          : 'match_correct';
    if (before.form === 'standard') info.notices.push('editor.scoring.notice.standardToTemplate');
    setRp(children, q('qti-response-processing', { template: `${rp.RPTEMPLATE_BASE}${name}.xml` }));
    // The response processing sets SCORE: never `external-scored` on it; its default stays.
    ensureScore((d) => withAttr(d, 'external-scored', null));
    return finish();
  }

  // The standard form: zeroing, one rule per keyed response in document order, then feedback.
  const rules = planned.map((p) => {
    const kept = keptRange.get(p.i.id);
    return kept && p.kind === 'range' ? kept.element : rule(p.kind as RuleKind, p.i.id);
  });
  if (rules.length === 0 && before.tail.length === 0) {
    if (before.form === 'standard' || before.form === 'template') setRp(children, null);
    ensureMaxScoreOff(children);
    return finish();
  }
  if (before.form === 'template') info.notices.push('editor.scoring.notice.templateToStandard');
  setRp(children, q('qti-response-processing', {}, [zeroing(), ...rules, ...before.tail]));

  const sizes = planned.map((p) => maxOf(p.kind, responseDecl(children, p.i.id), p.i.xml));
  const numbers = sizes.filter((s): s is number => s !== null);
  const total = numbers.length === sizes.length ? fmt(numbers.reduce((a, b) => a + b, 0)) : null;
  ensureScore((d) => {
    let next = withAttr(d, 'external-scored', null);
    next = elementsOf(next, 'qti-default-value').length > 0 ? next : withDefault(next, '0');
    return withAttr(next, 'normal-maximum', total);
  });
  if (total === null) ensureMaxScoreOff(children);
  else
    putOutcome(
      children,
      'MAXSCORE',
      (d) => withDefault(d, total),
      () => outcome('MAXSCORE', {}, total),
    );
  return finish();
}

function ensureMaxScoreOff(children: XmlNode[]): void {
  const at = children.findIndex(
    (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === 'MAXSCORE',
  );
  if (at >= 0) children.splice(at, 1);
  const score = outcomeDecl(children, RULE_SCORE);
  if (score?.attributes['normal-maximum'] !== undefined) {
    const i = children.indexOf(score);
    children[i] = withAttr(score, 'normal-maximum', null);
  }
}
