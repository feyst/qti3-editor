import {
  QTI_ASI_NAMESPACE,
  getAttribute,
  isElement,
  type XmlElement,
  type XmlNode,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import { rulesOf, type RuleInfo } from './rules';
import { feedbackOf, instructionsOf, type InstructionsInfo } from './rubric';
import {
  isRefLike,
  kindOf,
  pathKey,
  titleOf,
  type NodePath,
  type TestDocument,
  type TestNodeKind,
} from './document';

/** The seven attributes of `qti-item-session-control` with their QTI defaults (info §7.19). */
export const SESSION_SETTINGS = [
  { attr: 'max-attempts', default: '1' },
  { attr: 'show-feedback', default: 'false' },
  { attr: 'allow-review', default: 'true' },
  { attr: 'show-solution', default: 'false' },
  { attr: 'allow-comment', default: 'false' },
  { attr: 'allow-skipping', default: 'true' },
  { attr: 'validate-responses', default: 'false' },
] as const;

export type SessionAttr = (typeof SESSION_SETTINGS)[number]['attr'];

export const TIME_ATTRS = ['max-time', 'min-time', 'allow-late-submission'] as const;
export type TimeAttr = (typeof TIME_ATTRS)[number];

/** Where an effective value comes from: a level above (or this one), or the QTI default. */
export interface SettingSource {
  readonly path: NodePath;
  readonly kind: TestNodeKind;
  readonly title: string;
}

export interface EffectiveSetting {
  readonly attr: SessionAttr;
  readonly value: string;
  /** `null`: nobody sets it; the QTI default applies. */
  readonly source: SettingSource | null;
  /** Set on this level itself. */
  readonly own: boolean;
}

export { titleOf };

export const qtiChild = (el: XmlElement, name: string): XmlElement | undefined =>
  el.children.find(
    (c): c is XmlElement => isElement(c) && c.ns === QTI_ASI_NAMESPACE && c.name === name,
  );

/**
 * The value of a session setting on a node: the nearest `qti-item-session-control` on the node,
 * its sections and its test part that sets the attribute (info §7.19: "applies to all items in
 * the part/section unless overridden"). The test itself has no session control.
 */
export function effectiveSetting(
  doc: TestDocument,
  path: NodePath,
  attr: SessionAttr,
  itemTitle?: (href: string) => string | undefined,
): EffectiveSetting {
  const def = SESSION_SETTINGS.find((s) => s.attr === attr)?.default ?? '';
  const chain: { el: XmlElement; path: NodePath }[] = [];
  let el: XmlElement = doc.root;
  const walked: number[] = [];
  chain.push({ el, path: [] });
  for (const i of path) {
    const next = el.children[i];
    if (!next || !isElement(next)) break;
    walked.push(i);
    el = next;
    chain.push({ el, path: [...walked] });
  }
  for (let n = chain.length - 1; n >= 1; n -= 1) {
    const step = chain[n];
    if (!step) continue;
    const control = qtiChild(step.el, 'qti-item-session-control');
    const value = control ? getAttribute(control, attr) : undefined;
    if (value !== undefined) {
      return {
        attr,
        value,
        own: n === chain.length - 1,
        source: {
          path: step.path,
          kind: kindOf(step.el) ?? 'section',
          title: titleOf(step.el, itemTitle),
        },
      };
    }
  }
  return { attr, value: def, own: false, source: null };
}

/** The attributes of `qti-time-limits` set on this level (they do not inherit). */
export function ownTimeLimits(el: XmlElement): Partial<Record<TimeAttr, string>> {
  const limits = qtiChild(el, 'qti-time-limits');
  const out: Partial<Record<TimeAttr, string>> = {};
  if (!limits) return out;
  for (const attr of TIME_ATTRS) {
    const value = getAttribute(limits, attr);
    if (value !== undefined) out[attr] = value;
  }
  return out;
}

export interface SectionSummary {
  /** Number of children (sections and items) to choose from. */
  readonly children: number;
  /** `qti-selection/@select`, when set. */
  readonly select: number | null;
  readonly withReplacement: boolean;
  readonly shuffle: boolean;
  readonly visible: boolean;
  /** Items are chosen by an external adaptive engine (info§5.3): not simulated, no maximum. */
  readonly adaptive: boolean;
}

export interface OutlineRow {
  readonly key: string;
  readonly path: NodePath;
  /**
   * `rule`: a jump or condition of the row's owner (ADR 0046 §5). `instructions`: a rubric block,
   * at the top of its level; `feedback`: "Feedback (n)" under the test or a part (ADR 0046
   * aanvulling 2026-12-05 §3, §4).
   */
  readonly kind: OutlineRowKind;
  /** 1 for the test, 2 for its parts, and so on (`aria-level`). */
  readonly level: number;
  readonly title: string;
  readonly identifier: string;
  readonly href: string | null;
  readonly hasChildren: boolean;
  readonly expanded: boolean;
  readonly part: { navigation: string; submission: string } | null;
  readonly section: SectionSummary | null;
  readonly itemRef: { required: boolean; fixed: boolean; category: string } | null;
  readonly attempts: EffectiveSetting | null;
  readonly time: Partial<Record<TimeAttr, string>>;
  /**
   * Highest score: for an item its maximum, for a level the sum over its items that have one, when
   * nothing is chosen from it.
   */
  readonly points: number | null;
  /** For a level: the number of items that `points` leaves out because they have no maximum. */
  readonly unscored: number;
  /** Every session setting that is not the QTI default, with its source (*Show settings*). */
  readonly settings: readonly EffectiveSetting[];
  /** For a rule row: the rule. */
  readonly rule: RuleInfo | null;
  /**
   * For a row inside a section file (under its section ref): the ref's `href`. Such rows are
   * read-only; `path` is the path of the ref (info§7.5, "treat referred sections as leaf nodes").
   */
  readonly inFile: string | null;
  /** For an instructions row: the rubric block (its `path` is the row's path). */
  readonly instructions: InstructionsInfo | null;
  /** For a feedback row: how many test feedbacks stand on the owner (the row's path). */
  readonly feedback: number | null;
}

export type OutlineRowKind = TestNodeKind | 'rule' | 'instructions' | 'feedback';

/** The key of the "Feedback (n)" row of the test or a part. */
export const feedbackKey = (owner: NodePath): string => `${pathKey(owner)}#feedback`;

export interface OutlineOptions {
  /** `headings`: the test, its parts and sections only (Alt+Shift+1). */
  readonly show: 'all' | 'headings';
  /** Keys of collapsed rows. */
  readonly collapsed: ReadonlySet<string>;
  /** Title of the item a ref points to (from the package), when known. */
  readonly itemTitle?: (href: string) => string | undefined;
  /** Highest score of the item a ref points to, when known. */
  readonly itemPoints?: (href: string) => number | undefined;
  /** The section a section ref points to, with its hrefs relative to the test, when known. */
  readonly sectionFile?: (href: string) => XmlElement | undefined;
}

/** The key of a row inside a section file: the ref's key, a colon and the path in the file. */
export const inFileKey = (refPath: NodePath, sub: readonly number[]): string =>
  `${pathKey(refPath)}:${sub.join('.')}`;

/** Outline children of an element with their index in `children`. */
export function outlineChildren(el: XmlElement): { el: XmlElement; index: number }[] {
  const out: { el: XmlElement; index: number }[] = [];
  el.children.forEach((c, index) => {
    if (isElement(c) && kindOf(c) !== null) out.push({ el: c, index });
  });
  return out;
}

interface Total {
  readonly sum: number;
  /** Items left out of the sum because their maximum is unknown. */
  readonly unscored: number;
}

/** Null when not even a partial total is known: a section that chooses, or a file not read. */
function totalOf(el: XmlElement, opts: OutlineOptions): Total | null {
  const kind = kindOf(el);
  if (kind === 'itemRef') {
    const max = opts.itemPoints?.(getAttribute(el, 'href') ?? '');
    if (max === undefined) return { sum: 0, unscored: 1 };
    const weight = el.children.find(
      (c): c is XmlElement =>
        isElement(c) && c.name === 'qti-weight' && getAttribute(c, 'identifier') === 'WEIGHT',
    );
    const w = weight ? Number(getAttribute(weight, 'value')) : 1;
    return { sum: Number.isFinite(w) ? max * w : max, unscored: 0 };
  }
  if (kind === 'sectionRef') {
    const file = opts.sectionFile?.(getAttribute(el, 'href') ?? '');
    return file ? totalOf(file, opts) : null;
  }
  if (
    kind === 'section' &&
    (qtiChild(el, 'qti-selection') || qtiChild(el, 'qti-adaptive-selection'))
  )
    return null;
  let sum = 0;
  let unscored = 0;
  for (const child of outlineChildren(el)) {
    const total = totalOf(child.el, opts);
    if (total === null) return null;
    sum += total.sum;
    unscored += total.unscored;
  }
  return { sum, unscored };
}

/** The points and unscored columns of a row. */
function pointsOf(el: XmlElement, opts: OutlineOptions): Pick<OutlineRow, 'points' | 'unscored'> {
  const total = totalOf(el, opts);
  if (total === null) return { points: null, unscored: 0 };
  if (kindOf(el) === 'itemRef') return { points: total.unscored ? null : total.sum, unscored: 0 };
  return { points: total.sum, unscored: total.unscored };
}

/** The rows of the outline, in document order (WAI-ARIA treegrid, ADR 0046). */
export function outlineRows(doc: TestDocument, opts: OutlineOptions): OutlineRow[] {
  const rows: OutlineRow[] = [];
  const visit = (el: XmlElement, path: NodePath, level: number) => {
    const kind = kindOf(el);
    if (!kind) return;
    if (opts.show === 'headings' && isRefLike(kind)) return;
    const key = pathKey(path);
    const file =
      kind === 'sectionRef' ? opts.sectionFile?.(getAttribute(el, 'href') ?? '') : undefined;
    const kids = outlineChildren(file ?? el).filter(
      (c) => opts.show === 'all' || !isRefLike(kindOf(c.el)),
    );
    const expanded = !opts.collapsed.has(key);
    const settings =
      kind === 'test'
        ? []
        : SESSION_SETTINGS.map((s) => effectiveSetting(doc, path, s.attr, opts.itemTitle)).filter(
            (s) => s.source !== null,
          );
    const selection = kind === 'section' ? qtiChild(el, 'qti-selection') : undefined;
    const ordering = kind === 'section' ? qtiChild(el, 'qti-ordering') : undefined;
    const select = selection ? Number(getAttribute(selection, 'select')) : NaN;
    const rules =
      kind === 'test' || kind === 'sectionRef' || kind === 'include' ? [] : rulesOf(doc, path);
    // Instructions at the top of the level, "Feedback (n)" at its end (not with headings only).
    const extras =
      opts.show === 'all' && (kind === 'test' || kind === 'part' || kind === 'section');
    const instructions = extras ? instructionsOf(doc, path) : [];
    const feedback = extras && kind !== 'section' ? feedbackOf(doc, path).length : 0;
    const extraRow = (
      over: Pick<OutlineRow, 'key' | 'path' | 'kind' | 'title'> &
        Partial<Pick<OutlineRow, 'instructions' | 'feedback'>>,
    ): OutlineRow => ({
      identifier: '',
      href: null,
      hasChildren: false,
      expanded: false,
      part: null,
      section: null,
      itemRef: null,
      attempts: null,
      time: {},
      points: null,
      unscored: 0,
      settings: [],
      rule: null,
      inFile: null,
      instructions: null,
      feedback: null,
      level: level + 1,
      ...over,
    });
    const ruleRow = (rule: RuleInfo): OutlineRow => ({
      key: pathKey(rule.path),
      path: rule.path,
      kind: 'rule',
      level,
      title: '',
      identifier: '',
      href: null,
      hasChildren: false,
      expanded: false,
      part: null,
      section: null,
      itemRef: null,
      attempts: null,
      time: {},
      points: null,
      unscored: 0,
      settings: [],
      rule,
      inFile: null,
      instructions: null,
      feedback: null,
    });
    // "Only if …" above the element, the jump below it (kaart.md §5): where they work.
    for (const r of rules) if (r.kind === 'pre-condition') rows.push(ruleRow(r));
    rows.push({
      key,
      path,
      kind,
      level,
      title: file ? titleOf(file) : titleOf(el, opts.itemTitle),
      identifier: getAttribute(el, 'identifier') ?? '',
      href: isRefLike(kind) ? (getAttribute(el, 'href') ?? '') : null,
      hasChildren: kids.length + instructions.length + (feedback ? 1 : 0) > 0,
      expanded,
      part:
        kind === 'part'
          ? {
              navigation: getAttribute(el, 'navigation-mode') ?? 'linear',
              submission: getAttribute(el, 'submission-mode') ?? 'individual',
            }
          : null,
      section:
        kind === 'section'
          ? {
              children: outlineChildren(el).length,
              select: Number.isFinite(select) ? select : null,
              withReplacement: selection
                ? parseXsBoolean(getAttribute(selection, 'with-replacement')) === true
                : false,
              shuffle: ordering
                ? parseXsBoolean(getAttribute(ordering, 'shuffle')) === true
                : false,
              visible: parseXsBoolean(getAttribute(el, 'visible')) !== false,
              adaptive: qtiChild(el, 'qti-adaptive-selection') !== undefined,
            }
          : null,
      itemRef:
        kind === 'itemRef'
          ? {
              required: parseXsBoolean(getAttribute(el, 'required')) === true,
              fixed: parseXsBoolean(getAttribute(el, 'fixed')) === true,
              category: getAttribute(el, 'category') ?? '',
            }
          : null,
      attempts:
        kind === 'test' ? null : effectiveSetting(doc, path, 'max-attempts', opts.itemTitle),
      time: ownTimeLimits(el),
      ...pointsOf(el, opts),
      settings,
      rule: null,
      inFile: null,
      instructions: null,
      feedback: null,
    });
    if (expanded)
      for (const info of instructions)
        rows.push(
          extraRow({
            key: pathKey(info.path),
            path: info.path,
            kind: 'instructions',
            title: info.firstLine,
            instructions: info,
          }),
        );
    if (expanded && file)
      for (const child of kids)
        visitFile(child.el, path, [child.index], level + 1, getAttribute(el, 'href') ?? '');
    else if (expanded) for (const child of kids) visit(child.el, [...path, child.index], level + 1);
    if (expanded && feedback)
      rows.push(extraRow({ key: feedbackKey(path), path, kind: 'feedback', title: '', feedback }));
    for (const r of rules) if (r.kind === 'branch-rule') rows.push(ruleRow(r));
  };
  /** A row inside a section file: read-only, settings from the file, else from above the ref. */
  const visitFile = (
    el: XmlElement,
    refPath: NodePath,
    sub: number[],
    level: number,
    href: string,
  ) => {
    const kind = kindOf(el);
    if (!kind) return;
    if (opts.show === 'headings' && isRefLike(kind)) return;
    const key = inFileKey(refPath, sub);
    const kids = outlineChildren(el).filter((c) => opts.show === 'all' || !isRefLike(kindOf(c.el)));
    const expanded = !opts.collapsed.has(key);
    const file = opts.sectionFile?.(href);
    // The chain inside the file, from its section down to this node.
    const chain: XmlElement[] = [];
    let at: XmlElement | undefined = file;
    for (const i of sub) {
      if (!at) break;
      chain.push(at);
      const next: XmlNode | undefined = at.children[i];
      at = next && isElement(next) ? next : undefined;
    }
    chain.push(el);
    const setting = (attr: SessionAttr): EffectiveSetting => {
      for (let n = chain.length - 1; n >= 0; n -= 1) {
        const step = chain[n];
        const control = step ? qtiChild(step, 'qti-item-session-control') : undefined;
        const value = control ? getAttribute(control, attr) : undefined;
        if (step && value !== undefined)
          return {
            attr,
            value,
            own: n === chain.length - 1,
            source: { path: refPath, kind: kindOf(step) ?? 'section', title: titleOf(step) },
          };
      }
      return { ...effectiveSetting(doc, refPath, attr, opts.itemTitle), own: false };
    };
    const selection = kind === 'section' ? qtiChild(el, 'qti-selection') : undefined;
    const ordering = kind === 'section' ? qtiChild(el, 'qti-ordering') : undefined;
    const select = selection ? Number(getAttribute(selection, 'select')) : NaN;
    rows.push({
      key,
      path: refPath,
      kind,
      level,
      title: titleOf(el, opts.itemTitle),
      identifier: getAttribute(el, 'identifier') ?? '',
      href: isRefLike(kind) ? (getAttribute(el, 'href') ?? '') : null,
      hasChildren: kids.length > 0,
      expanded,
      part: null,
      section:
        kind === 'section'
          ? {
              children: outlineChildren(el).length,
              select: Number.isFinite(select) ? select : null,
              withReplacement: selection
                ? parseXsBoolean(getAttribute(selection, 'with-replacement')) === true
                : false,
              shuffle: ordering
                ? parseXsBoolean(getAttribute(ordering, 'shuffle')) === true
                : false,
              visible: parseXsBoolean(getAttribute(el, 'visible')) !== false,
              adaptive: qtiChild(el, 'qti-adaptive-selection') !== undefined,
            }
          : null,
      itemRef:
        kind === 'itemRef'
          ? {
              required: parseXsBoolean(getAttribute(el, 'required')) === true,
              fixed: parseXsBoolean(getAttribute(el, 'fixed')) === true,
              category: getAttribute(el, 'category') ?? '',
            }
          : null,
      attempts: setting('max-attempts'),
      time: ownTimeLimits(el),
      ...pointsOf(el, opts),
      settings: SESSION_SETTINGS.map((s) => setting(s.attr)).filter((s) => s.source !== null),
      rule: null,
      inFile: href,
      instructions: null,
      feedback: null,
    });
    if (expanded)
      for (const child of kids)
        visitFile(child.el, refPath, [...sub, child.index], level + 1, href);
  };
  visit(doc.root, [], 1);
  return rows;
}
