/**
 * Checks the text of the XML view or of Edit XML of selection before it is applied (ADR 0059,
 * vraag 3). The text is a draft, not the model: the model stays XSD-valid.
 *
 * - Not well-formed: a parse error at its line and column. Blocks Apply.
 * - Well-formed with an XSD error the author made (not one that came in with the file, see
 *   `newInvalidQti`): blocks Apply.
 * - Another root element, or a target that is no longer in the document: blocks Apply.
 * - Errors and warnings of the rule catalog: shown, Apply allowed (ADR 0013, 0022).
 *
 * Every problem has the line and column of the place in the text when it lies in the text.
 */
import { QtiParseError } from '../errors';
import type { XmlDocument, XmlElement, XmlNode } from '../xml/nodes';
import { parseXml, parseXmlFragment } from '../xml/parse';
import { SourcePositions } from '../xml/positions';
import { inScopeNamespaces, unprettyXml, unprettyXmlNodes } from '../xml/pretty';
import { reconcile, reconcileNodes } from '../xml/reconcile';
import { invalidQtiBaseline, newAmong, type InvalidQtiBaseline } from './baseline';
import { mergeProblems } from './batch';
import { validate } from './engine';
import { resolvePath } from './path';
import { checkSerializable } from './serializable';
import type { MessageParams, ModelPath, Problem, Severity, ValidateOptions } from './types';

export interface XmlEditProblem {
  readonly severity: Severity;
  /** Apply is not possible while there is a blocking problem. */
  readonly blocking: boolean;
  /**
   * i18n key: `xmlEdit.*` (texts in {@link xmlEditMessagesEn}) or, for a problem of the
   * validation, its `validation.*` key.
   */
  readonly messageKey: string;
  readonly params: MessageParams;
  /** 1-based; absent for a problem outside the text (elsewhere in the document). */
  readonly line?: number;
  readonly column?: number;
  /** Offsets in the text (as the parser reads it, see `SourcePositions`), for underlining. */
  readonly from?: number;
  readonly to?: number;
  /** The problem of the validation this comes from; it has the rule, the path and the fixes. */
  readonly problem?: Problem;
}

export interface XmlEditCheck {
  /**
   * The whole document as it would be after Apply, put onto the current one with `reconcile`
   * (unchanged parts are the old objects). Absent when the text is not well-formed or the
   * target is gone. The same object as `current` when nothing changed.
   */
  readonly doc?: XmlDocument;
  readonly unchanged: boolean;
  readonly canApply: boolean;
  /** Blocking problems first, then in the order of the text, then the rest. */
  readonly problems: readonly XmlEditProblem[];
  /** Where `XmlEditOptions.locate` is in the text, when it is there. */
  readonly located?: { readonly from: number; readonly to: number };
}

export interface XmlEditOptions {
  /**
   * Edit XML of selection: the element whose XML the text replaces (0..n nodes). Absent: the
   * text is the whole document (View › XML).
   */
  readonly target?: ModelPath;
  /**
   * What was wrong when the document arrived (`invalidQtiBaseline` of the document as opened,
   * `session.inherited` in the app). Default: the baseline of `current`.
   */
  readonly baseline?: InvalidQtiBaseline;
  readonly validate?: ValidateOptions;
  /**
   * A place to find in the text: *Show in XML view* of a problem this check does not report
   * itself, such as one of a package rule (ADR 0059). Found, it comes back as `located`.
   */
  readonly locate?: ModelPath;
}

