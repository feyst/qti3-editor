import { TreeView, type TreeRow } from '@qti3-editor/ui';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { itemToXml } from './itemModel';
import { prettyXml } from './prettyXml';
import { useShell } from './context';
import { STRUCTURE_NODES } from './structure';
import type { Doc } from './store';

export function XmlView({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const xml = useMemo(() => {
    const item = controller.page.currentItem(doc.id);
    return item ? prettyXml(itemToXml(item)) : '';
  }, [controller, doc.id]);
  return (
    <textarea
      className="qe-xml"
      data-xml-view
      readOnly
      aria-readonly="true"
      aria-label={t('doc.xmlTitle')}
      value={xml}
    />
  );
}

export function StructureView({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { store } = useShell();
  const selected = doc.selection.kind === 'structure' ? doc.selection.node : 'item';
  const rows: TreeRow[] = STRUCTURE_NODES.map((node, i) => {
    const empty = !node.filled(doc);
    return {
      id: node.id,
      level: 1,
      selected: node.id === selected,
      setSize: STRUCTURE_NODES.length,
      posInSet: i + 1,
      content: (
        <>
          <span>{t(node.labelKey)}</span>
          {empty ? <span className="qe-treeitem-tag">{t('common.none')}</span> : null}
        </>
      ),
    };
  });
  return (
    <div className="qe-structure">
      <h2 className="qe-structure-title">{t('doc.structureTitle')}</h2>
      <TreeView
        label={t('doc.structureTitle')}
        rows={rows}
        onActivate={(id) => {
          store.getState().update(doc.id, (d) => {
            d.selection = { kind: 'structure', node: id };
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
