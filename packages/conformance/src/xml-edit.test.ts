import {
  parseDocument,
  prettyXml,
  prettyXmlNodes,
  inScopeNamespaces,
  serializeXml,
  validation,
  type XmlDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { describe, expect } from 'vitest';
import {
  readExample,
  selectExamples,
  skipWithoutSpec,
  specTest,
  validateQtiAll,
  versionFor,
  type Example,
} from './index';

// ADR 0059 step 5, the model part: checkXmlEdit (Edit XML) on every official ASI example. The
// e2e tests of the XML view and the dialog follow with step 3 and 4.
// - a text that was not changed is `unchanged` (the same document: no undo step, same bytes);
// - a typing error is a parse error on the right line and column;
// - an invalid attribute value is exactly one new XSD error, and Apply is not possible;
// - a valid change goes there and back: the result is what was typed, in the original layout,
//   and still valid against the XSD (conf§4.2).

const KINDS = ['item', 'stimulus', 'test', 'section'] as const;
const examples = (): Example[] => selectExamples({ kind: [...KINDS] });

/** Runs `check` on every example; returns the failures as `id: message`. */
function failures(
  list: readonly Example[],
  check: (doc: XmlDocument, e: Example) => string | null,
): string[] {
  const out: string[] = [];
  for (const e of list) {
    try {
      const problem = check(parseDocument(readExample(e)), e);
      if (problem) out.push(`${e.id}: ${problem}`);
    } catch (err) {
      out.push(`${e.id}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return out;
}

function elements(el: XmlElement, out: XmlElement[] = []): XmlElement[] {
  out.push(el);
  for (const c of el.children) if (c.kind === 'element') elements(c, out);
  return out;
}

/** 1-based line and column of an offset in a text with `\n` line ends. */
function lineColumn(text: string, offset: number): { line: number; column: number } {
  const before = text.slice(0, offset);
  return { line: before.split('\n').length, column: offset - before.lastIndexOf('\n') };
}

/** The same document with one attribute of one element set (by position in document order). */
function withAttribute(doc: XmlDocument, index: number, name: string, value: string): XmlDocument {
  const copy = structuredClone(doc);
  const el = elements(copy.root)[index] as XmlElement;
  el.attributes[name] = value;
  return copy;
}

/** Attributes with a simple type, and a value that type does not allow. */
const INVALID_VALUE: Readonly<Record<string, string>> = {
  'time-dependent': 'maybe',
  adaptive: 'maybe',
  visible: 'maybe',
  'keep-together': 'maybe',
  'navigation-mode': 'sideways',
  'submission-mode': 'later',
  cardinality: 'several',
  'base-type': 'text',
  'max-choices': 'many',
  'min-choices': 'few',
  shuffle: 'maybe',
};

describe.skipIf(skipWithoutSpec('examples'))('Edit XML on the official examples (ADR 0059)', () => {
  specTest(
    ['conf§4.2', 'info§4.1#Root_AssessmentItem', 'info§4.4#Root_AssessmentTest'],
    'a text that was not changed is unchanged and can be applied (also with errors that came in)',
    () => {
      const bad = failures(examples(), (doc) => {
        const r = validation.checkXmlEdit(doc, prettyXml(doc));
        if (!r.unchanged || r.doc !== doc) return 'not unchanged';
        if (!r.canApply) {
          return `blocked: ${r.problems.find((p) => p.blocking)?.messageKey ?? '?'}`;
        }
        return null;
      });
      expect(bad).toEqual([]);
    },
    600_000,
  );

  specTest(
    ['conf§4.2', 'info§4.2#Root_AssessmentSection', 'info§4.3#Root_AssessmentStimulus'],
    'a typing error in an end tag is one parse error on its line and column',
    () => {
      const bad = failures(examples(), (doc) => {
        const text = prettyXml(doc);
        // The first end tag after the root's start tag, not one inside a comment or CDATA.
        const masked = text.replace(/<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>/g, (m) =>
          ' '.repeat(m.length),
        );
        const at = masked.indexOf('</', masked.indexOf(`<${doc.root.name}`));
        const typo = `${text.slice(0, at + 2)}x${text.slice(at + 2)}`;
        const r = validation.checkXmlEdit(doc, typo);
        const [p, ...more] = r.problems;
        const want = lineColumn(typo, at);
        if (r.canApply || r.doc || more.length > 0) return 'not exactly one blocking problem';
        if (p?.messageKey !== 'xmlEdit.parse.mismatched-end-tag')
          return `message ${p?.messageKey ?? '?'}`;
        if (p.line !== want.line || p.column !== want.column)
          return `at ${String(p.line)}:${String(p.column)}, expected ${String(want.line)}:${String(want.column)}`;
        return null;
      });
      expect(bad).toEqual([]);
    },
    600_000,
  );

  specTest(
    ['conf§4.2', 'info§4.1#Root_AssessmentItem', 'info§4.4#Root_AssessmentTest'],
    'an invalid attribute value is exactly one new XSD error, at the attribute, and blocks Apply',
    () => {
      let tried = 0;
      const bad = failures(examples(), (doc) => {
        const all = elements(doc.root);
        const index = all.findIndex((el) =>
          Object.keys(el.attributes).some((a) => a in INVALID_VALUE),
        );
        if (index === -1) return null;
        const name =
          Object.keys(all[index]?.attributes ?? {}).find((a) => a in INVALID_VALUE) ?? '';
        const value = INVALID_VALUE[name] ?? '';
        tried++;
        const text = prettyXml(withAttribute(doc, index, name, value));
        const r = validation.checkXmlEdit(doc, text);
        const xsd = r.problems.filter((p) => p.blocking && p.problem?.ruleId === 'XSD');
        if (r.canApply) return `${name}="${value}" can be applied`;
        if (xsd.length !== 1) return `${String(xsd.length)} new XSD errors for ${name}="${value}"`;
        const [p] = xsd;
        if (p?.from === undefined || !text.slice(p.from, p.to).startsWith(`${name}="${value}"`))
          return `points at "${p?.from === undefined ? '' : text.slice(p.from, p.to)}"`;
        if (p.line !== lineColumn(text, p.from).line) return 'wrong line';
        return null;
      });
      expect(bad).toEqual([]);
      // Nearly every example has such an attribute; a silent zero would prove nothing.
      expect(tried).toBeGreaterThan(examples().length * 0.9);
    },
    600_000,
  );

  specTest(
    ['conf§4.2', 'info§4.1#Root_AssessmentItem', 'info§4.3#Root_AssessmentStimulus'],
    'a valid change goes there and back: what was typed, in the original layout, then unchanged',
    () => {
      const bad = failures(examples(), (doc) => {
        const expected = structuredClone(doc);
        expected.root.attributes['title'] = 'Changed in the XML view';
        const r = validation.checkXmlEdit(doc, prettyXml(expected));
        if (!r.canApply || !r.doc || r.unchanged) return 'cannot apply';
        if (serializeXml(r.doc) !== serializeXml(expected))
          return 'result differs from what was typed';
        const again = validation.checkXmlEdit(r.doc, prettyXml(r.doc));
        if (!again.unchanged) return 'the result does not come back unchanged';
        return null;
      });
      expect(bad).toEqual([]);
    },
    600_000,
  );

  specTest(
    ['conf§4.2', 'info§4.1#Root_AssessmentItem'],
    'after a valid change the document is still valid against the XSD it declares',
    async () => {
      const list = selectExamples({ kind: [...KINDS], valid: true });
      const outputs = list.map((e) => {
        const doc = parseDocument(readExample(e));
        const expected = structuredClone(doc);
        expected.root.attributes['title'] = 'Changed in the XML view';
        return serializeXml(validation.checkXmlEdit(doc, prettyXml(expected)).doc ?? doc);
      });
      const results = await Promise.all(
        outputs.map((xml, i) =>
          validateQtiAll([xml], { version: versionFor(list[i] as Example) }).then((v) => v[0]),
        ),
      );
      const bad = results.flatMap((v, i) =>
        v?.valid ? [] : [`${list[i]?.id ?? '?'}: ${v?.errors[0]?.message ?? 'no result'}`],
      );
      expect(bad).toEqual([]);
    },
    600_000,
  );

  specTest(
    ['conf§4.2', 'info§5.79#Data_ItemBody'],
    'Edit XML of selection: every interaction as a fragment comes back unchanged',
    () => {
      let fragments = 0;
      const bad = failures(selectExamples({ kind: 'item' }), (doc) => {
        const paths = validation.buildPaths(doc.root);
        for (const parent of elements(doc.root)) {
          for (const el of parent.children) {
            if (el.kind !== 'element' || !el.name.endsWith('-interaction')) continue;
            const steps = paths.get(el);
            const scope = inScopeNamespaces(doc.root, el);
            if (!steps || !scope) return `no path to ${el.name}`;
            fragments++;
            const text = prettyXmlNodes([el], { parent, scope });
            const r = validation.checkXmlEdit(doc, text, { target: { steps } });
            if (!r.unchanged) {
              return `${el.name}: ${r.problems.find((p) => p.blocking)?.messageKey ?? 'changed'}`;
            }
          }
        }
        return null;
      });
      expect(bad).toEqual([]);
      expect(fragments).toBeGreaterThan(200);
    },
    600_000,
  );
});
