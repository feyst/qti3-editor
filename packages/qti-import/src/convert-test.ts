/**
 * Converts a QTI 2.1 or 2.2 test, a section file or a stimulus to QTI 3.0.1 (ADR 0063, step 3).
 *
 * The elements go through the same mapping as the items (`convertQti2`, class A to C, XSD-valid by
 * construction from the model's content models). What this file adds is what only a test has:
 *  - the CAT extension of 2.2 (`adaptiveItemSelection` in the IMS CAT namespace, in a `selection`) is
 *    `qti-adaptive-selection` in 3.0 with the same four references (class B, info);
 *  - an element of another vocabulary that 3.0 does not allow at that place is left out (class C,
 *    warning) instead of kept: a test has no content in which foreign markup may stand;
 *  - `itemSessionControl` attributes are written as they are, never with defaults (ADR 0063: an absent
 *    attribute stays absent).
 */
import {
  allowsChild,
  parseXml,
  QTI_ASI_NAMESPACE,
  serializeXml,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { convertQti2, type ConvertOptions } from './convert';
import { ELEMENT_MAP } from './generated/mapping';
import { makeReport, type ConvertResult, type ImportCode, type ImportMessage } from './report';

export type TestDocumentKind = 'test' | 'section' | 'stimulus';

const ROOT_OF: Readonly<Record<TestDocumentKind, string>> = {
  test: 'assessmentTest',
  section: 'assessmentSection',
  stimulus: 'assessmentStimulus',
};

/**
 * The namespaces 2.2 packages use for adaptive selection: that of IMS CAT, and the temporary one of
 * TAO in the official EchoAdapt example, with the same elements.
 */
const NS_CAT: ReadonlySet<string> = new Set([
  'https://purl.imsglobal.org/spec/cat/v1p0/schema/xsd/qtiv2-ais.xsd',
  'http://www.taotesting.com/xsd/ais_v1p0p0',
]);
const isCat = (el: XmlElement): boolean => NS_CAT.has(el.ns ?? '');
const CAT_ELEMENTS: Readonly<Record<string, string>> = {
  adaptiveEngineRef: 'qti-adaptive-engine-ref',
  adaptiveSettingsRef: 'qti-adaptive-settings-ref',
  qtiUsagedataRef: 'qti-usagedata-ref',
  qtiMetadataRef: 'qti-metadata-ref',
};

/** 3.0 name to 2.x name, for the path of a message. */
const NAME_IN_2 = new Map(Object.entries(ELEMENT_MAP).map(([from, to]) => [to, from]));

const kids = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

interface Pass {
  readonly messages: ImportMessage[];
}

function say(
  pass: Pass,
  level: ImportMessage['level'],
  code: ImportCode,
  text: string,
  el: XmlElement,
  path: string,
): void {
  pass.messages.push({ level, code, text, path, element: NAME_IN_2.get(el.name) ?? el.name });
}

function pathOf(parentPath: string, el: XmlElement, index: number): string {
  const name = NAME_IN_2.get(el.name) ?? el.name;
  return `${parentPath}/${name}${index > 1 ? `[${String(index)}]` : ''}`;
}

const asi = (
  name: string,
  attributes: Record<string, string>,
  children: XmlNode[] = [],
): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: QTI_ASI_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});

/** `<qti-selection><adaptiveItemSelection>...` of the converted tree becomes `qti-adaptive-selection`. */
function adaptiveOf(sel: XmlElement, path: string, pass: Pass): XmlElement | undefined {
  const cat = kids(sel).find((c) => isCat(c) && c.name === 'adaptiveItemSelection');
  if (!cat) return undefined;
  const refs: XmlElement[] = [];
  for (const c of kids(cat)) {
    const to = isCat(c) ? CAT_ELEMENTS[c.name] : undefined;
    if (to === undefined) {
      say(
        pass,
        'warning',
        'import.foreign-dropped',
        `<${c.name}> in the adaptive selection has no counterpart in QTI 3.0.1 and is left out.`,
        c,
        `${path}/${c.name}`,
      );
      continue;
    }
    const attributes: Record<string, string> = {};
    for (const a of ['identifier', 'href']) {
      const v = c.attributes[a];
      if (v !== undefined) attributes[a] = v;
    }
    refs.push(asi(to, attributes));
  }
  say(
    pass,
    'info',
    'import.adaptive-selection',
    'The adaptive item selection (IMS CAT) is a qti-adaptive-selection in QTI 3.0.1.',
    sel,
    path,
  );
  return asi('qti-adaptive-selection', {}, refs);
}

