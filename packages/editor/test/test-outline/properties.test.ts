// Test › Properties writes the properties of the test composer to XML (matrix group toets, ADR 0046):
// each property is set through the function the Properties panel calls, written, read back and checked
// against the ASI 3.0.1 XSD (one batch at the end; xmllint is slow to start).
import { getAttribute, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { testOutline as T } from '../../src';
import { validateXsd } from '../helpers';

const BASE = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd"
  identifier="t" title="Test">
  <qti-test-part identifier="p1" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="A" title="Section A" visible="true">
      <qti-assessment-item-ref identifier="q1" href="items/q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="items/q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;

const all = { show: 'all' as const, collapsed: new Set<string>() };
const pathOf = (doc: T.TestDocument, id: string): T.NodePath => {
  const found = T.outlineRows(doc, all).find((r) => r.identifier === id);
  if (!found) throw new Error(`no row ${id}`);
  return found.path;
};
const elementOf = (doc: T.TestDocument, id: string): XmlElement => {
  const el = T.elementAt(doc, pathOf(doc, id));
  if (!el) throw new Error(`no element ${id}`);
  return el;
};
const child = (el: XmlElement, name: string): XmlElement | undefined => T.qtiChild(el, name);

const written: Record<string, string> = {};
/** Writes the test, keeps it for the XSD batch and reads it back (as opening the file would). */
function roundTrip(name: string, doc: T.TestDocument): T.TestDocument {
  const xml = T.writeTestDocument(doc);
  written[name] = xml;
  return T.readTestDocument(xml);
}

interface Case {
  /** The spec paragraph the property comes from. */
  spec: string;
  property: string;
  /** Sets the property as Properties does and returns the test. */
  set: (doc: T.TestDocument) => T.TestDocument;
  /** Reads the property from the test read back. */
  read: (doc: T.TestDocument) => string | undefined;
  expected: string;
}

const setAttr =
  (id: string, name: string, value: string) =>
  (doc: T.TestDocument): T.TestDocument =>
    T.setNodeAttribute(doc, pathOf(doc, id), name, value).doc;
const attrOf =
  (id: string, name: string) =>
  (doc: T.TestDocument): string | undefined =>
    getAttribute(elementOf(doc, id), name);
const session =
  (id: string, attr: T.SessionAttr, value: string) =>
  (doc: T.TestDocument): T.TestDocument =>
    T.setSessionSetting(doc, pathOf(doc, id), attr, value).doc;
const sessionOf =
  (id: string, attr: string) =>
  (doc: T.TestDocument): string | undefined => {
    const control = child(elementOf(doc, id), 'qti-item-session-control');
    return control ? getAttribute(control, attr) : undefined;
  };
const withEngine = (doc: T.TestDocument): T.TestDocument =>
  T.setAdaptiveRef(doc, pathOf(doc, 'A'), 'engine', {
    identifier: 'engine',
    href: 'adaptive/engine.xml',
  }).doc;
const metadataOf =
  (attr: 'identifier' | 'href') =>
  (doc: T.TestDocument): string | undefined => {
    const adaptive = child(elementOf(doc, 'A'), 'qti-adaptive-selection');
    const ref = adaptive && child(adaptive, 'qti-metadata-ref');
    return ref ? getAttribute(ref, attr) : undefined;
  };

const CASES: Case[] = [
  // item ref
  {
    spec: 'info§5.6.2',
    property: 'qti-assessment-item-ref required',
    set: setAttr('q1', 'required', 'true'),
    read: attrOf('q1', 'required'),
    expected: 'true',
  },
  {
    spec: 'info§5.6.3',
    property: 'qti-assessment-item-ref fixed',
    set: setAttr('q1', 'fixed', 'true'),
    read: attrOf('q1', 'fixed'),
    expected: 'true',
  },
  {
    spec: 'info§5.6.6',
    property: 'qti-assessment-item-ref category',
    set: setAttr('q1', 'category', 'algebra geometry'),
    read: attrOf('q1', 'category'),
    expected: 'algebra geometry',
  },
  // section
  {
    spec: 'info§4.2.1',
    property: 'qti-assessment-section identifier',
    set: setAttr('A', 'identifier', 'part-one'),
    read: attrOf('part-one', 'identifier'),
    expected: 'part-one',
  },
  {
    spec: 'info§4.2.3',
    property: 'qti-assessment-section fixed',
    set: setAttr('A', 'fixed', 'true'),
    read: attrOf('A', 'fixed'),
    expected: 'true',
  },
  {
    spec: 'info§4.2.4',
    property: 'qti-assessment-section title',
    set: setAttr('A', 'title', 'Algebra'),
    read: attrOf('A', 'title'),
    expected: 'Algebra',
  },
  {
    spec: 'info§4.2.6',
    property: 'qti-assessment-section visible',
    set: setAttr('A', 'visible', 'false'),
    read: attrOf('A', 'visible'),
    expected: 'false',
  },
  {
    spec: 'info§4.2.7',
    property: 'qti-assessment-section keep-together',
    set: setAttr('A', 'keep-together', 'true'),
    read: attrOf('A', 'keep-together'),
    expected: 'true',
  },
  // test part
  {
    spec: 'info§5.159.1',
    property: 'qti-test-part identifier',
    set: setAttr('p1', 'identifier', 'part-2'),
    read: attrOf('part-2', 'identifier'),
    expected: 'part-2',
  },
  {
    spec: 'info§5.159.2',
    property: 'qti-test-part title',
    set: setAttr('p1', 'title', 'Part one'),
    read: attrOf('p1', 'title'),
    expected: 'Part one',
  },
  {
    spec: 'info§5.159.4',
    property: 'qti-test-part navigation-mode',
    set: setAttr('p1', 'navigation-mode', 'nonlinear'),
    read: attrOf('p1', 'navigation-mode'),
    expected: 'nonlinear',
  },
  // selection and ordering
  {
    spec: 'info§5.129.1',
    property: 'qti-selection select',
    set: (d) => T.setSelection(d, pathOf(d, 'A'), 1).doc,
    read: (d) => getAttribute(child(elementOf(d, 'A'), 'qti-selection') ?? d.root, 'select'),
    expected: '1',
  },
  {
    spec: 'info§5.129.2',
    property: 'qti-selection with-replacement',
    set: (d) => T.setSelection(d, pathOf(d, 'A'), 2, true).doc,
    read: (d) =>
      getAttribute(child(elementOf(d, 'A'), 'qti-selection') ?? d.root, 'with-replacement'),
    expected: 'true',
  },
  {
    spec: 'info§5.98.1',
    property: 'qti-ordering shuffle',
    set: (d) => T.setShuffle(d, pathOf(d, 'A'), true).doc,
    read: (d) => getAttribute(child(elementOf(d, 'A'), 'qti-ordering') ?? d.root, 'shuffle'),
    expected: 'true',
  },
  // item session control (on the part, the section and the item ref; the part is the sample)
  {
    spec: 'info§7.19.3',
    property: 'qti-item-session-control allow-review',
    set: session('p1', 'allow-review', 'false'),
    read: sessionOf('p1', 'allow-review'),
    expected: 'false',
  },
  {
    spec: 'info§7.19.4',
    property: 'qti-item-session-control show-solution',
    set: session('A', 'show-solution', 'true'),
    read: sessionOf('A', 'show-solution'),
    expected: 'true',
  },
  {
    spec: 'info§7.19.5',
    property: 'qti-item-session-control allow-comment',
    set: session('q2', 'allow-comment', 'true'),
    read: sessionOf('q2', 'allow-comment'),
    expected: 'true',
  },
  {
    spec: 'info§7.19.7',
    property: 'qti-item-session-control validate-responses',
    set: session('p1', 'validate-responses', 'true'),
    read: sessionOf('p1', 'validate-responses'),
    expected: 'true',
  },
  // The rows the e2e test-outline flows covered alone before the e2e suite was pruned (gebied 8).
  {
    spec: 'info§4.4.2',
    property: 'qti-assessment-test title',
    set: (d) => T.setNodeAttribute(d, [], 'title', 'Final exam').doc,
    read: (d) => getAttribute(d.root, 'title'),
    expected: 'Final exam',
  },
  {
    spec: 'info§5.159.5',
    property: 'qti-test-part submission-mode',
    set: setAttr('p1', 'submission-mode', 'simultaneous'),
    read: attrOf('p1', 'submission-mode'),
    expected: 'simultaneous',
  },
  {
    spec: 'info§5.6.1',
    property: 'qti-assessment-item-ref identifier',
    set: setAttr('q1', 'identifier', 'water'),
    read: attrOf('water', 'identifier'),
    expected: 'water',
  },
  {
    spec: 'info§7.19.1',
    property: 'qti-item-session-control max-attempts',
    set: session('A', 'max-attempts', '3'),
    read: sessionOf('A', 'max-attempts'),
    expected: '3',
  },
  {
    spec: 'info§7.19.2',
    property: 'qti-item-session-control show-feedback',
    set: session('q1', 'show-feedback', 'true'),
    read: sessionOf('q1', 'show-feedback'),
    expected: 'true',
  },
  {
    spec: 'info§5.157.5',
    property: 'qti-test-feedback title',
    set: (d) =>
      T.setFeedback(d, {
        identifier: 'FB_1',
        outcomeIdentifier: 'FEEDBACK',
        access: 'atEnd',
        showHide: 'show',
        title: 'Well done',
        partId: null,
      }).doc,
    read: (d) => {
      const fb = T.feedbackElement(d, 'FB_1');
      return fb ? getAttribute(fb, 'title') : undefined;
    },
    expected: 'Well done',
  },
  // metadata ref of the adaptive selection
  {
    spec: 'info§7.3.1',
    property: 'qti-metadata-ref identifier',
    set: (d) =>
      T.setAdaptiveRef(withEngine(d), pathOf(d, 'A'), 'metadata', {
        identifier: 'meta',
        href: 'adaptive/meta.xml',
      }).doc,
    read: metadataOf('identifier'),
    expected: 'meta',
  },
  {
    spec: 'info§7.3.2',
    property: 'qti-metadata-ref href',
    set: (d) =>
      T.setAdaptiveRef(withEngine(d), pathOf(d, 'A'), 'metadata', {
        identifier: 'meta',
        href: 'adaptive/meta.xml',
      }).doc,
    read: metadataOf('href'),
    expected: 'adaptive/meta.xml',
  },
];

describe('Test › Properties: each property of the composer is written, read back and XSD-valid (asi-3.0.1)', () => {
  it.each(CASES)('$spec $property', ({ spec, property, set, read, expected }) => {
    const doc = set(T.readTestDocument(BASE));
    const back = roundTrip(`${spec} ${property}`, doc);
    expect(read(back)).toBe(expected);
  });

  it('info§4.4.4, info§4.4.5 qti-assessment-test tool-name and tool-version: a new test carries the tool', () => {
    const doc = T.newTestDocument({
      identifier: 'n',
      title: 'New',
      toolName: 'QTI 3 Editor',
      toolVersion: '1.2.3',
    });
    const back = roundTrip('info§4.4.4 info§4.4.5 tool', doc);
    expect(getAttribute(back.root, 'tool-name')).toBe('QTI 3 Editor');
    expect(getAttribute(back.root, 'tool-version')).toBe('1.2.3');
  });

  it('is XSD-valid (one batch)', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(20);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
