import { describe, expect, it } from 'vitest';
import {
  isInOrder,
  parseXml,
  QTI_ASI_NAMESPACE,
  readStylesheets,
  serializeXml,
  writeStylesheets,
  type XmlElement,
} from '../src';
import { validateXsd } from './helpers/validate';

/** info§7.36 qti-stylesheet: href and type required, media and title optional; XSD StyleSheetDType. */
const NS = QTI_ASI_NAMESPACE;
const item = `<qti-assessment-item xmlns="${NS}" identifier="i" title="i" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-stylesheet href="a.css" type="text/css"/>
  <qti-item-body><p>x</p></qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`;
const stimulus = `<qti-assessment-stimulus xmlns="${NS}" identifier="s" title="s">
  <qti-stimulus-body><p>x</p></qti-stimulus-body>
</qti-assessment-stimulus>`;
const test = `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="S" visible="true"/>
  </qti-test-part>
</qti-assessment-test>`;

const names = (e: XmlElement): string[] =>
  e.children.flatMap((c) => (c.kind === 'element' ? [c.name] : []));

async function valid(doc: ReturnType<typeof parseXml>, root: XmlElement): Promise<void> {
  const r = await validateXsd({ 'x.xml': serializeXml({ ...doc, root }) });
  expect(r['x.xml']?.errors).toEqual([]);
}

describe('stylesheets of an item, a stimulus and a test', () => {
  it('[asi-3.0.1:qti-stylesheet] reads href, type, media and title in order', () => {
    const doc = parseXml(item);
    expect(readStylesheets(doc.root)).toEqual([
      { href: 'a.css', type: 'text/css', media: '', title: '' },
    ]);
  });

  it('[asi-3.0.1:qti-stylesheet] an item gets its sheets before the body, after the declarations, XSD-valid', async () => {
    const doc = parseXml(item);
    const root = writeStylesheets(doc.root, [
      { href: 'a.css', type: 'text/css', media: '', title: '' },
      { href: 'print.css', type: '', media: 'print', title: 'Print' },
      { href: '  ', type: 'text/css', media: '', title: '' },
    ]);
    expect(names(root)).toEqual([
      'qti-response-declaration',
      'qti-outcome-declaration',
      'qti-stylesheet',
      'qti-stylesheet',
      'qti-item-body',
      'qti-response-processing',
    ]);
    expect(readStylesheets(root)[1]).toEqual({
      href: 'print.css',
      type: 'text/css',
      media: 'print',
      title: 'Print',
    });
    expect(isInOrder(root)).toBe(true);
    await valid(doc, root);
  });

  it('[asi-3.0.1:qti-stylesheet] nothing changed: the same tree comes back; a changed list keeps the elements of unchanged rows', () => {
    const doc = parseXml(item);
    const before = serializeXml(doc);
    const first = doc.root.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-stylesheet',
    );
    const root = writeStylesheets(doc.root, readStylesheets(doc.root));
    expect(root).toBe(doc.root);
    const more = writeStylesheets(doc.root, [
      ...readStylesheets(doc.root),
      { href: 'b.css', type: 'text/css', media: '', title: '' },
    ]);
    expect(more.children).toContain(first);
    expect(serializeXml(doc)).toBe(before);
  });

  it('[asi-3.0.1:qti-stylesheet] an item with no sheets: none are written, and all can be removed', async () => {
    const doc = parseXml(item);
    const root = writeStylesheets(doc.root, []);
    expect(names(root)).not.toContain('qti-stylesheet');
    await valid(doc, root);
  });

  it('[asi-3.0.1:qti-stylesheet] a stimulus gets its sheet before the stimulus body, XSD-valid', async () => {
    const doc = parseXml(stimulus);
    const root = writeStylesheets(doc.root, [
      { href: 'style.css', type: 'text/css', media: '', title: '' },
    ]);
    expect(names(root)).toEqual(['qti-stylesheet', 'qti-stimulus-body']);
    await valid(doc, root);
  });

  it('[asi-3.0.1:qti-stylesheet] a test gets its sheets after the declarations, before the parts, XSD-valid', async () => {
    const doc = parseXml(test);
    const root = writeStylesheets(doc.root, [
      { href: 'test.css', type: 'text/css', media: '', title: '' },
    ]);
    expect(names(root)).toEqual(['qti-outcome-declaration', 'qti-stylesheet', 'qti-test-part']);
    await valid(doc, root);
  });
});

/**
 * The other places where the XSD allows a `qti-stylesheet`: kept as they are (ADR 0013), no UI.
 * The element comes first in each of them, in a PCI after its markup.
 */
describe('stylesheets elsewhere are kept', () => {
  // the serializer writes the attributes in alphabetical order
  const SHEET = '<qti-stylesheet href="x.css" media="print" type="text/css"/>';
  const itemWith = (
    body: string,
    tail = '',
  ): string => `<qti-assessment-item xmlns="${NS}" identifier="i" title="i" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>
  <qti-item-body>${body}</qti-item-body>
  ${tail}
</qti-assessment-item>`;
  const testWith = (
    inner: string,
  ): string => `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="S" visible="true">${inner}</qti-assessment-section>
  </qti-test-part>
</qti-assessment-test>`;
  const cases: Array<[string, string]> = [
    [
      'qti-modal-feedback',
      itemWith(
        '<p>x</p>',
        `<qti-modal-feedback outcome-identifier="FB" identifier="a" show-hide="show" title="t">${SHEET}<qti-content-body><p>f</p></qti-content-body></qti-modal-feedback>`,
      ),
    ],
    [
      'qti-feedback-block',
      itemWith(
        `<qti-feedback-block outcome-identifier="FB" identifier="a" show-hide="show">${SHEET}<qti-content-body><p>f</p></qti-content-body></qti-feedback-block>`,
      ),
    ],
    [
      'qti-template-block',
      itemWith(
        `<qti-template-block template-identifier="T" identifier="a" show-hide="show">${SHEET}<qti-content-body><p>f</p></qti-content-body></qti-template-block>`,
      ),
    ],
    [
      'qti-rubric-block',
      testWith(
        `<qti-rubric-block view="candidate">${SHEET}<qti-content-body><p>r</p></qti-content-body></qti-rubric-block>`,
      ),
    ],
    [
      'qti-test-feedback',
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
  <qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>
  <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="S" visible="true"/>
  </qti-test-part>
  <qti-test-feedback outcome-identifier="FB" identifier="a" access="atEnd" show-hide="show">${SHEET}<qti-content-body><p>r</p></qti-content-body></qti-test-feedback>
</qti-assessment-test>`,
    ],
    [
      'qti-portable-custom-interaction',
      itemWith(
        `<qti-portable-custom-interaction response-identifier="RESPONSE" module="m" custom-interaction-type-identifier="urn:x"><qti-interaction-modules><qti-interaction-module id="m" primary-path="m.js"/></qti-interaction-modules><qti-interaction-markup><p>m</p></qti-interaction-markup>${SHEET}</qti-portable-custom-interaction>`,
      ),
    ],
  ];
  for (const [parent, xml] of cases)
    it(`[asi-3.0.1:qti-stylesheet] in ${parent}: parsed and written back unchanged, still XSD-valid`, async () => {
      const doc = parseXml(xml);
      expect(serializeXml(doc)).toContain(SHEET);
      expect(serializeXml(parseXml(serializeXml(doc)))).toBe(serializeXml(doc));
      const r = await validateXsd({ 'x.xml': serializeXml(doc) });
      expect(r['x.xml']?.errors).toEqual([]);
    });
});