/**
 * Walks the converted tree. A foreign element the 3.0 content model of its parent does not allow is
 * dropped; the CAT selection is rewritten.
 */
function walk(el: XmlElement, path: string, pass: Pass): XmlElement {
  const seen = new Map<string, number>();
  const out: XmlNode[] = [];
  let adaptive = false;
  for (const child of el.children) {
    if (child.kind !== 'element') {
      out.push(child);
      continue;
    }
    const n = (seen.get(child.name) ?? 0) + 1;
    seen.set(child.name, n);
    const cpath = pathOf(path, child, n);
    if (child.ns === QTI_ASI_NAMESPACE) {
      if (child.name === 'qti-selection') {
        const a = adaptiveOf(child, cpath, pass);
        if (a) {
          adaptive = true;
          out.push(a);
          continue;
        }
      }
      out.push(walk(child, cpath, pass));
    } else if (
      el.ns === QTI_ASI_NAMESPACE &&
      !allowsChild(el.name, { name: child.name, ns: child.ns })
    ) {
      say(
        pass,
        'warning',
        'import.foreign-dropped',
        `<${child.name}> (${child.ns ?? 'no namespace'}) is not allowed here in QTI 3.0.1 and is left out.`,
        child,
        cpath,
      );
    } else out.push(child);
  }
  if (adaptive) {
    // `qti-adaptive-selection` stands instead of `qti-selection` and `qti-ordering`.
    const keep = out.filter((c) => !(c.kind === 'element' && c.name === 'qti-ordering'));
    if (keep.length !== out.length)
      say(
        pass,
        'warning',
        'import.child-not-allowed',
        'QTI 3.0.1 does not allow qti-ordering next to qti-adaptive-selection; the ordering is left out.',
        el,
        path,
      );
    return { ...el, children: keep };
  }
  return { ...el, children: out };
}

/** Converts a test, section file or stimulus of QTI 2.1 or 2.2. */
export function convertTestDocument(
  input: string,
  kind: TestDocumentKind,
  options: ConvertOptions = {},
): ConvertResult {
  const root = ROOT_OF[kind];
  const r = convertQti2(input, options, [root]);
  if (r.output === null) {
    // The wrong root gets a message that names the kind that was asked for.
    const wrong = r.report.messages.find(
      (m) => m.code === 'import.unsupported-root' && m.variant !== 'failed',
    );
    if (wrong) {
      const given = parseXml(input).root.name;
      return {
        output: null,
        report: makeReport(r.report.version, [
          {
            level: 'error',
            code: 'import.wrong-root',
            path: '/',
            kind: kind === 'stimulus' ? 'shared text' : kind,
            text: `A <${given}> was given where a ${kind} (<${root}>) was expected.`,
          },
        ]),
      };
    }
    return r;
  }
  const doc: XmlDocument = parseXml(r.output);
  const pass: Pass = { messages: [] };
  const top = walk(doc.root, pathOf('', doc.root, 1), pass);
  if (pass.messages.length === 0) return r;
  return {
    output: serializeXml({ ...doc, root: top }),
    report: makeReport(r.report.version, [...r.report.messages, ...pass.messages]),
  };
}

export const convertTest2 = (input: string, options?: ConvertOptions): ConvertResult =>
  convertTestDocument(input, 'test', options);
export const convertSection2 = (input: string, options?: ConvertOptions): ConvertResult =>
  convertTestDocument(input, 'section', options);
export const convertStimulus2 = (input: string, options?: ConvertOptions): ConvertResult =>
  convertTestDocument(input, 'stimulus', options);
