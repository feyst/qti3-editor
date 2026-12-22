import type { XmlElement } from '@qti3-editor/qti-model';
import type { I18nKey } from '@qti3-editor/ui';

/** The fixed parts of `qti-assessment-item` the Structure view shows (kaart.md). */
export const STRUCTURE_NODES: readonly {
  id: string;
  labelKey: I18nKey;
  qtiNames: readonly string[];
}[] = [
  {
    id: 'item',
    labelKey: 'structure.node.item',
    qtiNames: ['qti-assessment-item'],
  },
  {
    id: 'variables',
    labelKey: 'structure.node.variables',
    qtiNames: [
      'qti-response-declaration',
      'qti-outcome-declaration',
      'qti-template-declaration',
      'qti-context-declaration',
    ],
  },
  {
    id: 'itemText',
    labelKey: 'structure.node.itemText',
    qtiNames: ['qti-item-body'],
  },
  {
    id: 'responseProcessing',
    labelKey: 'structure.node.responseProcessing',
    qtiNames: ['qti-response-processing'],
  },
  {
    id: 'templateProcessing',
    labelKey: 'structure.node.templateProcessing',
    qtiNames: ['qti-template-processing'],
  },
  {
    id: 'feedback',
    labelKey: 'structure.node.feedback',
    qtiNames: ['qti-modal-feedback'],
  },
  {
    id: 'stylesheets',
    labelKey: 'structure.node.stylesheets',
    qtiNames: ['qti-stylesheet'],
  },
  {
    id: 'catalog',
    labelKey: 'structure.node.catalog',
    qtiNames: ['qti-catalog-info'],
  },
  {
    id: 'companion',
    labelKey: 'structure.node.companion',
    qtiNames: ['qti-companion-materials-info'],
  },
  { id: 'metadata', labelKey: 'structure.node.metadata', qtiNames: [] },
];

export interface ItemContents {
  /** Every element name in the item. */
  names: Set<string>;
  /** The questions and feedback in the item text, in order; `id` is the row under Item text. */
  inText: { id: string; kind: 'question' | 'feedback'; name: string; element: XmlElement }[];
}

/** What the item holds: every element name, and the questions and feedback in its text in order. */
export function itemContents(root: XmlElement | undefined): ItemContents {
  const names = new Set<string>();
  const inText: ItemContents['inText'] = [];
  const walk = (el: XmlElement, inBody: boolean) => {
    names.add(el.name);
    const body = inBody || el.name === 'qti-item-body';
    if (body && el.name.endsWith('-interaction'))
      inText.push({
        id: `q${String(inText.length)}`,
        kind: 'question',
        name: el.name,
        element: el,
      });
    if (body && (el.name === 'qti-feedback-block' || el.name === 'qti-feedback-inline'))
      inText.push({
        id: `f${String(inText.length)}`,
        kind: 'feedback',
        name: el.name,
        element: el,
      });
    for (const c of el.children) if (c.kind === 'element') walk(c, body);
  };
  if (root) walk(root, false);
  return { names, inText };
}
