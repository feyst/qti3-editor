import { useShellServices } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import { editorT, type AppTextKey } from './editorTexts';
import type { Doc } from './store';
import { itemContents, STRUCTURE_NODES } from './structure';

/**
 * Properties of a part chosen in the Structure view (inventaris C1). Every part already has its own
 * editor; this panel says what the part is and goes there. Nothing is edited here, so no control of
 * this panel writes QTI.
 */
interface Way {
  /** The command that opens the editor of the part. */
  readonly command: string;
  readonly label: AppTextKey;
  /** The editor is on the page or beside it: go to the page first. */
  readonly onPage?: true;
}

const WAYS: Readonly<Record<string, readonly Way[]>> = {
  item: [{ command: 'item.settings', label: 'structure.props.item.open' }],
  variables: [{ command: 'item.advanced.variables', label: 'structure.props.variables.open' }],
  itemText: [{ command: 'view.page', label: 'structure.props.itemText.open' }],
  responseProcessing: [
    {
      command: 'item.advanced.responseProcessing',
      label: 'structure.props.responseProcessing.open',
    },
  ],
  templateProcessing: [
    { command: 'template.draws', label: 'structure.props.templateProcessing.open', onPage: true },
  ],
  feedback: [
    { command: 'insert.feedback.add', label: 'structure.props.feedback.open', onPage: true },
  ],
  stylesheets: [{ command: 'format.itemStylesheets', label: 'structure.props.stylesheets.open' }],
  catalog: [{ command: 'item.advanced.catalog', label: 'structure.props.catalog.open' }],
  companion: [{ command: 'item.advanced.companion', label: 'structure.props.companion.open' }],
  metadata: [{ command: 'item.metadata', label: 'structure.props.metadata.open' }],
};

export function StructureProperties({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const { commands } = useShellServices();
  const showQtiNames = useShellState((s) => s.showQtiNames);
  const id = doc.selection.kind === 'structure' ? doc.selection.node : 'item';
  const node = STRUCTURE_NODES.find((n) => n.id === id);
  if (!node) return null;
  const { names } = itemContents(controller.page.currentItem(doc.id)?.root);
  // Without a drawn value there is nothing to open: the sentence says how to make one.
  const ways =
    node.id === 'templateProcessing' && !names.has('qti-template-declaration')
      ? []
      : (WAYS[node.id] ?? []);
  return (
    <>
      <p className="qe-breadcrumb">{t(node.labelKey)}</p>
      {showQtiNames && node.qtiNames.length > 0 ? (
        <p className="qe-hint">{node.qtiNames.join(', ')}</p>
      ) : null}
      <p className="qe-hint">{editorT(`structure.props.${node.id}.about` as AppTextKey)}</p>
      {ways.map((way) => (
        <button
          key={way.command}
          type="button"
          className="qe-btn"
          onClick={() => {
            if (way.onPage) controller.setView('page');
            commands.execute(way.command);
          }}
        >
          {editorT(way.label)}
        </button>
      ))}
    </>
  );
}
