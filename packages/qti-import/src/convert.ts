/**
 * Converts one QTI 2.1 or 2.2 item to QTI 3.0.1 (ADR 0063, step 2).
 *
 * The converter works on the XML tree of `qti-model` and is driven by the generated mapping
 * (`generated/mapping.ts`, from `spec/mapping/qti2-to-qti3.json`):
 *  - class A (mechanical): element and attribute names, namespaces, the schema location, the URI of
 *    a response processing template; nothing is reported;
 *  - class B (form changed): the content of a feedback or template block goes in a
 *    `qti-content-body`; an attribute whose default changed is written out; an attribute with a
 *    corrected name is renamed; each is reported as `info`;
 *  - class C (not convertible): an element without a 3.0 counterpart, a place 3.0 does not allow, an
 *    attribute or value 3.0 does not have; reported as `error` (element: a visible marker takes its
 *    place) or `warning` (attribute or value dropped).
 *
 * What 3.0 allows is read from `qti-model` (`allowsChild`, `attributesOf`), the same tables the
 * editor and the validator use, so the output is valid by construction. The model itself stays
 * pure 3.0 and never reads 2.x.
 */
import {
  allowsChild,
  attributesOf,
  isDataAttributeName,
  parseXml,
  pictureFromObject,
  formatMessage,
  parsePath,
  QTI_ASI_NAMESPACE,
  resolvePath,
  validate,
  type Problem,
  rp,
  serializeXml,
  serializeXmlNodes,
  SourcePositions,
  XSI_NAMESPACE,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import {
  ATTRIBUTE_REMOVED,
  ATTRIBUTE_REMOVED_SILENT,
  ATTRIBUTE_RENAME,
  ELEMENT_MAP,
  NO_ELEMENT,
  NON_NEGATIVE,
  REQUIRED_IN_3,
  VALUE_MAP,
  VALUES_NOT_ALLOWED,
  WRAP_IN_CONTENT_BODY,
  WRITE_DEFAULTS,
} from './generated/mapping';
import { fixIdentifiers } from './identifiers';
import {
  dropBrokenRules,
  repairConverted,
  repairSource,
  type Repair,
  type Unusable,
} from './repair';
import { floatOutcomes, type OutcomeChange } from './score';
import { applyApip, type ApipNote } from './apip';
import { withoutApipProfile } from './source';
import { plainText } from './plain';
import {
  makeReport,
  type ConvertResult,
  type ImportCode,
  type ImportLevel,
  type ImportMessage,
  type ImportVariant,
} from './report';

const NS_ASI_21 = 'http://www.imsglobal.org/xsd/imsqti_v2p1';
const NS_ASI_22 = 'http://www.imsglobal.org/xsd/imsqti_v2p2';
const NS_HTML5_22 = 'http://www.imsglobal.org/xsd/imsqtiv2p2_html5_v1p0';
const APIP_ROOTS: ReadonlySet<string> = new Set(['assessmentItem', 'assessmentStimulus']);
const NS_APIP = 'http://www.imsglobal.org/xsd/apip/apipv1p0/imsapip_qtiv1p0';
/** QTI namespaces of 2.x whose elements become elements of the 3.0 ASI namespace. */
const QTI2_NAMESPACES: ReadonlySet<string> = new Set([NS_ASI_21, NS_ASI_22, NS_HTML5_22]);
const GAP_MATCHES: ReadonlySet<string> = new Set([
  'gapMatchInteraction',
  'graphicGapMatchInteraction',
]);
/** Namespaces that were moved between 2.x and 3.0 (the element names stay). */
const NAMESPACE_MOVED: Readonly<Record<string, string>> = {
  'http://www.w3.org/2010/10/synthesis': 'http://www.w3.org/2001/10/synthesis',
  'http://www.w3.org/2010/Math/MathML': 'http://www.w3.org/1998/Math/MathML',
};
export const ASI_SCHEMA_LOCATION =
  'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd';

const kebab = (n: string): string => n.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

/** What a file with this root is, in the words of a teacher (for `unsupported-root`). */
const KIND_OF_ROOT: Readonly<Record<string, ImportMessage['kind']>> = {
  assessmentTest: 'test',
  assessmentSection: 'section',
  assessmentStimulus: 'shared text',
};

const kindOfRoot = (name: string): { kind?: NonNullable<ImportMessage['kind']> } => {
  const kind = KIND_OF_ROOT[name];
  return kind === undefined ? {} : { kind };
};

/** The marker class on the sheet for a part that could not be converted. */
export const IMPORT_MARKER_CLASS = 'import-marker';
/** The class of the block in a marker that holds the 2.x element as text, so it can be shown. */
export const IMPORT_ORIGINAL_CLASS = 'import-original';

export interface ConvertOptions {
  /**
   * The text of a marker on the sheet. The default is English; the app passes a translation
   * (the converter has no i18n of its own).
   */
  markerText?: (message: ImportMessage) => string;
  /**
   * The name and version of the app (from the build, never hardcoded here). A 2.x item that uses
   * `label` but has no toolName gets them as tool-name and tool-version, because QTI 3.0.1 asks the
   * tool that creates the item to name itself when it writes labels (info§4.1.5, §4.1.6, §5.20.5;
   * ADR 0067). A toolName the 2.x item has is always kept; without this option nothing is set.
   */
  tool?: { readonly name: string; readonly version: string };
  /** Item outcomes a test of the same package needs to stay whole numbers. */
  readonly keepInteger?: ReadonlySet<string>;
  /** Keeps rules that are incomplete, for samples of one element (the mapping test). */
  readonly keepBrokenRules?: boolean;
}

/** Whether an element of the item body carries a label that LABEL-01 asks a tool-name for. */
function usesLabels(el: XmlElement): boolean {
  if (el.name === 'qti-printed-variable' || el.name === 'track') return false;
  if (el.attributes['label'] !== undefined) return true;
  return el.children.some((c) => c.kind === 'element' && usesLabels(c));
}

const defaultMarkerText = (m: ImportMessage): string =>
  `Not converted from QTI 2.x: ${m.plain ?? plainText(m)}`;

interface Ctx {
  /** The 2.x element each converted element of an item came from. */
  origin?: WeakMap<XmlElement, XmlElement>;
  readonly messages: ImportMessage[];
  readonly positions: SourcePositions;
  readonly options: ConvertOptions;
  readonly ids: Set<string>;
  readonly version: '2.1' | '2.2';
  /** Identifier of the outcomeDeclaration being converted (for the match table report). */
  outcomeId?: string;
  /** Nodes of the source tree by converted element, for the line numbers. */
  /** APIP blocks that `applyApip` converts, so the walk over the tree leaves them out quietly. */
  apip?: ReadonlySet<XmlElement>;
}

/**
 * Converts a QTI 2.1 or 2.2 item (XML text) to QTI 3.0.1. `roots` are the root elements accepted: the
 * item by default; `convert-test.ts` takes the test, section and stimulus through the same mapping.
 */
export function convertQti2(
  input: string,
  options: ConvertOptions = {},
  roots: readonly string[] = ['assessmentItem'],
): ConvertResult {
  const messages: ImportMessage[] = [];
  const fail = (
    code: ImportCode,
    text: string,
    version: '2.1' | '2.2' | null = null,
    extra: Partial<Pick<ImportMessage, 'kind' | 'variant'>> = {},
  ): ConvertResult => {
    messages.push({ level: 'error', code, text, path: '/', ...extra });
    return { output: null, report: makeReport(version, messages) };
  };
  const positions = new SourcePositions();
  let doc: XmlDocument;
  try {
    doc = parseXml(withoutApipProfile(input), { positions });
  } catch (e) {
    return fail('import.not-xml', `The file is not well-formed XML: ${(e as Error).message}`);
  }
  const root = doc.root;
  if (root.ns === QTI_ASI_NAMESPACE)
    return fail('import.already-qti3', 'This is already QTI 3.0.1; nothing to convert.');
  const version = root.ns === NS_ASI_21 ? '2.1' : root.ns === NS_ASI_22 ? '2.2' : null;
  if (version === null) {
    const old = root.ns?.match(/imsqti_v(\d)p(\d)/);
    return old
      ? fail(
          'import.unsupported-version',
          `QTI ${old[1] ?? '?'}.${old[2] ?? '?'} is not supported; only QTI 2.1 and 2.2 are converted.`,
        )
      : fail('import.not-qti2', 'The file is not a QTI 2.1 or 2.2 document.');
  }
  if (!roots.includes(root.name))
    return fail(
      'import.unsupported-root',
      `A <${root.name}> is not converted here; this function converts ${roots.join(', ')}.`,
      version,
      kindOfRoot(root.name),
    );

  const ctx: Ctx = {
    messages,
    positions,
    options,
    ids: new Set(),
    version,
  };
  // APIP information of an item or stimulus is converted after the tree, when its targets exist.
  const apip = APIP_ROOTS.has(root.name)
    ? root.children.filter((c): c is XmlElement => c.kind === 'element' && c.ns === NS_APIP)
    : [];
  ctx.apip = new Set(apip);
  report(ctx, repairSource(root), (name) => name);
  ctx.origin = new WeakMap();
  const out = convertElement(root, ctx, [], '', 1, true);
  const converted = Array.isArray(out) ? out[0] : out;
  if (!converted || converted.kind !== 'element')
    return fail('import.unsupported-root', 'The item could not be converted.', version, {
      variant: 'failed',
    });

  if (apip.length > 0)
    applyApip(
      apip.map((el) => ({ el, path: `/${root.name}/${el.name}` })),
      converted,
      apipNote(ctx),
    );

  report(ctx, repairConverted(converted), (name) => NAME_IN_2.get(name) ?? name);

  const rootName = converted.attributes['identifier'];
  const declared = identifiersOf(converted);
  const renamed = fixIdentifiers(converted);
  if (renamed.size > 0) {
    const list = [...renamed].map(([from, to]) => `"${from}" to "${to}"`).join(', ');
    // Another system may know the item or test by its own identifier; the rest is internal.
    const own = converted.attributes['identifier'] !== rootName;
    // One value that holds several identifiers of the item was meant as several values.
    const spaces = [...renamed.keys()].some((from) => {
      const parts = from.trim().split(/\s+/);
      return parts.length > 1 && parts.every((part) => declared.has(part));
    });
    const m = say(
      ctx,
      own || spaces ? 'warning' : 'info',
      'import.identifier-renamed',
      `QTI 3.0.1 does not allow these identifiers (info§7.16); they are renamed, with everything that refers to them: ${list}.`,
      { el: root, path: `/${root.name}`, attribute: 'identifier' },
    );
    if (own || spaces)
      ctx.messages[ctx.messages.indexOf(m)] = { ...m, variant: spaces ? 'spaces' : 'root' };
  }

  if (!options.keepBrokenRules) {
    const dropped = dropBrokenRules(converted);
    report(ctx, dropped, (name) => NAME_IN_2.get(name) ?? name);
    keepRules(ctx, converted, dropped);
  }

  reportOutcomes(ctx, root, floatOutcomes(converted, options.keepInteger));

  sourceErrors(ctx, root, converted);

  if (
    options.tool &&
    converted.name === 'qti-assessment-item' &&
    converted.attributes['tool-name'] === undefined &&
    converted.children.some(
      (c) => c.kind === 'element' && c.name === 'qti-item-body' && usesLabels(c),
    )
  ) {
    converted.attributes['tool-name'] = options.tool.name;
    converted.attributes['tool-version'] = options.tool.version;
  }

  const result: XmlDocument = {
    declaration: doc.declaration ?? { version: '1.0', encoding: 'UTF-8' },
    prologue: doc.prologue,
    root: converted,
    epilogue: doc.epilogue,
  };
  return { output: serializeXml(result), report: makeReport(version, messages) };
}

/**
 * Converts one element of a 2.x document that is not an item (a rubric block or a stimulus body
 * of a test, a section or a stimulus file) with the rules of the item converter. `trail` is the
 * path of 3.0 names of its ancestors (what `allowsChild` takes); `positions` are those of the
 * parsed source, for the line numbers. Messages are appended to `messages`.
 */
export function convertSubtree(
  el: XmlElement,
  version: '2.1' | '2.2',
  trail: readonly string[],
  messages: ImportMessage[],
  positions: SourcePositions,
  options: ConvertOptions = {},
  parentPath = '',
  ids: Set<string> = new Set(),
): XmlNode[] {
  const ctx: Ctx = { messages, positions, options, ids, version };
  const r = convertElement(el, ctx, trail, parentPath, 1);
  return Array.isArray(r) ? r : [r];
}

/**
 * Converts one 2.x matchTable (ADR 0065 decision 4) to a qti-interpolation-table, with the same
 * result, or reports an error and returns no node when that is not possible (no defaultValue).
 * `outcomeId` names the outcome in the report. Same arguments as convertSubtree.
 */
export function convertMatchTable(
  el: XmlElement,
  version: '2.1' | '2.2',
  trail: readonly string[],
  messages: ImportMessage[],
  positions: SourcePositions,
  options: ConvertOptions = {},
  parentPath = '',
  outcomeId?: string,
): XmlNode[] {
  const ctx: Ctx = { messages, positions, options, ids: new Set(), version };
  if (outcomeId !== undefined) ctx.outcomeId = outcomeId;
  return matchTableToInterpolation(el, ctx, trail, pathOf(parentPath, el, 1));
}

/** Every `identifier` of the document. */
function identifiersOf(el: XmlElement, found = new Set<string>()): Set<string> {
  const id = el.attributes['identifier'];
  if (id !== undefined) found.add(id);
  for (const c of el.children) if (c.kind === 'element') identifiersOf(c, found);
  return found;
}

/** A purpose of its own is an extension value in 3.0.1 (info§5.120, `ext:` followed by a name). */
function rubricUse(raw: string): string {
  const known = ['instructions', 'scoring', 'navigation'].find(
    (u) => u === raw.trim().toLowerCase(),
  );
  if (known !== undefined) return known;
  if (/^ext:[\w.-]+$/.test(raw)) return raw;
  return `ext:${raw
    .trim()
    .replace(/^ext:/, '')
    .replace(/[^A-Za-z0-9_.-]/g, '_')}`;
}

/** The interactions that are answered on a picture (info§5: each requires an object or picture). */
const ON_A_PICTURE: ReadonlySet<string> = new Set([
  'hotspotInteraction',
  'selectPointInteraction',
  'graphicOrderInteraction',
  'graphicAssociateInteraction',
  'graphicGapMatchInteraction',
]);
const hasPicture = (el: XmlElement): boolean =>
  el.children.some(
    (c) =>
      c.kind === 'element' &&
      (c.name === 'img' || c.name === 'picture' || (c.name === 'object' && !!c.attributes['data'])),
  );

const NAME_IN_2: ReadonlyMap<string, string> = new Map(
  Object.entries(ELEMENT_MAP).map(([old, now]) => [now, old]),
);

const rules = (name: string) =>
  `<${name}> is left out: it would not be valid QTI 3.0.1 (a part is missing or unknown).`;

/** The precise sentence of what could not be used as it was. */
const UNUSABLE: Readonly<Record<Unusable, (name: string) => string>> = {
  object: (name) => `<${name}> has no data; it is left out and its content is kept.`,
  coords: (name) => `<${name}> had a coordinate below 0, which QTI 3.0.1 does not allow; it is 0.`,
  href: (name) => `The href of <${name}> is no address of a file; it is written escaped.`,
  scoring: rules,
  picture: rules,
  drawing: rules,
  totals: rules,
  branch: rules,
  condition: rules,
};

/**
 * A marker at the end of the item body for the scoring or drawing rules that are left out, with the
 * 2.x rules as they were. A test has no place for one: its rules are only in the report.
 */
function keepRules(ctx: Ctx, root: XmlElement, dropped: readonly Repair[]): void {
  const body = root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-item-body',
  );
  if (!body) return;
  for (const what of ['scoring', 'drawing'] as const) {
    const rules = dropped.filter((r) => r.kind === 'unusable' && r.what === what);
    const m = ctx.messages.find((x) => x.code === 'import.unusable' && x.variant === what);
    if (rules.length === 0 || !m) continue;
    const originals = rules.map((r) => ctx.origin?.get(r.el) ?? r.el);
    const source = originals
      .map((el) => serializeXmlNodes([el], { pretty: true }).trim())
      .join('\n');
    const kept: ImportMessage = { ...m, source };
    ctx.messages[ctx.messages.indexOf(m)] = kept;
    const mk = marker(['qti-assessment-item', 'qti-item-body'], kept, ctx);
    if (mk) body.children.push(mk);
  }
}

