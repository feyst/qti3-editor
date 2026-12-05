import { exprFromXml, printFormula, sayExpr, testOutline, trEn } from '@qti3-editor/editor';
import type { rp } from '@qti3-editor/qti-model';
import { tt, type TestTextKey } from './texts';

type Row = testOutline.OutlineRow;

export const kindText = (kind: testOutline.TestNodeKind | 'rule'): string =>
  tt(`kind.${kind}` as TestTextKey);

/** "from section Section A", or "default". */
export function sourceText(setting: testOutline.EffectiveSetting): string {
  if (!setting.source) return tt('fromDefault');
  if (setting.own) return tt('setHere');
  return tt('from', {
    kind: kindText(setting.source.kind).toLowerCase(),
    title: setting.source.title,
  });
}

export function valueText(attr: testOutline.SessionAttr, value: string): string {
  if (attr === 'max-attempts') return value === '0' ? tt('attempts.unlimited') : value;
  return value === 'true' ? tt('value.true') : tt('value.false');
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
    time['allow-late-submission'] === 'true' ? tt('time.late') : '',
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
export function outcomeLabel(doc: TestDocument): (outcome: string) => string {
  const sources = testOutline.conditionSources(doc);
  return (outcome) => {
    const source = sources.find((s) => s.outcome === outcome);
    return source?.section ? tt('rule.sectionScore', { title: source.section.title }) : outcome;
  };
}

/** The condition of a rule in words. */
export function conditionText(doc: TestDocument, rule: testOutline.RuleInfo): string {
  const label = outcomeLabel(doc);
  if (rule.simple) {
    return tt('rule.cond', {
      what: label(rule.simple.outcome),
      op: tt(`rule.op.${rule.simple.op}` as TestTextKey),
      value: rule.simple.value,
    });
  }
  if (!rule.expr) return '';
  return sayExpr(exprFromXml(rule.expr), { label }, trEn);
}

/** Where a jump goes, in words: "Section C", "the end of the test part". */
export function targetText(doc: TestDocument, target: string, itemTitle?: ItemTitle): string {
  if (target.startsWith('EXIT_')) return tt(`rule.target.${target}` as TestTextKey);
  const node = testOutline.namedNode(doc, target, itemTitle);
  return tt('rule.target.node', {
    kind: kindText(node.kind === 'exit' ? 'section' : node.kind),
    title: node.title,
  });
}

/** "If the score of Section A is less than 2, go to Section C" / "Only if …". */
export function ruleSentence(
  doc: TestDocument,
  rule: testOutline.RuleInfo,
  itemTitle?: ItemTitle,
): string {
  const condition = conditionText(doc, rule);
  return rule.kind === 'branch-rule'
    ? tt('rule.if', { condition, target: targetText(doc, rule.target ?? '', itemTitle) })
    : tt('rule.onlyIf', { condition });
}

/** The formula notation of step 4 (ADR 0034). */
export const ruleFormula = (rule: testOutline.RuleInfo): string =>
  rule.expr ? printFormula(exprFromXml(rule.expr)) : '';

/** "Skips: Section B (5 items)". */
export function skipsText(skips: testOutline.Skips): string {
  const names = [...skips.parts, ...skips.sections].map((n) =>
    n.kind === 'sectionRef' ? `${kindText('sectionRef')} ${n.title}` : n.title,
  );
  if (names.length === 0 && skips.items === 0) return tt('rule.skipsNothing');
  const items = tt('rule.skipsItems', { count: skips.items });
  return tt('rule.skips', {
    what: names.length ? tt('rule.skipsList', { names: names.join(', '), items }) : items,
  });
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
