import {
  QTI_ASI_NAMESPACE,
  XINCLUDE_NAMESPACE,
  comment,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { exprFromXml, exprToXml } from './exprXml';
import type { Branch, Rule } from './ruleTypes';
import { newUid } from './uid';
import { cloneNode, elementsOf, qel } from './xmlUtil';

/**
 * Response processing rules <-> XML (scoring.md section 5, ADR 0014 point 4, ADR 0034). Reading
 * gives a stable `u` per row (from `newUid`, so ids are unique across the folder). Drafts never
 * reach the XML: `ruleOk` is the one filter that `rulesToXml` and the trace paths (`paths.ts`)
 * share.
 *
 * Not kept: comments in a response processing other than the `qte-label` of a group, and
 * elements the editor has no row for.
 */

const LABEL = /^\s*qte-label:\s*/;

/**
 * Response processing and template processing have the same shape of rules under other names
 * (info §4.6 ResponseProcessing and §5.156 TemplateProcessing); `template` also has the two other targets of a Set and the constraint.
 */
export type RuleDialect = 'response' | 'template';

const BRANCH_TYPES = ['if', 'else-if', 'else'] as const;
const branchType = (name: string, dialect: RuleDialect): Branch['t'] | undefined =>
  BRANCH_TYPES.find((t) => `qti-${dialect}-${t}` === name);

const SET_TO = {
  'qti-set-correct-response': 'correct',
  'qti-set-default-value': 'default',
} as const;
const setName = (to: 'correct' | 'default' | undefined): string =>
  to === 'correct'
    ? 'qti-set-correct-response'
    : to === 'default'
      ? 'qti-set-default-value'
      : 'qti-set-template-value';

const isQti = (el: XmlElement): boolean => el.ns === QTI_ASI_NAMESPACE;

function readBranch(el: XmlElement, t: Branch['t'], dialect: RuleDialect): Branch {
  const kids = elementsOf(el);
  const first = t === 'else' ? undefined : kids[0];
  const rest = t === 'else' ? kids : kids.slice(1);
  return {
    u: newUid(),
    t,
    x: first ? exprFromXml(first) : null,
    rules: readRuleList(rest, dialect),
  };
}

function readRule(el: XmlElement, dialect: RuleDialect): Rule | undefined {
  if (el.ns === XINCLUDE_NAMESPACE && el.name === 'include')
    return { u: newUid(), t: 'include', raw: cloneNode(el), href: el.attributes['href'] ?? '' };
  if (!isQti(el)) return undefined;
  const expr = (): ReturnType<typeof exprFromXml> | null => {
    const first = elementsOf(el)[0];
    return first ? exprFromXml(first) : null;
  };
  const condition = (): Rule => {
    const br: Branch[] = [];
    for (const b of elementsOf(el)) {
      const t = isQti(b) ? branchType(b.name, dialect) : undefined;
      if (t) br.push(readBranch(b, t, dialect));
    }
    return { u: newUid(), t: 'cond', br };
  };
  if (dialect === 'template') {
    const id = el.attributes['identifier'] ?? '';
    switch (el.name) {
      case 'qti-template-condition':
        return condition();
      case 'qti-set-template-value':
        return { u: newUid(), t: 'set', id, x: expr() };
      case 'qti-set-correct-response':
      case 'qti-set-default-value':
        return { u: newUid(), t: 'set', id, x: expr(), to: SET_TO[el.name] };
      case 'qti-template-constraint':
        return { u: newUid(), t: 'constraint', x: expr() };
      case 'qti-exit-template':
        return { u: newUid(), t: 'exit' };
      default:
        return undefined;
    }
  }
  switch (el.name) {
    case 'qti-response-condition':
      return condition();
    case 'qti-set-outcome-value':
      return { u: newUid(), t: 'set', id: el.attributes['identifier'] ?? '', x: expr() };
    case 'qti-lookup-outcome-value':
      return { u: newUid(), t: 'lookup', id: el.attributes['identifier'] ?? '', x: expr() };
    case 'qti-exit-response':
      return { u: newUid(), t: 'exit' };
    case 'qti-response-processing-fragment': {
      const label = el.children.find(
        (n): n is Extract<XmlNode, { kind: 'comment' }> =>
          n.kind === 'comment' && LABEL.test(n.value),
      );
      return {
        u: newUid(),
        t: 'frag',
        rules: readRuleList(elementsOf(el), dialect),
        ...(label ? { label: label.value.replace(LABEL, '').trim() } : {}),
      };
    }
    default:
      return undefined;
  }
}

function readRuleList(els: readonly XmlElement[], dialect: RuleDialect): Rule[] {
  const out: Rule[] = [];
  for (const el of els) {
    const r = readRule(el, dialect);
    if (r) out.push(r);
  }
  return out;
}

/**
 * The rules of a `qti-response-processing` (empty for none; does not follow `template`), or with
 * the dialect `template` those of a `qti-template-processing`.
 */
export function readRules(rpEl: XmlElement | undefined, dialect: RuleDialect = 'response'): Rule[] {
  return rpEl ? readRuleList(elementsOf(rpEl), dialect) : [];
}

// ---- the one filter ------------------------------------------------------------------------------

/** A branch is written when it is an Otherwise, or has a valid condition (not a new draft). */
export const branchOk = (b: Branch): boolean => b.t === 'else' || (!!b.x && !b.draftNew);

/** A rule is written only when complete (ADR 0014 point 4); drafts stay in the recovery store. */
export function ruleOk(r: Rule): boolean {
  switch (r.t) {
    case 'exit':
    case 'include':
    case 'frag':
      return true;
    case 'cond': {
      const first = r.br[0];
      return !!first && !!first.x && !first.draftNew;
    }
    case 'constraint':
      return !r.draftNew && !!r.x;
    default:
      return !r.draftNew && !!r.x && !!r.id;
  }
}

// ---- writing -------------------------------------------------------------------------------------

function ruleToXml(r: Rule, dialect: RuleDialect): XmlElement {
  if (dialect === 'template' && r.t === 'set')
    return qel(setName(r.to), { identifier: r.id }, r.x ? [exprToXml(r.x)] : []);
  switch (r.t) {
    case 'constraint':
      return qel('qti-template-constraint', {}, r.x ? [exprToXml(r.x)] : []);
    case 'set':
    case 'lookup':
      return qel(
        r.t === 'set' ? 'qti-set-outcome-value' : 'qti-lookup-outcome-value',
        { identifier: r.id },
        r.x ? [exprToXml(r.x)] : [],
      );
    case 'exit':
      return qel(dialect === 'template' ? 'qti-exit-template' : 'qti-exit-response');
    case 'include':
      return cloneNode(r.raw);
    case 'frag': {
      const label = r.label ? [comment(`qte-label: ${r.label.replace(/--+/g, '-')} `)] : [];
      return qel('qti-response-processing-fragment', {}, [
        ...label,
        ...rulesToXml(r.rules, dialect),
      ]);
    }
    case 'cond':
      return qel(
        `qti-${dialect}-condition`,
        {},
        r.br
          .filter(branchOk)
          .map((b) =>
            qel(`qti-${dialect}-${b.t}`, {}, [
              ...(b.x && b.t !== 'else' ? [exprToXml(b.x)] : []),
              ...rulesToXml(b.rules, dialect),
            ]),
          ),
      );
  }
}

/** The complete rules as XML nodes (drafts left out). */
export function rulesToXml(rules: readonly Rule[], dialect: RuleDialect = 'response'): XmlNode[] {
  return rules.filter(ruleOk).map((r) => ruleToXml(r, dialect));
}

/**
 * A `qti-response-processing` element for the rules. `template` and `templateLocation` are written
 * when given (RPT-02 keeps both). An `xi:include` kept raw gets its prefix declared here when it
 * does not carry the declaration itself.
 */
export function rpElement(
  rules: readonly Rule[],
  template?: string,
  templateLocation?: string,
): XmlElement {
  const el = qel(
    'qti-response-processing',
    { template: template || undefined, 'template-location': templateLocation || undefined },
    rulesToXml(rules),
  );
  const needs = new Map<string, string>();
  const visit = (e: XmlElement, scope: ReadonlyMap<string, string>): void => {
    const here = new Map([...scope, ...Object.entries(e.namespaces)]);
    if (e.prefix && e.ns && here.get(e.prefix) !== e.ns) needs.set(e.prefix, e.ns);
    for (const c of elementsOf(e)) visit(c, here);
  };
  for (const c of elementsOf(el)) visit(c, new Map());
  for (const [p, ns] of needs) el.namespaces[p] = ns;
  return el;
}

/**
 * Replaces the `qti-response-processing` of an item (or inserts it after the item body, before
 * the modal feedback), or removes it when `rpEl` is null. Works on the element it is given.
 */
export function setResponseProcessing(root: XmlElement, rpEl: XmlElement | null): void {
  const i = root.children.findIndex(
    (c) =>
      c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE && c.name === 'qti-response-processing',
  );
  if (i >= 0) {
    if (rpEl) root.children[i] = rpEl;
    else root.children.splice(i, 1);
    return;
  }
  if (!rpEl) return;
  const bodyAt = root.children.findIndex(
    (c) => c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE && c.name === 'qti-item-body',
  );
  const feedbackAt = root.children.findIndex(
    (c) => c.kind === 'element' && c.ns === QTI_ASI_NAMESPACE && c.name === 'qti-modal-feedback',
  );
  const at = feedbackAt >= 0 ? feedbackAt : bodyAt >= 0 ? bodyAt + 1 : root.children.length;
  root.children.splice(at, 0, rpEl);
}