/** English texts of the `xmlEdit.*` keys; `{name}` placeholders come from `params`. */
export const xmlEditMessagesEn: Readonly<Record<string, string>> = {
  'xmlEdit.at': 'Line {line}, column {column}: {message}',
  'xmlEdit.root-changed':
    'The document must stay a {expected}. Change the root element back to apply the XML.',
  'xmlEdit.target-gone':
    'The part you are editing is no longer in the question. Reload the XML and try again.',
  'xmlEdit.target-root': 'To edit the whole document, use View › XML.',
  'xmlEdit.parse.bad-character-reference':
    'The character reference "{reference}" is not allowed in XML.',
  'xmlEdit.parse.bad-comment': 'A comment may not contain "--".',
  'xmlEdit.parse.bad-declaration': 'The XML declaration is not written correctly.',
  'xmlEdit.parse.bad-reference':
    'The reference "{reference}" is not closed with ";". Write "&amp;" for a plain "&".',
  'xmlEdit.parse.cdata-end-in-text': 'Text may not contain "]]>". Write "]]&gt;".',
  'xmlEdit.parse.duplicate-attribute': 'The attribute "{attribute}" appears twice.',
  'xmlEdit.parse.expected-end-of-tag': 'Expected ">" to close the end tag.',
  'xmlEdit.parse.expected-equals': 'Expected "=" after the attribute "{attribute}".',
  'xmlEdit.parse.expected-name': 'Expected a name here ({what}).',
  'xmlEdit.parse.expected-quote': 'An attribute value must be in quotes.',
  'xmlEdit.parse.expected-whitespace': 'Expected a space between the attributes.',
  'xmlEdit.parse.internal': 'The XML could not be read here.',
  'xmlEdit.parse.invalid-character': 'The character {code} is not allowed in XML.',
  'xmlEdit.parse.lt-in-attribute': 'An attribute value may not contain "<". Write "&lt;".',
  'xmlEdit.parse.mismatched-end-tag': 'The end tag </{found}> does not match <{expected}>.',
  'xmlEdit.parse.misplaced-declaration':
    'The XML declaration can only stand at the very start of the file.',
  'xmlEdit.parse.misplaced-doctype': 'A document type declaration is not allowed here.',
  'xmlEdit.parse.multiple-roots': 'A document has one root element; this is a second one.',
  'xmlEdit.parse.no-root': 'There is no element in the text.',
  'xmlEdit.parse.text-outside-root': 'Text is not allowed outside the root element.',
  'xmlEdit.parse.too-deep': 'The elements are nested more than {limit} levels deep.',
  'xmlEdit.parse.unbound-prefix':
    'The prefix "{prefix}" has no namespace declaration (xmlns:{prefix}).',
  'xmlEdit.parse.undefined-entity':
    'The entity "&{entity};" is not defined in XML. Use the character itself.',
  'xmlEdit.parse.unexpected-markup': 'This markup is not allowed here.',
  'xmlEdit.parse.unterminated': 'This {what} is not closed.',
};

/** Pairs the elements of two trees with the same elements (one has whitespace taken out). */
function pairElements(
  a: readonly XmlNode[],
  b: readonly XmlNode[],
  into: Map<XmlElement, XmlElement>,
): void {
  const ea = a.filter((n): n is XmlElement => n.kind === 'element');
  const eb = b.filter((n): n is XmlElement => n.kind === 'element');
  ea.forEach((el, i) => {
    const other = eb[i];
    if (!other) return;
    into.set(el, other);
    pairElements(el.children, other.children, into);
  });
}

/** The ancestors of `target` in `root`, root first; `undefined` when it is not there. */
function ancestors(root: XmlElement, target: XmlElement): XmlElement[] | undefined {
  const path: XmlElement[] = [];
  const find = (el: XmlElement): boolean => {
    if (el === target) return true;
    path.push(el);
    for (const c of el.children) if (c.kind === 'element' && find(c)) return true;
    path.pop();
    return false;
  };
  return find(root) ? path : undefined;
}

/** `root` with the children of `parent` (at the end of `chain`) replaced; copies the chain. */
function withChildren(chain: readonly XmlElement[], children: XmlNode[]): XmlElement {
  let replaced: XmlElement | undefined;
  for (let i = chain.length - 1; i >= 0; i--) {
    const el = chain[i] as XmlElement;
    const below = chain[i + 1];
    replaced =
      replaced === undefined
        ? { ...el, children }
        : { ...el, children: el.children.map((c) => (c === below ? (replaced as XmlElement) : c)) };
  }
  return replaced as XmlElement;
}