/** What a change of the numbers of an outcome is called in the report. */
const OUTCOME_TEXT: Readonly<Record<OutcomeChange['change'], (id: string) => string>> = {
  declared: (id) =>
    `${id} was an integer; QTI 3.0.1 says it is a float (info§4.5, §2.2.2.3), so it is declared as a float.`,
  rules: (id) =>
    `${id} was an integer; QTI 3.0.1 says it is a float (info§4.5, §2.2.2.3), so it is declared as a float. The values in its rules are written as floats too.`,
  kept: (id) =>
    `${id} stays an integer, because its rules need a whole number; QTI 3.0.1 says ${id} is a float (info§4.5, §2.2.2.3).`,
  result: (id) =>
    `${id} was an integer and a rule gives it a float, which QTI 3.0.1 does not allow (info§5.130); it is declared as a float.`,
  values: (id) =>
    `${id} is a float and a rule gave it an integer, which QTI 3.0.1 does not allow (info§5.130); the value is written as a float.`,
};

function reportOutcomes(ctx: Ctx, root: XmlElement, changes: readonly OutcomeChange[]): void {
  for (const { el, identifier, change } of changes) {
    const score = change === 'declared' || change === 'rules' || change === 'kept';
    const m = say(
      ctx,
      change === 'kept' ? 'warning' : 'info',
      'import.base-type-changed',
      OUTCOME_TEXT[change](identifier),
      {
        el: ctx.origin?.get(el) ?? el,
        path: `/${root.name}/outcomeDeclaration`,
        attribute: 'baseType',
        ...(change === 'kept' || change === 'values' ? {} : { was: 'integer' }),
      },
    );
    ctx.messages[ctx.messages.indexOf(m)] = {
      ...m,
      // The sentence of another result names the document, not the declaration.
      ...(score ? {} : { element: root.name }),
      ...(change === 'declared' ? {} : { variant: change }),
    };
  }
}

