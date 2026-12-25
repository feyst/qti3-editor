import { TreeView, type TreeRow } from '@qti3-editor/ui';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import { editorT } from './editorTexts';
import { kindName } from './plainNames';
import { itemContents, STRUCTURE_NODES } from './structure';
import type { Doc } from './store';
import { XmlView } from './xml/XmlView';

export function StructureView({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { store, controller } = useShell();
  const showQtiNames = useShellState((s) => s.showQtiNames);
  const selected = doc.selection.kind === 'structure' ? doc.selection.node : 'item';
  // The rows follow the item as it is (user test #18): "none" only when the part is not there,
  // and the questions and feedback of the item text under it.
  const { names, inText } = itemContents(controller.page.currentItem(doc.id)?.root);
  // Find marks the rows that hold results as the page marks its text (no counts per row).
  useShellState((s) => s.find);
  const hits = controller.find.structure();
  const mark = (id: string, label: ReactNode): ReactNode =>
    hits?.rows.has(id) ? (
      <span
        className={hits.current === id ? 'qe-find-hitrow qe-find-hitrow-cur' : 'qe-find-hitrow'}
      >
        {label}
        <span className="qe-treeitem-tag">
          {editorT(hits.current === id ? 'find.row.current' : 'find.row.hit')}
        </span>
      </span>
    ) : (
      label
    );
  const rows: TreeRow[] = [];
  STRUCTURE_NODES.forEach((node, i) => {
    const filled = node.id === 'item' || node.qtiNames.some((n) => names.has(n));
    rows.push({
      id: node.id,
      level: 1,
      selected: node.id === selected,
      setSize: STRUCTURE_NODES.length,
      posInSet: i + 1,
      ...(node.id === 'itemText' && inText.length > 0 ? { expandable: true, expanded: true } : {}),
      content: (
        <>
          {mark(node.id, <span>{t(node.labelKey)}</span>)}
          {filled ? null : <span className="qe-treeitem-tag">{t('common.none')}</span>}
        </>
      ),
    });
    if (node.id !== 'itemText') return;
    inText.forEach((part, j) => {
      const kind = part.name.replace(/^qti-|-interaction$/g, '');
      const label =
        part.kind === 'question'
          ? `${t('structure.question', { n: inText.slice(0, j + 1).filter((x) => x.kind === 'question').length })}: ${kindName(kind, showQtiNames)}`
          : `${t(part.name === 'qti-feedback-block' ? 'structure.feedbackBlock' : 'structure.feedbackInline')}${showQtiNames ? ` (${part.name})` : ''}`;
      rows.push({
        id: `itemText/${part.id}`,
        level: 2,
        parentId: 'itemText',
        selected: false,
        setSize: inText.length,
        posInSet: j + 1,
        content: mark(`itemText/${part.id}`, <span>{label}</span>),
      });
    });
  });
  return (
    <div className="qe-structure">
      <h2 className="qe-structure-title">{t('doc.structureTitle')}</h2>
      <TreeView
        label={t('doc.structureTitle')}
        rows={rows}
        onActivate={(id) => {
          store.getState().update(doc.id, (d) => {
            d.selection = { kind: 'structure', node: id.split('/')[0] ?? id };
          });
        }}
        onToggle={() => undefined}
      />
    </div>
  );
}

export function OtherViews({ doc }: { doc: Doc }) {
  return doc.view === 'structure' ? <StructureView doc={doc} /> : <XmlView doc={doc} />;
}
