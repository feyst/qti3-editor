import type { I18nKey } from '@qti3-editor/ui';
import type { Doc } from './store';

/** The fixed parts of `qti-assessment-item` the Structure view shows (kaart.md). */
export const STRUCTURE_NODES: readonly {
  id: string;
  labelKey: I18nKey;
  qtiNames: readonly string[];
  filled(doc: Doc): boolean;
}[] = [
  {
    id: 'item',
    labelKey: 'structure.node.item',
    qtiNames: ['qti-assessment-item'],
    filled: () => true,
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
    filled: (d) => d.page.situations.some((s) => s.kind === 'student'),
  },
  {
    id: 'itemText',
    labelKey: 'structure.node.itemText',
    qtiNames: ['qti-item-body'],
    filled: () => true,
  },
  {
    id: 'responseProcessing',
    labelKey: 'structure.node.responseProcessing',
    qtiNames: ['qti-response-processing'],
    filled: (d) => d.page.situations.some((s) => s.kind === 'student'),
  },
  {
    id: 'templateProcessing',
    labelKey: 'structure.node.templateProcessing',
    qtiNames: ['qti-template-processing'],
    filled: () => false,
  },
  {
    id: 'feedback',
    labelKey: 'structure.node.feedback',
    qtiNames: ['qti-modal-feedback'],
    filled: () => false,
  },
  {
    id: 'stylesheets',
    labelKey: 'structure.node.stylesheets',
    qtiNames: ['qti-stylesheet'],
    filled: () => false,
  },
  {
    id: 'catalog',
    labelKey: 'structure.node.catalog',
    qtiNames: ['qti-catalog-info'],
    filled: () => false,
  },
  {
    id: 'companion',
    labelKey: 'structure.node.companion',
    qtiNames: ['qti-companion-materials-info'],
    filled: () => false,
  },
  { id: 'metadata', labelKey: 'structure.node.metadata', qtiNames: [], filled: () => false },
];
