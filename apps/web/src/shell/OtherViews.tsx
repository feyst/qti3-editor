import type { XmlElement } from '@qti3-editor/qti-model';
import { TreeView, type TreeRow } from '@qti3-editor/ui';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { itemToXml } from './itemModel';
import { prettyXml } from './prettyXml';
import { useShell, useShellState } from './context';
import { kindName } from './plainNames';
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

/** What the item holds: every element name, and the questions and feedback in its text in order. */
function contentsOf(root: XmlElement | undefined): {
  names: Set<string>;
  inText: { id: string; kind: 'question' | 'feedback'; name: string }[];
} {
  const names = new Set<string>();
  const inText: { id: string; kind: 'question' | 'feedback'; name: string }[] = [];
  const walk = (el: XmlElement, inBody: boolean) => {
    names.add(el.name);
    const body = inBody || el.name === 'qti-item-body';
    if (body && el.name.endsWith('-interaction'))
      inText.push({ id: `q${String(inText.length)}`, kind: 'question', name: el.name });
    if (body && (el.name === 'qti-feedback-block' || el.name === 'qti-feedback-inline'))
      inText.push({ id: `f${String(inText.length)}`, kind: 'feedback', name: el.name });
    for (const c of el.children) if (c.kind === 'element') walk(c, body);
  };
  if (root) walk(root, false);
  return { names, inText };
}

export function StructureView({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { store, controller } = useShell();
  const showQtiNames = useShellState((s) => s.showQtiNames);
  const selected = doc.selection.kind === 'structure' ? doc.selection.node : 'item';
  // The rows follow the item as it is (user test #18): "none" only when the part is not there,
  // and the questions and feedback of the item text under it.
  const { names, inText } = contentsOf(controller.page.currentItem(doc.id)?.root);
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
          <span>{t(node.labelKey)}</span>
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
        content: <span>{label}</span>,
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
