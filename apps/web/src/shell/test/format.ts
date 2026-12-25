import { exprFromXml, printFormula, sayExpr, testOutline } from '@qti3-editor/editor';
import { appTr } from '../scoring/model';
import {
  getAttribute,
  isElement,
  type rp,
  type XmlElement,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import { tt, type TestTextKey } from './texts';

type Row = testOutline.OutlineRow;

export const kindText = (kind: testOutline.OutlineRowKind): string =>
  tt(`kind.${kind}` as TestTextKey);

/** A title that starts with its kind is enough: "Section A" stays, not "Section Section A". */
const saysKind = (kind: testOutline.OutlineRowKind, title: string): boolean =>
  title.toLowerCase().startsWith(`${kindText(kind).toLowerCase()} `);

/** "Section Fractions": an element by its kind and its title. */
export const namedText = (kind: testOutline.OutlineRowKind, title: string): string =>
  saysKind(kind, title) ? title : tt('rowLabel', { kind: kindText(kind), title });

/** "from section Section A", or "default". */
export function sourceText(setting: testOutline.EffectiveSetting): string {
  if (!setting.source) return tt('fromDefault');
  if (setting.own) return tt('setHere');
  return tt(`from.${setting.source.kind}` as TestTextKey, { title: setting.source.title });
}

export function valueText(attr: testOutline.SessionAttr, value: string): string {
  if (attr === 'max-attempts') return value === '0' ? tt('attempts.unlimited') : value;
  return parseXsBoolean(value) === true ? tt('value.true') : tt('value.false');
}

/** Seconds as minutes, without trailing zeros. */
export const minutes = (seconds: string): string =>
  String(Math.round((Number(seconds) / 60) * 100) / 100);

/** The Selection and order column. */
export function selectionText(row: Row, itemsInTest: number): string {
  if (row.kind === 'test') return tt('sel.items', { count: itemsInTest });
  if (row.part) {
    return [
      tt(row.part.navigation === 'nonlinear' ? 'sel.nonlinear' : 'sel.linear'),
      tt(row.part.submission === 'simultaneous' ? 'sel.simultaneous' : 'sel.individual'),
    ].join(', ');
  }
  if (row.section) {
    const s = row.section;
    if (s.adaptive)
      return [tt('sel.adaptive'), s.visible ? '' : tt('sel.invisible')].filter(Boolean).join(', ');
    return [
      s.select !== null
        ? tt('sel.choose', { select: s.select, count: s.children })
        : tt('sel.children', { count: s.children }),
      s.withReplacement ? tt('sel.withReplacement') : '',
      s.shuffle ? tt('sel.shuffled') : '',
      s.visible ? '' : tt('sel.invisible'),
    ]
      .filter(Boolean)
      .join(', ');
  }
  if (row.itemRef) {
    return [
      row.itemRef.required ? tt('sel.required') : '',
      row.itemRef.fixed ? tt('sel.fixed') : '',
      row.itemRef.category,
    ]
      .filter(Boolean)
      .join(', ');
  }
  return '';
}

export function timeText(time: Row['time']): string {
  return [
    time['max-time'] !== undefined ? tt('time.max', { minutes: minutes(time['max-time']) }) : '',
    time['min-time'] !== undefined ? tt('time.min', { minutes: minutes(time['min-time']) }) : '',
    parseXsBoolean(time['allow-late-submission']) === true ? tt('time.late') : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** One line per setting for *Show settings*: "Attempts: 2 (from section Section A)". */
export function settingLines(row: Row): string[] {
  return row.settings.map((s) =>
    tt('settingLine', {
      name: tt(`setting.${s.attr}` as TestTextKey),
      value: valueText(s.attr, s.value),
      source: sourceText(s),
    }),
  );
}

type TestDocument = testOutline.TestDocument;
type ItemTitle = (href: string) => string | undefined;

/** How a value the rule reads is called: "the score of Section A" for a section score. */
export function outcomeLabel(
  doc: TestDocument,
  itemTitle?: ItemTitle,
): (outcome: string) => string {
  const sources = testOutline.conditionSources(doc, itemTitle ? { itemTitle } : {});
  return (outcome) => {
    const source = sources.find((s) => s.outcome === outcome);
    if (source?.section) return tt('rule.sectionScore', { title: source.section.title });
    if (source?.item) return tt('rule.sectionScore', { title: source.item.title });
    return outcome;
  };
}

/** The condition of a rule in words. */
export function conditionText(
  doc: TestDocument,
  rule: testOutline.RuleInfo,
  itemTitle?: ItemTitle,
): string {
  const label = outcomeLabel(doc, itemTitle);
  if (rule.simple) {
    return tt(`rule.compare.${rule.simple.op}` as TestTextKey, {
      what: label(rule.simple.outcome),
      value: rule.simple.value,
    });
  }
  if (!rule.expr) return '';
  return sayExpr(exprFromXml(rule.expr), { label }, appTr);
}

/** Where a jump goes, in words: "Section C", "the end of the test part". */
export function targetText(doc: TestDocument, target: string, itemTitle?: ItemTitle): string {
  if (target.startsWith('EXIT_')) return tt(`rule.target.${target}` as TestTextKey);
  const node = testOutline.namedNode(doc, target, itemTitle);
  if (saysKind(node.kind === 'exit' ? 'section' : node.kind, node.title)) return node.title;
  const named = node.kind === 'exit' ? 'section' : node.kind;
  return tt(`rule.target.${named}`, { title: node.title });
}

/** "If the score of Section A is less than 2, go to Section C" / "Only if …". */
export function ruleSentence(
  doc: TestDocument,
  rule: testOutline.RuleInfo,
  itemTitle?: ItemTitle,
): string {
  const condition = conditionText(doc, rule, itemTitle);
  return rule.kind === 'branch-rule'
    ? tt('rule.jumpWhen', { condition, target: targetText(doc, rule.target ?? '', itemTitle) })
    : tt('rule.onlyWhen', { condition });
}

/** The formula notation of step 4 (ADR 0034). */
export const ruleFormula = (rule: testOutline.RuleInfo): string =>
  rule.expr ? printFormula(exprFromXml(rule.expr)) : '';

/** Above this many items that are skipped on their own, the rest is counted, not named. */
const SKIPS_NAMED = 3;

/**
 * "Skips: Extra (2 items), Red planet": each part or section that is skipped as a whole with the
 * items in it, and each item that is skipped on its own by its name (walkthrough branch rules 24
 * Dec, K5: the items of another section were counted with the one section that was named).
 */
export function skipsText(skips: testOutline.Skips): string {
  if (skips.groups.length === 0) return tt('rule.skipsNothing');
  const loose = skips.groups.filter((g) => g.node.kind === 'itemRef');
  const named = loose.length > SKIPS_NAMED ? loose.slice(0, SKIPS_NAMED - 1) : loose;
  const names: string[] = [];
  for (const g of skips.groups) {
    const title =
      g.node.kind === 'sectionRef' ? namedText('sectionRef', g.node.title) : g.node.title;
    if (g.node.kind === 'itemRef') {
      if (named.includes(g)) names.push(title);
    } else if (g.items === null) names.push(title);
    else
      names.push(
        tt('rule.skipsList', { names: title, items: tt('rule.skipsItems', { count: g.items }) }),
      );
  }
  if (loose.length > named.length)
    names.push(tt('rule.skipsMore', { count: loose.length - named.length }));
  return tt('rule.skips', { what: names.join(', ') });
}

/** What a rule did in the last try: "jumped", "skipped", "not reached". */
export function decisionText(
  kind: testOutline.RuleKind,
  decision: rp.Decision | undefined,
): string {
  if (!decision) return tt('rule.result.notReached');
  if (decision.effect === 'ignored') return tt('rule.result.ignored');
  if (kind === 'branch-rule')
    return tt(decision.result ? 'rule.result.jumped' : 'rule.result.notJumped');
  return tt(decision.result ? 'rule.result.shown' : 'rule.result.skipped');
}

/** The last evaluation of this rule in a run. */
export const decisionOf = (
  run: rp.TestRun | null | undefined,
  rule: testOutline.RuleInfo,
): rp.Decision | undefined =>
  run?.decisions.findLast((d) => d.owner === rule.ownerId && d.index === rule.index);

/** The head of a row on the Rules sheet: "If", "Set SCORE", "Stop the test", … */
export function ruleHead(kind: testOutline.ProcessingRowKind, identifier: string | null): string {
  if (kind === 'include') return tt('rules.kind.include', { href: identifier ?? '' });
  return tt(`rules.kind.${kind}` as TestTextKey, { name: identifier ?? '' });
}

/** A `RulePos` as a key, and back. */
export const posKey = (pos: readonly number[]): string => pos.join('.');
export const posFromKey = (key: string): number[] =>
  key === '' ? [] : key.split('.').map((n) => Number(n));

/** A value of a run as text. */
export function valueOf(v: rp.Value | undefined): string {
  if (v === undefined || v === null) return tt('try.empty');
  const scalar = (x: unknown): string => (Array.isArray(x) ? x.join(' ') : String(x));
  if (v.cardinality === 'single') return scalar(v.value);
  if (v.cardinality === 'record') return Object.keys(v.value).join(', ') || tt('try.empty');
  return v.value.map(scalar).join(', ') || tt('try.empty');
}

/** A template default on an item ref: its variable, and its value when it is a constant. */
export interface TestValue {
  identifier: string;
  /** The text of a `qti-base-value`; null when the value is worked out from a formula. */
  constant: string | null;
}

/** The template defaults of an item ref (qti-template-default, info§5.152), one source for all. */
export function testValuesOf(itemRef: XmlElement | undefined): TestValue[] {
  return testOutline.templateDefaultsOf(itemRef).map((d) => ({
    identifier: d.identifier,
    constant: d.expr?.q === 'base-value' ? (d.expr.text ?? '') : null,
  }));
}

/** {@link testValuesOf} for the item ref at `path` of the test. */
export const testValues = (doc: testOutline.TestDocument, path: readonly number[]): TestValue[] =>
  testValuesOf(testOutline.elementAt(doc, path));

/**
 * The links of an item ref, as Properties, the Outline and the Draws of the item say them (ADR 0054
 * section 2): "SCORE counts as SCORE_A" (qti-variable-mapping, info§7.48) and "«n» from the test"
 * (qti-template-default, info§5.152). Empty strings when there are none. Also for an item ref in a
 * section file.
 */
export function linksSummaryOf(itemRef: XmlElement | undefined): { names: string; values: string } {
  return {
    names: testOutline
      .variableMappingsOf(itemRef)
      .map((m) => tt('links.names.sentenceShort', { source: m.source, target: m.target }))
      .join('; '),
    values: testValuesOf(itemRef)
      .map((v) => tt('links.values.short', { name: v.identifier }))
      .join('; '),
  };
}

/** {@link linksSummaryOf} for the item ref at `path` of the test. */
export const linksSummary = (
  doc: testOutline.TestDocument,
  path: readonly number[],
): { names: string; values: string } => linksSummaryOf(testOutline.elementAt(doc, path));

const WORD: Partial<Record<testOutline.TestNodeKind, TestTextKey>> = {
  part: 'kind.part',
  section: 'kind.section',
  itemRef: 'plain.question',
};

/**
 * What an element is called on screen: its title, else the title of its question, else a plain word
 * and its number ("Part 1", "Question 3"). The identifier is a name for the XML and is only shown with
 * Show QTI names (`titleOf` falls back to it, which is why this exists).
 */
export function plainTitle(
  doc: testOutline.TestDocument,
  el: XmlElement,
  itemTitle?: (href: string) => string | undefined,
): string {
  const kind = testOutline.kindOf(el);
  const own = getAttribute(el, 'title');
  if (own) return own;
  if (kind === 'itemRef') {
    const found = itemTitle?.(getAttribute(el, 'href') ?? '');
    if (found) return found;
  }
  if (kind === 'test') return tt('kind.test');
  const word = kind ? WORD[kind] : undefined;
  if (!kind || !word) return testOutline.titleOf(el, itemTitle);
  let n = 0;
  let at = 0;
  const walk = (e: XmlElement): void => {
    if (testOutline.kindOf(e) === kind) {
      n += 1;
      if (e === el) at = n;
    }
    for (const c of e.children) if (isElement(c)) walk(c);
  };
  walk(doc.root);
  return `${tt(word)} ${String(at || n)}`;
}
