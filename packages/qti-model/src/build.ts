import type { QtiElementAttributes, QtiElementName } from './generated/schema';
import type { ItemDocument, QtiChild, QtiElement, RequiredAttributes } from './model';
import { QTI_ASI_NAMESPACE, XSI_NAMESPACE } from './namespaces';
import type { XmlComment, XmlText } from './xml/nodes';

/** Schema location written for new documents and when upgrading (ASI 3.0.1, ADR: write 3.0.1). */
export const ASI_301_SCHEMA_LOCATION =
  'https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd';

export function text(value: string): XmlText {
  return { kind: 'text', value };
}

export function comment(value: string): XmlComment {
  return { kind: 'comment', value };
}

/**
 * Builds a QTI element. The required attributes of the XSD are required by the type; the other
 * declared attributes, `data-*`, ARIA and `xml:lang` are optional.
 */
export function createElement<N extends QtiElementName>(
  name: N,
  attributes: RequiredAttributes<N> &
    Partial<QtiElementAttributes[N]> &
    Record<string, string | undefined>,
  children: ReadonlyArray<QtiChild<N>> = [],
): QtiElement<N> {
  const attrs: Record<string, string> = {};
  for (const [k, v] of Object.entries(attributes)) if (typeof v === 'string') attrs[k] = v;
  return {
    kind: 'element',
    name,
    prefix: null,
    ns: QTI_ASI_NAMESPACE,
    namespaces: {},
    attributes: attrs,
    children: [...children],
  } as unknown as QtiElement<N>;
}

export interface NewItem {
  identifier: string;
  title: string;
  /** `time-dependent` is required by the schema; defaults to `false`. */
  timeDependent?: boolean;
  adaptive?: boolean;
  label?: string;
  lang?: string;
}

/** An empty, schema-valid-after-filling assessment item document (ASI 3.0.1). */
export function createItem(init: NewItem): ItemDocument {
  const root = createElement(
    'qti-assessment-item',
    {
      identifier: init.identifier,
      title: init.title,
      'time-dependent': init.timeDependent ? 'true' : 'false',
      ...(init.adaptive === undefined ? {} : { adaptive: init.adaptive ? 'true' : 'false' }),
      ...(init.label === undefined ? {} : { label: init.label }),
      ...(init.lang === undefined ? {} : { 'xml:lang': init.lang }),
      'xsi:schemaLocation': `${QTI_ASI_NAMESPACE} ${ASI_301_SCHEMA_LOCATION}`,
    },
    [],
  );
  root.namespaces = { '': QTI_ASI_NAMESPACE, xsi: XSI_NAMESPACE };
  return { declaration: { version: '1.0', encoding: 'UTF-8' }, prologue: [], root, epilogue: [] };
}