const blockingOnly = (key: string, params: MessageParams = {}): XmlEditCheck => ({
  unchanged: false,
  canApply: false,
  problems: [{ severity: 'error', blocking: true, messageKey: key, params }],
});

export function checkXmlEdit(
  current: XmlDocument,
  text: string,
  options: XmlEditOptions = {},
): XmlEditCheck {
  const positions = new SourcePositions();

  // 1. Parse: the text as written (with positions), and without the reading form's whitespace.
  let target: XmlElement | undefined;
  let chain: XmlElement[] | undefined;
  let scope: Map<string, string> | undefined;
  if (options.target) {
    target = resolvePath(current, options.target);
    if (target === current.root) return blockingOnly('xmlEdit.target-root');
    chain = target && ancestors(current.root, target);
    scope = target && inScopeNamespaces(current.root, target);
    if (!target || !chain || !scope) return blockingOnly('xmlEdit.target-gone');
  }
  let written: readonly XmlNode[];
  let checked: XmlDocument;
  let doc: XmlDocument;
  /** Element of `checked` → element of the text as written, which has the positions. */
  const inText = new Map<XmlElement, XmlElement>();
  try {
    if (target && chain && scope) {
      const parent = chain[chain.length - 1] as XmlElement;
      written = parseXmlFragment(text, { scope, positions });
      const nodes = unprettyXmlNodes(written, parent);
      pairElements(nodes, written, inText);
      const at = parent.children.indexOf(target);
      checked = {
        ...current,
        root: withChildren(chain, [
          ...parent.children.slice(0, at),
          ...nodes,
          ...parent.children.slice(at + 1),
        ]),
      };
      const merged = reconcileNodes(parent, [target], nodes, scope);
      doc =
        merged === parent.children ? current : { ...current, root: withChildren(chain, merged) };
    } else {
      const parsed = parseXml(text, { positions });
      written = [parsed.root];
      checked = unprettyXml(parsed);
      pairElements([checked.root], written, inText);
      doc = reconcile(current, checked);
    }
  } catch (e) {
    if (!(e instanceof QtiParseError)) throw e;
    const offset =
      e.line === undefined ? undefined : offsetOf(normalized(text), e.line, e.column ?? 1);
    return {
      unchanged: false,
      canApply: false,
      problems: [
        {
          severity: 'error',
          blocking: true,
          messageKey: `xmlEdit.parse.${e.code.replace(/^xml\./, '')}`,
          params: e.params,
          ...(e.line === undefined ? {} : { line: e.line, column: e.column ?? 1 }),
          ...(offset === undefined ? {} : { from: offset, to: offset + 1 }),
        },
      ],
    };
  }

  // 2. The root stays what it was.
  const out: XmlEditProblem[] = [];
  if (!target && (checked.root.ns !== current.root.ns || checked.root.name !== current.root.name)) {
    const r = positions.of(written[0] as XmlNode);
    out.push({
      severity: 'error',
      blocking: true,
      messageKey: 'xmlEdit.root-changed',
      params: { expected: current.root.name, found: checked.root.name },
      ...placeAt(positions, r?.start, r ? r.start + 1 + checked.root.name.length : undefined),
    });
  }

  // 3. Validate: XSD errors the author made block; the rest are ordinary problems.
  const xsd = checkSerializable(checked);
  const rules = validate(checked, options.validate);
  const merged = mergeProblems(rules, xsd);
  const baseline = options.baseline ?? invalidQtiBaseline(current, options.validate);
  const fresh = new Set(newAmong(baseline, checked, merged));
  // An XSD error that a rule reports better is hidden from the list; its rule problem blocks then.
  const hidden = new Set(
    xsd.filter((p) => p.severity === 'error' && !merged.includes(p)).map((p) => p.path),
  );
  const blocks = (p: Problem): boolean =>
    fresh.has(p) && (p.ruleId === 'XSD' || hidden.has(p.path));

  const fragmentStart = written.length > 0 ? positions.of(written[0] as XmlNode)?.start : 0;
  /** The element of the text as written at a place of `checked`. */
  const writtenOf = (location: ModelPath): XmlElement | undefined => {
    const el = resolvePath(checked, location);
    return el && inText.get(el);
  };
  /** The range of a place in the text: an attribute, or the name in an element's start tag. */
  const rangeOf = (location: ModelPath): { from: number; to: number } | undefined => {
    const w = writtenOf(location);
    if (!w) return undefined;
    const r = (location.attribute && positions.attribute(w, location.attribute)) || positions.of(w);
    if (!r) return undefined;
    const to = !location.attribute
      ? r.start + 1 + (w.prefix ? w.prefix.length + 1 : 0) + w.name.length
      : r.end;
    return { from: r.start, to };
  };
  for (const p of merged) {
    const w = writtenOf(p.location);
    const range = w && rangeOf(p.location);
    let place: Partial<XmlEditProblem> = {};
    if (w) {
      if (range) place = placeAt(positions, range.from, range.to);
    } else if (onAncestor(p.location, options.target)) {
      // On the parent of the fragment (it does not fit there): at the start of the fragment.
      place = placeAt(positions, fragmentStart ?? 0, (fragmentStart ?? 0) + 1);
    }
    // Edit XML of selection shows what is about the fragment, and what the edit made elsewhere.
    if (target && !w && !place.line && !fresh.has(p)) continue;
    out.push({
      severity: p.severity,
      blocking: blocks(p),
      messageKey: p.messageKey,
      params: p.params,
      ...place,
      problem: p,
    });
  }

  out.sort(
    (a, b) =>
      Number(b.blocking) - Number(a.blocking) ||
      (a.from ?? Number.MAX_SAFE_INTEGER) - (b.from ?? Number.MAX_SAFE_INTEGER),
  );
  const located = options.locate ? rangeOf(options.locate) : undefined;
  return {
    doc,
    unchanged: doc === current,
    canApply: !out.some((p) => p.blocking),
    problems: out,
    ...(located ? { located } : {}),
  };
}

