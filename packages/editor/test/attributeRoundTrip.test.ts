import {
  cp,
  parseItem,
  parseXml,
  serializeItem,
  serializeXml,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { flowDoc } from '../src/view/flowDoc';
import { flowItem, flowNodes } from '../src/view/flowItem';
import { sharedText } from '../src';
import { applyDocToItem } from '../src/page/mapping';
import { initialDoc, writeItem } from '../src/view/itemBridge';
import {
  isSectionFileXml,
  readSectionFileDocument,
  readTestDocument,
  sectionFileXml,
  writeTestDocument,
} from '../src/test-outline';
import {
  attributeRoundTripCases,
  runAttributeRoundTrip,
} from '../../conformance/src/attribute-roundtrip';

// Layer 2 of 06-teststrategie through the editor: the attribute round trip of the conformance package, with the
// document opened as the editor opens it and written back as Save writes it (no change in between). Every
// attribute the XSD allows on an element must come back with its value. Each kind of document has its own
// bridge: items (the page), tests and section files (the test outline). A shared text goes through the save of the shared-text view.
function saveItem(xml: string): string {
  const original = parseItem(xml);
  return serializeItem(writeItem(original, initialDoc(original)), { asiVersion: 'preserve' });
}

/**
 * A shared text as the page edits it (SharedTextView): the body is the flow of a pseudo item, written back
 * with `use: 'stimulus'` and put into the stimulus file by `setSharedTextBody`.
 */
function saveStimulus(xml: string): string {
  const doc = parseXml(xml);
  const body = doc.root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-stimulus-body',
  );
  const item = flowItem([...(body?.children ?? [])], doc.root.attributes['xml:lang'] || 'en');
  const written = applyDocToItem(item, flowDoc(initialDoc(item), 'stimulus'), {
    explicitParagraphs: true,
    explicitWithPrinted: false,
  });
  const path = 'stimuli/s.xml';
  const pkg = { files: new Map([[path, cp.textToBytes(xml)]]) } as unknown as cp.QtiPackage;
  sharedText.setSharedTextBody(pkg, path, flowNodes(written));
  return cp.bytesToText(pkg.files.get(path) ?? new Uint8Array());
}

function saveOutline(xml: string): string {
  return isSectionFileXml(xml)
    ? sectionFileXml(readSectionFileDocument(xml, (title) => title))
    : writeTestDocument(readTestDocument(xml));
}

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const withoutDeclaration = (xml: string): string => xml.replace(/^<\?xml[^>]*\?>\s*/, '');

/** The child of a saved document that was wrapped for the round trip, as a document of its own again. */
function unwrap(saved: string, name: string): string {
  const doc = parseXml(saved);
  const found = doc.root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === name,
  );
  if (!found) throw new Error(`${name} is gone from the saved document`);
  return serializeXml({ ...doc, root: found });
}

/** A declaration or response processing as an item holds it: wrapped in an item, saved by the page, taken out. */
function saveInItem(xml: string): string {
  const part = withoutDeclaration(xml);
  const name = /^<([\w-]+)/.exec(part)?.[1] ?? '';
  const head = `<qti-assessment-item xmlns="${NS}" identifier="w" title="w" adaptive="false" time-dependent="false">`;
  const body = '<qti-item-body><p>x</p></qti-item-body>';
  const wrapped =
    name === 'qti-outcome-declaration'
      ? `${head}${part}${body}</qti-assessment-item>`
      : `${head}${body}${part}</qti-assessment-item>`;
  return unwrap(saveItem(wrapped), name);
}

/** Outcome processing as a test holds it: wrapped in a test, saved by the outline, taken out. */
function saveInTest(xml: string): string {
  const part = withoutDeclaration(xml);
  const wrapped = `<qti-assessment-test xmlns="${NS}" identifier="w" title="w"><qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s" title="s" visible="true"><qti-assessment-item-ref identifier="i" href="i.xml"/></qti-assessment-section></qti-test-part>${part}</qti-assessment-test>`;
  return unwrap(saveOutline(wrapped), 'qti-outcome-processing');
}

for (const area of [
  'item',
  'inhoud',
  'interacties',
  'feedback',
  'templates',
  'rp-expressies',
  'stimulus',
  'catalog-toegankelijkheid',
  'toets',
]) {
  runAttributeRoundTrip(attributeRoundTripCases(area), { via: 'editor-save', roundTrip: saveItem });
  runAttributeRoundTrip(attributeRoundTripCases(area), {
    via: 'editor-outline',
    roundTrip: saveOutline,
  });
  runAttributeRoundTrip(attributeRoundTripCases(area), {
    via: 'editor-save-processing',
    roundTrip: saveInItem,
  });
  runAttributeRoundTrip(attributeRoundTripCases(area), {
    via: 'editor-outline-processing',
    roundTrip: saveInTest,
  });
  runAttributeRoundTrip(attributeRoundTripCases(area), {
    via: 'editor-stimulus',
    roundTrip: saveStimulus,
  });
}