/**
 * The scoring mistakes of the source that the check finds in the output (OUT-01, RP-02): said in
 * the report too, so that it tells what the teacher has to do.
 */
function sourceErrors(ctx: Ctx, root: XmlElement, converted: XmlElement): void {
  const doc = { declaration: null, prologue: [], root: converted, epilogue: [] };
  for (const problem of validate(doc, { only: ['OUT-01', 'RP-02'] })) {
    if (problem.severity !== 'error') continue;
    // An integer score that had to stay one has its own message (`base-type-changed.kept`).
    if (problem.params['found'] === 'integer' && problem.ruleId === 'OUT-01') continue;
    const at = parsePath(problem.path);
    const el = (at && resolvePath(doc, at)) ?? converted;
    const name = NAME_IN_2.get(el.name) ?? el.name;
    const m = say(ctx, 'warning', 'import.source-error', formatMessage(problem), {
      el: ctx.origin?.get(el) ?? root,
      path: `/${root.name}/${name}`,
    });
    // `element` says what the document is, which is what the sentence of a teacher names.
    ctx.messages[ctx.messages.indexOf(m)] = {
      ...m,
      element: root.name,
      variant: sourceVariant(problem),
    };
  }
}

function sourceVariant(problem: Problem): ImportVariant {
  const variant = problem.messageKey.slice(problem.messageKey.lastIndexOf('.') + 1);
  if (problem.ruleId === 'OUT-01')
    return variant === 'score-not-float' ? 'score-type' : 'passed-type';
  if (variant === 'undeclared') return 'rule-target';
  if (variant === 'no-lookup-table') return 'rule-table';
  const { expected, found } = problem.params;
  // "single float" against "single integer": the same cardinality, both numbers.
  const number = /^(\S+) (?:integer|float)$/;
  const [one, other] = [number.exec(String(expected)), number.exec(String(found))];
  return one && other && one[1] === other[1] ? 'rule-number' : 'rule-type';
}