function placeAt(
  positions: SourcePositions,
  from: number | undefined,
  to: number | undefined,
): Partial<XmlEditProblem> {
  if (from === undefined) return {};
  const { line, column } = positions.lineColumn(from);
  return { line, column, from, to: to ?? from + 1 };
}

/** Whether `location` is an element above `target` (the parent the fragment goes in, or higher). */
function onAncestor(location: ModelPath, target: ModelPath | undefined): boolean {
  if (!target || location.steps.length >= target.steps.length) return false;
  return location.steps.every((s, i) => {
    const t = target.steps[i];
    return t !== undefined && s.name === t.name && s.index === t.index;
  });
}

/** The text as the parser reads it (XML 1.0, 2.11). */
const normalized = (text: string): string =>
  (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).replace(/\r\n?/g, '\n');

/** Offset of a 1-based line and column in `text` with `\n` line ends. */
function offsetOf(text: string, line: number, column: number): number {
  let at = 0;
  for (let l = 1; l < line; l++) {
    const nl = text.indexOf('\n', at);
    if (nl === -1) break;
    at = nl + 1;
  }
  return at + column - 1;
}

/** The text of a problem with its place: "Line 12, column 5: …" (ADR 0059, vraag 5). */
export function formatXmlEditProblem(
  problem: XmlEditProblem,
  messages: Readonly<Record<string, string>>,
): string {
  const fill = (template: string, params: MessageParams): string =>
    template.replace(/\{(\w+)\}/g, (whole, name: string) => String(params[name] ?? whole));
  const message = fill(messages[problem.messageKey] ?? problem.messageKey, problem.params);
  if (problem.line === undefined) return message;
  return fill(messages['xmlEdit.at'] ?? '{message}', {
    line: problem.line,
    column: problem.column ?? 1,
    message,
  });
}
