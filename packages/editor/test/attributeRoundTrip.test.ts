import { cp, parseItem, parseXml, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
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
    via: 'editor-stimulus',
    roundTrip: saveStimulus,
  });
}