/** The messages of what `repair.ts` put right, once per element name and kind. */
function report(ctx: Ctx, repairs: readonly Repair[], nameIn2: (name: string) => string): void {
  const seen = new Set<string>();
  for (const r of repairs) {
    const name = nameIn2(r.el.name);
    const key = `${r.kind} ${name} ${r.attribute ?? ''} ${r.was ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const at = {
      el: { ...r.el, name },
      path: `/${name}`,
      ...(r.attribute !== undefined ? { attribute: r.attribute } : {}),
      ...(r.was !== undefined ? { was: r.was } : {}),
    };
    switch (r.kind) {
      case 'structure':
        say(
          ctx,
          'info',
          'import.structure-fixed',
          `The content of <${name}> was not in the order or place the schema asks for; it is put right.`,
          at,
        );
        break;
      case 'formatting':
        say(
          ctx,
          'warning',
          'import.formatting-dropped',
          `<${name}> is left out and its content is kept: QTI 3.0.1 has no such element, or it lacks what it needs.`,
          at,
        );
        break;
      case 'required':
        say(
          ctx,
          'warning',
          'import.required-attribute-written',
          `<${name}> had no ${r.attribute ?? ''}, which QTI 3.0.1 requires; ${r.attribute ?? ''}="${r.now ?? ''}" is written.`,
          at,
        );
        break;
      case 'description': {
        const m = say(
          ctx,
          'warning',
          'import.picture-object',
          `<${name}> had no alt; an empty one is written. Describe the picture.`,
          at,
        );
        ctx.messages[ctx.messages.indexOf(m)] = { ...m, variant: 'no-description' };
        break;
      }
      case 'value':
        say(
          ctx,
          'warning',
          'import.value-replaced',
          `The value "${r.was ?? ''}" of ${r.attribute ?? ''} is written "${r.now ?? ''}" in QTI 3.0.1.`,
          at,
        );
        break;
      case 'unusable': {
        const what = r.what ?? 'object';
        // A scoring rule that is gone scores differently: an error, so the item becomes a draft.
        const level = what === 'scoring' || what === 'totals' ? 'error' : 'warning';
        const m = say(ctx, level, 'import.unusable', UNUSABLE[what](name), at);
        ctx.messages[ctx.messages.indexOf(m)] = { ...m, variant: what };
        break;
      }
      case 'dropped':
        say(
          ctx,
          'warning',
          'import.value-not-converted',
          `The value "${r.was ?? ''}" of ${r.attribute ?? ''} of <${name}> is not allowed in QTI 3.0.1; the attribute is left out.`,
          at,
        );
        break;
    }
  }
}

// ---- helpers -------------------------------------------------------------------------------

function say(
  ctx: Ctx,
  level: ImportLevel,
  code: ImportCode,
  text: string,
  at: { el: XmlElement; path: string; attribute?: string; was?: string; variant?: ImportVariant },
): ImportMessage {
  const range = ctx.positions.of(at.el);
  const line = range ? ctx.positions.lineColumn(range.start).line : undefined;
  const m: ImportMessage = {
    level,
    code,
    text,
    path: at.path,
    ...(line !== undefined ? { line } : {}),
    element: at.el.name,
    ...(at.attribute !== undefined ? { attribute: at.attribute } : {}),
    ...(at.was !== undefined ? { was: at.was } : {}),
    ...(at.variant !== undefined ? { variant: at.variant } : {}),
  };
  ctx.messages.push(m);
  return m;
}

/** The 2.x element as text (what the marker keeps of it), and the message that carries it. */
function withSource(ctx: Ctx, m: ImportMessage, el: XmlElement): ImportMessage {
  const source = serializeXmlNodes([el], { pretty: true }).trim();
  const next: ImportMessage = { ...m, source };
  const i = ctx.messages.indexOf(m);
  if (i >= 0) ctx.messages[i] = next;
  return next;
}

/** The index among the siblings with the same name, for the path. */
function pathOf(parentPath: string, el: XmlElement, index: number): string {
  return `${parentPath}/${el.name}${index > 1 ? `[${String(index)}]` : ''}`;
}

function newElement(
  name: string,
  attributes: Record<string, string>,
  children: XmlNode[],
): XmlElement {
  return {
    kind: 'element',
    name,
    prefix: null,
    ns: QTI_ASI_NAMESPACE,
    namespaces: {},
    attributes,
    children,
  };
}

function text(value: string): XmlNode {
  return { kind: 'text', value };
}

/** The marker that stands where a construct could not be converted: a div, or a span inline. */
function marker(
  trail: readonly string[],
  message: ImportMessage,
  ctx: Ctx,
  keep: XmlNode[] = [],
): XmlElement | null {
  const label = (ctx.options.markerText ?? defaultMarkerText)(message);
  if (allowsChild(trail, 'div')) {
    // The 2.x element as escaped text in a pre block; a span marker has no room for a block, so
    // it keeps no original.
    const original =
      message.source !== undefined && allowsChild([...trail, 'div'], 'pre')
        ? [newElement('pre', { class: IMPORT_ORIGINAL_CLASS }, [text(message.source)])]
        : [];
    return newElement('div', { class: IMPORT_MARKER_CLASS }, [text(label), ...keep, ...original]);
  }
  if (allowsChild(trail, 'span') && keep.length === 0)
    return newElement('span', { class: IMPORT_MARKER_CLASS }, [text(label)]);
  return null;
}

function convertTemplateUri(value: string): { uri: string; known: boolean } {
  const m = /\/rptemplates\/([A-Za-z0-9_]+)(?:\.xml)?$/.exec(value);
  if (!m?.[1] || !/^https?:\/\/(www|purl)\.imsglobal\.org\//.test(value))
    return { uri: value, known: false };
  return { uri: rp.rpTemplateUri(m[1]), known: rp.STANDARD_RP_TEMPLATES.includes(m[1]) };
}

// ---- the tree --------------------------------------------------------------------------------

/**
 * Where QTI 3.0.1 deprecates `object` in favour of `img` (info§5.68.5, §5.60.7, §5.61.4, §5.128.3,
 * §5.108.3, §5.107.4, §5.56.10; graphic associate: impl§3.2). Elsewhere an object stays an object.
 */
const PICTURE_HOLDERS: ReadonlySet<string> = new Set([
  'qti-hotspot-interaction',
  'qti-select-point-interaction',
  'qti-graphic-order-interaction',
  'qti-graphic-associate-interaction',
  'qti-graphic-gap-match-interaction',
  'qti-position-object-interaction',
  'qti-position-object-stage',
  'qti-gap-img',
]);

/**
 * The picture of a graphic interaction as `img` (XSD ImgDType: `src` and `alt` required): the same
 * file and size, the fallback text as `alt`. An object that is no picture, or whose fallback is more
 * than text, stays as it is: nothing is thrown away (3.0 still allows it).
 */
function pictureObject(
  converted: XmlNode,
  ctx: Ctx,
  at: { el: XmlElement; path: string },
  source: XmlElement,
): XmlNode {
  if (converted.kind !== 'element' || converted.name !== 'object') return converted;
  const note = (level: ImportLevel, text: string, variant?: 'no-description' | 'kept') => {
    const m = say(ctx, level, 'import.picture-object', text, at);
    if (variant) ctx.messages[ctx.messages.indexOf(m)] = { ...m, variant };
  };
  // The fallback as it was written: what the conversion leaves out must not be lost unnoticed.
  const picture = pictureFromObject({ ...converted, children: source.children });
  if (!picture) {
    note(
      'warning',
      'This <object> stays an object: only an object of an image type with plain fallback text becomes an <img>. QTI 3.0.1 deprecates <object> here.',
      'kept',
    );
    return converted;
  }
  if (picture.attributes['alt'] === '')
    note(
      'warning',
      'This <object> is written as <img> with an empty alt, because it has no fallback text.',
      'no-description',
    );
  else note('info', 'This <object> is written as <img>, its fallback text as alt.');
  return picture;
}

/**
 * Converts one node. `trail` is the path of 3.0 element names of the ancestors (what
 * `allowsChild` takes). Returns the replacement nodes (a marker, a wrapper, nothing).
 */
function convertElement(
  el: XmlElement,
  ctx: Ctx,
  trail: readonly string[],
  parentPath: string,
  index: number,
  isRoot = false,
): XmlNode | XmlNode[] {
  const path = pathOf(parentPath, el, index);
  const at = { el, path };

  // A question on a picture without one cannot be written; its source stays with the marker.
  if (!ctx.options.keepBrokenRules && ON_A_PICTURE.has(el.name) && !hasPicture(el)) {
    const m = say(
      ctx,
      'error',
      'import.unusable',
      `<${el.name}> has no picture (an object with data), which QTI 3.0.1 requires.`,
      at,
    );
    const failed: ImportMessage = { ...m, variant: 'picture' };
    ctx.messages[ctx.messages.indexOf(m)] = failed;
    // The question itself stays readable above the original.
    const prompt = el.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'prompt',
    );
    const keep =
      prompt && allowsChild(trail, 'div')
        ? prompt.children.flatMap((c) =>
            c.kind === 'element' ? convertElement(c, ctx, [...trail, 'div'], path, 1) : [c],
          )
        : [];
    const mk = marker(trail, withSource(ctx, failed, el), ctx, keep);
    return mk ? [mk] : [];
  }

  // A portable custom interaction of 2.x stands in a customInteraction; on its own it has no place.
  if (
    (el.name === 'portableCustomInteraction' || el.name === 'portableInfoControl') &&
    !(el.ns !== null && QTI2_NAMESPACES.has(el.ns)) &&
    trail[trail.length - 1] !== 'qti-custom-interaction'
  ) {
    const m = say(
      ctx,
      'error',
      'import.element-not-converted',
      `<${el.name}> is not converted: it is only converted inside a customInteraction.`,
      at,
    );
    const mk = marker(trail, withSource(ctx, m, el), ctx);
    return mk ? [mk] : [];
  }

  // Elements of other vocabularies: kept as they are, apart from moved namespaces.
  if (el.ns === null || !QTI2_NAMESPACES.has(el.ns)) return convertForeign(el, ctx, path);

  if (el.name === 'infoControl') return convertInfoControl(el, ctx, trail, path);
  if (el.name === 'matchTable') return matchTableToInterpolation(el, ctx, trail, path);
  // 2.2 has two label elements: the label of an inline choice interaction (QTI namespace,
  // imsqti_v2p2.xsd Label.Type) is qti-label in 3.0; the HTML5 form caption (qh5:label) is the
  // plain label of 3.0 (BaseHTML5FlowDType), which the mapping row el:label gives.
  const mapped = el.name === 'label' && el.ns !== NS_HTML5_22 ? 'qti-label' : ELEMENT_MAP[el.name];
  // A paragraph cannot hold a paragraph; a div can, so the content stays (info§5).
  const nested = mapped === 'p' && el.children.some((c) => c.kind === 'element' && c.name === 'p');
  const target = nested ? 'div' : mapped;
  if (nested)
    say(
      ctx,
      'info',
      'import.content-wrapped',
      '<p> holds a paragraph, which QTI 3.0.1 does not allow, so it is written as a div.',
      at,
    );
  if (target === undefined) {
    const reason = NO_ELEMENT[el.name] ?? 'This element has no QTI 3.0.1 counterpart.';
    const m = say(
      ctx,
      'error',
      'import.element-not-converted',
      `<${el.name}> is not converted: ${reason}`,
      at,
    );
    return replacement(el, ctx, trail, m, path, false);
  }

  if (!isRoot && trail.length > 0 && !allowsChild(trail, target)) {
    const parent = trail[trail.length - 1] ?? '';
    const m = say(
      ctx,
      'error',
      'import.child-not-allowed',
      `<${el.name}> is not converted: QTI 3.0.1 does not allow ${target} inside ${parent}.`,
      at,
    );
    return replacement(el, ctx, trail, m, path, false);
  }

  const here = [...trail, target];
  const invalid: string[] = [];
  const attributes = convertAttributes(el, target, trail, ctx, path, isRoot, invalid);
  if (invalid.length > 0) {
    // A required attribute has a value 3.0 does not allow. It cannot be left out or moved without
    // changing the answers, so the element is not converted: a marker stands there and the old
    // values are in the report (decision of the lead).
    const was = el.attributes;
    const values = (names: readonly string[]): string =>
      names.map((n) => `${n}=${was[n] ?? ''}`).join(' ');
    const text =
      el.name === 'sliderInteraction'
        ? `This slider went from ${was['lowerBound'] ?? '?'} to ${was['upperBound'] ?? '?'}; QTI 3 only allows from 0. Set it up again.`
        : `<${el.name}> is not converted: ${invalid.join(', ')} has a value QTI 3.0.1 does not allow. Set it up again.`;
    const m = say(ctx, 'error', 'import.value-not-valid', text, {
      el,
      path,
      attribute: invalid[0] ?? '',
      was: values(Object.keys(was).filter((k) => !k.includes(':'))),
    });
    return replacement(el, ctx, trail, m, path, false);
  }

  if (el.name === 'outcomeDeclaration') {
    const id = el.attributes['identifier'];
    if (id !== undefined) ctx.outcomeId = id;
  }
  // Children, numbered per name for the path.
  const wrap = WRAP_IN_CONTENT_BODY.includes(target);
  const childTrail = wrap ? [...here, 'qti-content-body'] : here;
  const seen = new Map<string, number>();
  const children: XmlNode[] = [];
  const nodes =
    target === 'qti-item-body' ? paragraphLoose(el, ctx, childTrail, path) : el.children;
  for (const child of nodes) {
    if (child.kind !== 'element') {
      children.push(child);
      continue;
    }
    const n = (seen.get(child.name) ?? 0) + 1;
    seen.set(child.name, n);
    let r = convertElement(child, ctx, childTrail, path, n);
    if (!Array.isArray(r) && r.kind === 'element') ctx.origin?.set(r, child);
    if (child.name === 'object' && PICTURE_HOLDERS.has(target) && !Array.isArray(r))
      r = pictureObject(r, ctx, { el, path: pathOf(path, child, n) }, child);
    if (Array.isArray(r)) children.push(...r);
    else children.push(r);
  }

  let content = children;
  if (wrap) {
    say(
      ctx,
      'info',
      'import.content-wrapped',
      `The content of <${el.name}> now stands in a qti-content-body, as QTI 3.0.1 requires.`,
      at,
    );
    content = [newElement('qti-content-body', {}, children)];
  }

  if (target === 'table') {
    // 2.x allows the foot before the body; 3.0.1 wants thead, tbody, tfoot.
    const foot = (c: XmlNode) => c.kind === 'element' && c.name === 'tfoot';
    content = [...content.filter((c) => !foot(c)), ...content.filter(foot)];
  }

  const namespaces: Record<string, string> = {};
  for (const [prefix, uri] of Object.entries(el.namespaces)) {
    if (QTI2_NAMESPACES.has(uri)) continue;
    namespaces[prefix] = NAMESPACE_MOVED[uri] ?? uri;
  }
  if (isRoot) {
    namespaces[''] = QTI_ASI_NAMESPACE;
    namespaces['xsi'] = XSI_NAMESPACE;
  }
  return {
    kind: 'element',
    name: target,
    prefix: null,
    ns: QTI_ASI_NAMESPACE,
    namespaces,
    attributes,
    children: content,
  };
}

/** Interactions that 3.0.1 only allows inside a block, such as a paragraph. */
const INLINE_INTERACTIONS: ReadonlySet<string> = new Set([
  'textEntryInteraction',
  'inlineChoiceInteraction',
  'endAttemptInteraction',
]);

/**
 * The children of an item body, with each run of inline content that holds a loose inline
 * interaction put in a paragraph. The run keeps the sentence around the interaction together
 * (info§5: ItemBody takes blocks only). Without this the interaction, and with it the question,
 * would not be converted.
 */
function paragraphLoose(
  body: XmlElement,
  ctx: Ctx,
  trail: readonly string[],
  path: string,
): readonly XmlNode[] {
  const loose = (c: XmlNode): c is XmlElement =>
    c.kind === 'element' && INLINE_INTERACTIONS.has(c.name);
  if (!body.children.some(loose)) return body.children;
  const inParagraph = [...trail, 'p'];
  const inline = (c: XmlNode): boolean => {
    if (c.kind !== 'element') return true;
    if (c.ns === null || !QTI2_NAMESPACES.has(c.ns))
      return allowsChild(inParagraph, { ns: c.ns ?? '', name: c.name });
    const name = ELEMENT_MAP[c.name];
    return name !== undefined && allowsChild(inParagraph, name);
  };
  const blank = (c: XmlNode | undefined): boolean => c?.kind === 'text' && c.value.trim() === '';
  const out: XmlNode[] = [];
  let run: XmlNode[] = [];
  let paragraphs = body.children.filter((c) => c.kind === 'element' && c.name === 'p').length;
  const flush = (): void => {
    if (!run.some(loose)) out.push(...run);
    else {
      let from = 0;
      let to = run.length;
      while (blank(run[from])) from++;
      while (blank(run[to - 1])) to--;
      const content = run.slice(from, to);
      paragraphs++;
      for (const c of content.filter(loose))
        say(
          ctx,
          'info',
          'import.content-wrapped',
          `<${c.name}> stood directly in itemBody and now stands in a paragraph, as QTI 3.0.1 requires.`,
          {
            el: c,
            path: `${path}/p${paragraphs > 1 ? `[${String(paragraphs)}]` : ''}/${c.name}`,
            variant: 'inline',
          },
        );
      out.push(...run.slice(0, from), { ...newElement('p', {}, content), ns: body.ns });
      out.push(...run.slice(to));
    }
    run = [];
  };
  for (const c of body.children) {
    if (inline(c)) run.push(c);
    else {
      flush();
      out.push(c);
    }
  }
  flush();
  return out;
}

/**
 * An information control offers extra information (a hint) when the candidate triggers it. QTI 3.0.1
 * has no such element; a details element with a summary does the same and keeps the content hidden
 * until the candidate opens it (decision of the lead after the second reading of the mapping).
 */
/**
 * A 2.x matchTable (info§5.90) becomes a qti-interpolation-table (info§5.78): the 3.0 XSD only allows
 * base-type names as target-value of a match table (ADR 0065 decision 4). With a defaultValue the
 * result is the same: per source k, from high to low, an entry k+1 with the default and then an entry k
 * with the value (the entry k+1 is left out when k+1 is a source itself). Without a defaultValue an
 * unmatched source must give NULL, which an interpolation table cannot express: not converted.
 */
function matchTableToInterpolation(
  el: XmlElement,
  ctx: Ctx,
  trail: readonly string[],
  path: string,
): XmlNode[] {
  const def = el.attributes['defaultValue'];
  const entries = new Map<number, string>();
  for (const c of el.children) {
    if (c.kind !== 'element' || c.name !== 'matchTableEntry') continue;
    const k = Number(c.attributes['sourceValue']);
    const v = c.attributes['targetValue'] ?? c.attributes['targetType'] ?? '';
    if (Number.isInteger(k) && !entries.has(k)) entries.set(k, v);
  }
  const outcome = ctx.outcomeId ?? '';
  if (def === undefined || entries.size === 0) {
    const m = say(
      ctx,
      'error',
      'import.element-not-converted',
      `<matchTable> is not converted: ${
        def === undefined
          ? 'without a defaultValue an unmatched source must give NULL, which an interpolation table cannot express'
          : 'it has no entries'
      } (ADR 0065).`,
      { el, path },
    );
    return replacement(el, ctx, trail, m, path, false);
  }
  const at = { el, path };
  say(
    ctx,
    'info',
    'import.match-table-converted',
    `<matchTable>${outcome ? ` of ${outcome}` : ''} is written as a qti-interpolation-table with the same result, because the QTI 3.0.1 schema does not allow a value as target-value of a match table.`,
    at,
  );
  const out: XmlNode[] = [];
  const entry = (k: number, v: string): XmlElement =>
    newElement(
      'qti-interpolation-table-entry',
      { 'source-value': String(k), 'target-value': v, 'include-boundary': 'true' },
      [],
    );
  for (const k of [...entries.keys()].sort((a, b) => b - a)) {
    if (!entries.has(k + 1)) out.push(entry(k + 1, def));
    out.push(entry(k, entries.get(k) ?? ''));
  }
  return [newElement('qti-interpolation-table', { 'default-value': def }, out)];
}

function convertInfoControl(
  el: XmlElement,
  ctx: Ctx,
  trail: readonly string[],
  path: string,
): XmlNode[] {
  const m = say(
    ctx,
    'warning',
    'import.element-replaced',
    `<infoControl> has no QTI 3.0.1 element; it is converted to a details element with its title as the summary.`,
    { el, path },
  );
  // 3.0 allows a details element in a div but not among the blocks of the item body itself.
  const wrapInDiv = !allowsChild(trail, 'details') && allowsChild(trail, 'div');
  const outer = wrapInDiv ? [...trail, 'div'] : trail;
  if (!allowsChild(outer, 'details')) {
    const text2 = `<infoControl> is not converted: QTI 3.0.1 does not allow details inside ${trail[trail.length - 1] ?? 'here'}.`;
    const failed: ImportMessage = {
      ...m,
      level: 'error',
      code: 'import.element-not-converted',
      text: text2,
    };
    ctx.messages.push(failed);
    const mk = marker(trail, withSource(ctx, failed, el), ctx);
    return mk ? [mk] : [];
  }
  const here = [...outer, 'details'];
  const seen = new Map<string, number>();
  const content: XmlNode[] = [];
  for (const child of el.children) {
    if (child.kind !== 'element') {
      content.push(child);
      continue;
    }
    const n = (seen.get(child.name) ?? 0) + 1;
    seen.set(child.name, n);
    const r = convertElement(child, ctx, here, path, n);
    content.push(...(Array.isArray(r) ? r : [r]));
  }
  const summary = newElement('summary', {}, [text(el.attributes['title'] ?? '')]);
  // A details element holds no text of its own: bare text goes in a block with what is around it.
  const bare = content.some(
    (c) => c.kind !== 'element' && 'value' in c && c.kind !== 'comment' && c.value.trim() !== '',
  );
  const body = bare && allowsChild(here, 'div') ? [newElement('div', {}, content)] : content;
  const details = newElement('details', {}, [summary, ...body]);
  return [wrapInDiv ? newElement('div', {}, [details]) : details];
}

/** What stands where an element could not be converted: a marker (and, for an information control, its content). */
function replacement(
  el: XmlElement,
  ctx: Ctx,
  trail: readonly string[],
  m: ImportMessage,
  path: string,
  keepContent: boolean,
): XmlNode[] {
  let keep: XmlNode[] = [];
  if (keepContent) {
    const seen = new Map<string, number>();
    for (const child of el.children) {
      if (child.kind !== 'element') {
        if (child.kind === 'text' && child.value.trim() === '') continue;
        keep.push(child);
        continue;
      }
      const n = (seen.get(child.name) ?? 0) + 1;
      seen.set(child.name, n);
      const r = convertElement(child, ctx, [...trail, 'div'], path, n);
      keep.push(...(Array.isArray(r) ? r : [r]));
    }
    if (!allowsChild(trail, 'div')) keep = [];
  }
  const mk = marker(trail, withSource(ctx, m, el), ctx, keep);
  return mk ? [mk] : [];
}

/** One message per part of the APIP information, at the first place it was seen. */
function apipNote(ctx: Ctx): ApipNote {
  const seen = new Set<string>();
  return (converted, part, el, path) => {
    const code = converted ? 'import.apip-converted' : 'import.apip-dropped';
    if (seen.has(`${code} ${part}`)) return;
    seen.add(`${code} ${part}`);
    const m = say(
      ctx,
      converted ? 'info' : 'warning',
      code,
      converted
        ? `APIP <${el.name}>: the ${part} information is now in QTI 3.0.1 form (catalog, class or companion materials).`
        : `APIP <${el.name}>: the ${part} information is not (fully) converted to QTI 3.0.1.`,
      { el, path },
    );
    ctx.messages[ctx.messages.indexOf(m)] = { ...m, part };
  };
}

function convertForeign(el: XmlElement, ctx: Ctx, path: string): XmlNode {
  if (el.ns === NS_APIP) {
    if (!ctx.apip?.has(el)) apipNote(ctx)(false, 'other', el, path);
    return text('');
  }
  const ns = el.ns === null ? null : (NAMESPACE_MOVED[el.ns] ?? el.ns);
  const namespaces: Record<string, string> = {};
  for (const [p, uri] of Object.entries(el.namespaces)) namespaces[p] = NAMESPACE_MOVED[uri] ?? uri;
  const seen = new Map<string, number>();
  const children = el.children.flatMap((c): XmlNode[] => {
    if (c.kind !== 'element') return [c];
    const n = (seen.get(c.name) ?? 0) + 1;
    seen.set(c.name, n);
    const r = convertForeign(c, ctx, pathOf(path, c, n));
    return [r];
  });
  return { ...el, ns, namespaces, children };
}

const valueFits = (rule: 'non-negative-integer' | 'non-negative-number', raw: string): boolean =>
  rule === 'non-negative-integer'
    ? /^\+?\d+$/.test(raw.trim())
    : raw.trim() !== '' && Number.isFinite(Number(raw)) && Number(raw) >= 0;

/**
 * A value for an attribute that 3.0 requires and 2.x left out. Only where the rest of the element
 * says what it must be: a rubric block for the scorer only is a scoring rubric, any other is
 * instructions (the two purposes the 3.0 implementation guide names for item rubrics).
 */
function deriveRequired(
  element: string,
  attr: string,
  written: Readonly<Record<string, string>>,
): string | undefined {
  if (element === 'rubricBlock' && attr === 'use')
    return (written['view'] ?? '').trim() === 'scorer' ? 'scoring' : 'instructions';
  return undefined;
}

// ---- attributes ------------------------------------------------------------------------------

function convertAttributes(
  el: XmlElement,
  target: string,
  trail: readonly string[],
  ctx: Ctx,
  path: string,
  isRoot: boolean,
  invalid: string[],
): Record<string, string> {
  const out: Record<string, string> = {};
  const info = attributesOf(target);
  const known = new Set(info?.all.map((a) => a.name) ?? []);
  const removed = ATTRIBUTE_REMOVED[el.name] ?? [];
  const renames = ATTRIBUTE_RENAME[el.name] ?? {};
  const valueRules = NON_NEGATIVE[el.name] ?? {};

  for (const [qname, raw] of Object.entries(el.attributes)) {
    if (raw === undefined) continue;
    const at = { el, path, attribute: qname, was: raw };
    if (qname === 'xsi:schemaLocation') continue; // written for the root below
    if (qname === 'xsi:noNamespaceSchemaLocation') continue;
    if (qname.includes(':')) {
      out[qname] = raw; // xml:lang, xml:base, other namespaces
      continue;
    }
    if (ATTRIBUTE_REMOVED_SILENT[el.name]?.includes(qname)) continue; // had no effect
    if (removed.includes(qname)) {
      say(
        ctx,
        'warning',
        'import.attribute-not-converted',
        `The attribute ${qname} of <${el.name}> is not converted: QTI 3.0.1 no longer has it.`,
        at,
      );
      continue;
    }
    const to = renames[qname] ?? kebab(qname);
    if (renames[qname] !== undefined)
      say(
        ctx,
        'info',
        'import.attribute-renamed',
        `The attribute ${qname} of <${el.name}> is called ${to} in QTI 3.0.1.`,
        at,
      );
    if (!known.has(to) && !(info?.dataAttributes && isDataAttributeName(to))) {
      say(
        ctx,
        'warning',
        'import.attribute-not-converted',
        `The attribute ${qname} of <${el.name}> is not converted: QTI 3.0.1 has no attribute ${to} here.`,
        at,
      );
      continue;
    }
    const mapped = VALUE_MAP[qname]?.[raw];
    if (mapped !== undefined) {
      say(
        ctx,
        'warning',
        'import.value-replaced',
        `The value "${raw}" of ${qname} is not in QTI 3.0.1 (ARIA 1.2 removed it); "${mapped}" is written instead.`,
        at,
      );
      out[to] = mapped;
      continue;
    }
    if (VALUES_NOT_ALLOWED[qname]?.includes(raw)) {
      say(
        ctx,
        'warning',
        'import.value-not-converted',
        `The value "${raw}" of ${qname} is not allowed in QTI 3.0.1; the attribute is left out.`,
        at,
      );
      continue;
    }
    const rule = valueRules[qname];
    if (rule !== undefined && !valueFits(rule, raw)) {
      const what =
        rule === 'non-negative-integer' ? 'a whole number of 0 or more' : 'a number of 0 or more';
      if (info?.all.find((a) => a.name === to)?.required) {
        // A required attribute cannot be left out: the element is not converted (see the caller).
        invalid.push(qname);
        continue;
      } else {
        say(
          ctx,
          'warning',
          'import.value-not-converted',
          `The value "${raw}" of ${qname} is not ${what}, which QTI 3.0.1 requires; the attribute is left out.`,
          at,
        );
        continue;
      }
    }
    if (el.name === 'rubricBlock' && to === 'use') {
      // An empty purpose counts as none: it is derived below, with its warning.
      if (raw.trim() === '') continue;
      const use = rubricUse(raw);
      if (use !== raw)
        say(
          ctx,
          'info',
          'import.value-replaced',
          `The value "${raw}" of use is not one of QTI 3.0.1; "${use}" is written instead.`,
          at,
        );
      out[to] = use;
      continue;
    }
    if (to === 'id') {
      if (ctx.ids.has(raw)) {
        say(
          ctx,
          'warning',
          'import.id-duplicate',
          `The id "${raw}" is used more than once; QTI 3.0.1 requires it to be unique, so this one is left out.`,
          at,
        );
        continue;
      }
      ctx.ids.add(raw);
    }
    if (to === 'template' && el.name === 'responseProcessing') {
      const { uri, known: std } = convertTemplateUri(raw);
      if (uri !== raw)
        say(
          ctx,
          'info',
          'import.template-uri',
          `The response processing template ${raw} is ${uri} in QTI 3.0.1.`,
          at,
        );
      if (!std)
        say(
          ctx,
          'warning',
          'import.template-unknown',
          `The response processing template ${raw} is not one of the standard QTI 3.0.1 templates.`,
          at,
        );
      out[to] = uri;
      continue;
    }
    out[to] = raw;
  }

  const parent = trail[trail.length - 1];
  for (const [attr, parents] of Object.entries(REQUIRED_IN_3[el.name] ?? {})) {
    if (out[attr] !== undefined) continue;
    if (parents.length > 0 && (parent === undefined || !parents.includes(parent))) continue;
    const value = deriveRequired(el.name, attr, out);
    if (value === undefined) continue;
    out[attr] = value;
    say(
      ctx,
      'warning',
      'import.required-attribute-written',
      `<${el.name}> had no ${attr}, which QTI 3.0.1 requires here; ${attr}="${value}" is written, derived from the rest of the element. Check that it is the purpose you meant.`,
      { el, path, attribute: attr },
    );
  }

  if (isRoot) out['xsi:schemaLocation'] = `${QTI_ASI_NAMESPACE} ${ASI_SCHEMA_LOCATION}`;

  if (
    el.name === 'mapEntry' &&
    ctx.version === '2.1' &&
    el.attributes['caseSensitive'] === undefined
  )
    say(
      ctx,
      'warning',
      'import.value-undefined',
      `<mapEntry> has no caseSensitive; QTI 2.1 requires it in its information model but not in its schema, so the meaning is undefined. QTI 3.0.1 treats it as false.`,
      { el, path, attribute: 'caseSensitive' },
    );

  // 2.1 has no maxAssociations on a gap match, so no maximum. 2.2 added it with default 1, which
  // is also what 3.0.1 reads when it is absent (info§5.57.3, §5.60.2; ADR 0026).
  if (
    ctx.version === '2.1' &&
    GAP_MATCHES.has(el.name) &&
    el.attributes['maxAssociations'] === undefined
  ) {
    out['max-associations'] = '0';
    say(
      ctx,
      'info',
      'import.default-written',
      `QTI 2.1 sets no maximum on <${el.name}> and QTI 3.0.1 reads an absent max-associations as 1, so max-associations="0" (no maximum) is written out.`,
      { el, path, attribute: 'max-associations' },
    );
  }

  for (const [attr, { value, versions }] of Object.entries(WRITE_DEFAULTS[el.name] ?? {})) {
    if (out[attr] !== undefined || !versions.includes(ctx.version)) continue;
    out[attr] = value;
    const note =
      el.name === 'choiceInteraction'
        ? ''
        : ' The QTI 2.1 information model says 1 here; the schema is followed.';
    say(
      ctx,
      'info',
      'import.default-written',
      `<${el.name}> had no ${attr}; the QTI ${ctx.version} schema defaults it to ${value} but QTI 3.0.1 defaults to something else, so ${attr}="${value}" is written out.${note}`,
      { el, path, attribute: attr },
    );
  }
  return out;
}
