import { ASI_301_SCHEMA_LOCATION } from './build';
import { QtiParseError } from './errors';
import { INTERACTION_ELEMENTS } from './generated/schema';
import {
  childElements,
  firstChildElement,
  type ItemDocument,
  type ItemElement,
  type QtiElement,
  type StimulusDocument,
} from './model';
import { QTI_ASI_NAMESPACE, XSI_NAMESPACE } from './namespaces';
import type { XmlDocument, XmlElement } from './xml/nodes';
import { parseXml } from './xml/parse';
import { serializeXml, type SerializeOptions } from './xml/serialize';

export type AsiVersion = '3.0.0' | '3.0.1';

/** Parse any XML document (no check on the root element). */
export const parseDocument = parseXml;

export function parseRoot<N extends string>(xml: string, expected: N): XmlDocument<QtiElement<N>> {
  const doc = parseXml(xml);
  if (doc.root.ns !== QTI_ASI_NAMESPACE || doc.root.name !== expected) {
    throw new QtiParseError('qti.unexpected-root', {
      expected,
      found:
        doc.root.ns === QTI_ASI_NAMESPACE
          ? doc.root.name
          : `{${doc.root.ns ?? ''}}${doc.root.name}`,
    });
  }
  return doc as XmlDocument<QtiElement<N>>;
}

/**
 * Parses a `qti-assessment-item`. Reads ASI 3.0.0 and 3.0.1 (same namespace); everything in the
 * document is kept, also what this package does not model (unknown attributes and elements,
 * comments, processing instructions, foreign namespaces).
 * @throws QtiParseError for ill-formed XML or another root element.
 */
export function parseItem(xml: string): ItemDocument {
  return parseRoot(xml, 'qti-assessment-item');
}

/** Parses a `qti-assessment-stimulus`. See {@link parseItem}. */
export function parseStimulus(xml: string): StimulusDocument {
  return parseRoot(xml, 'qti-assessment-stimulus');
}

export interface SerializeQtiOptions extends SerializeOptions {
  /**
   * ASI version to write. `'3.0.1'` (default) rewrites the ASI `xsi:schemaLocation` of a 3.0.0
   * document to the 3.0.1 schema (ADR: write 3.0.1; the namespace is the same). `'preserve'`
   * leaves the document exactly as read.
   */
  asiVersion?: '3.0.1' | 'preserve';
}

/** The ASI version a document declares through `xsi:schemaLocation`, if any. */
export function asiVersionOf(doc: XmlDocument): AsiVersion | undefined {
  const loc = schemaLocationOf(doc.root)?.[1];
  if (loc === undefined) return undefined;
  if (/imsqti_asiv3p0p1_v1p0\.xsd/.test(loc)) return '3.0.1';
  if (/imsqti_asiv3p0_v1p0\.xsd/.test(loc)) return '3.0.0';
  return undefined;
}

function schemaLocationOf(root: XmlElement): [attribute: string, value: string] | undefined {
  for (const [name, value] of Object.entries(root.attributes)) {
    if (value === undefined) continue;
    const colon = name.indexOf(':');
    if (
      colon > 0 &&
      name.slice(colon + 1) === 'schemaLocation' &&
      root.namespaces[name.slice(0, colon)] === XSI_NAMESPACE
    ) {
      return [name, value];
    }
  }
  return undefined;
}

export function serializeQti(doc: XmlDocument, options: SerializeQtiOptions): string {
  const { asiVersion = '3.0.1', ...rest } = options;
  const loc = asiVersion === '3.0.1' ? schemaLocationOf(doc.root) : undefined;
  if (loc && asiVersionOf(doc) === '3.0.0') {
    const upgraded = loc[1].replace(/\S*imsqti_asiv3p0_v1p0\.xsd/, ASI_301_SCHEMA_LOCATION);
    const root = { ...doc.root, attributes: { ...doc.root.attributes, [loc[0]]: upgraded } };
    return serializeXml({ ...doc, root }, rest);
  }
  return serializeXml(doc, rest);
}

/** Canonical XML for an item (see {@link serializeXml} for the canonical form). */
export function serializeItem(doc: ItemDocument, options: SerializeQtiOptions = {}): string {
  return serializeQti(doc, options);
}

/** Canonical XML for a stimulus. */
export function serializeStimulus(
  doc: StimulusDocument,
  options: SerializeQtiOptions = {},
): string {
  return serializeQti(doc, options);
}

// ---- convenient structure of an item -----------------------------------------------------------

/** The parts of a `qti-assessment-item`, found by name (document order within each part). */
export interface ItemParts {
  contextDeclarations: Array<QtiElement<'qti-context-declaration'>>;
  responseDeclarations: Array<QtiElement<'qti-response-declaration'>>;
  outcomeDeclarations: Array<QtiElement<'qti-outcome-declaration'>>;
  templateDeclarations: Array<QtiElement<'qti-template-declaration'>>;
  templateProcessing: QtiElement<'qti-template-processing'> | undefined;
  stimulusRefs: Array<QtiElement<'qti-assessment-stimulus-ref'>>;
  companionMaterialsInfo: QtiElement<'qti-companion-materials-info'> | undefined;
  stylesheets: Array<QtiElement<'qti-stylesheet'>>;
  itemBody: QtiElement<'qti-item-body'> | undefined;
  catalogInfo: QtiElement<'qti-catalog-info'> | undefined;
  responseProcessing: QtiElement<'qti-response-processing'> | undefined;
  modalFeedbacks: Array<QtiElement<'qti-modal-feedback'>>;
}

export function getItemParts(item: ItemElement): ItemParts {
  return {
    contextDeclarations: childElements(item, 'qti-context-declaration'),
    responseDeclarations: childElements(item, 'qti-response-declaration'),
    outcomeDeclarations: childElements(item, 'qti-outcome-declaration'),
    templateDeclarations: childElements(item, 'qti-template-declaration'),
    templateProcessing: firstChildElement(item, 'qti-template-processing'),
    stimulusRefs: childElements(item, 'qti-assessment-stimulus-ref'),
    companionMaterialsInfo: firstChildElement(item, 'qti-companion-materials-info'),
    stylesheets: childElements(item, 'qti-stylesheet'),
    itemBody: firstChildElement(item, 'qti-item-body'),
    catalogInfo: firstChildElement(item, 'qti-catalog-info'),
    responseProcessing: firstChildElement(item, 'qti-response-processing'),
    modalFeedbacks: childElements(item, 'qti-modal-feedback'),
  };
}

const interactionNames: ReadonlySet<string> = new Set(INTERACTION_ELEMENTS);

/** Whether the element is one of the 22 QTI interactions. */
export function isInteraction(el: XmlElement): boolean {
  return el.ns === QTI_ASI_NAMESPACE && interactionNames.has(el.name);
}

/** Looks a declaration up by its `identifier` attribute. */
export function findDeclaration<
  N extends
    | 'qti-response-declaration'
    | 'qti-outcome-declaration'
    | 'qti-template-declaration'
    | 'qti-context-declaration',
>(item: ItemElement, name: N, identifier: string): QtiElement<N> | undefined {
  return childElements(item, name).find((d) => d.attributes['identifier'] === identifier);
}
