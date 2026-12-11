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
