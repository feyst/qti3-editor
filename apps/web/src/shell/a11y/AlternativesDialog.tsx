import {
  SUPPORTS,
  catalogUses,
  readCatalogs,
  supportLabelKey,
  type CatalogTarget,
} from '@qti3-editor/editor';
import { ShellDialog } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { popupCards, popupsUsing } from '../feedback/popupCards';
import type { Doc } from '../store';
import { CardSummary } from './CatalogSection';
import { targetName } from './catalogTarget';
import { useCatalogHost, useOpenCatalogDialog } from './useCatalogHost';
import './a11y.css';

const kindName = (support: string): string => {
  const { key, params } = supportLabelKey(support);
  return editorT(key, params);
};

/**
 * "Alternatives in this item" (ADR 0043, taken over from design A): every card of every catalog
 * with where it is used, and a filter "Show only" on the kind. Edit opens the same dialog as
 * Shift+F10.
 */
export function AlternativesDialog({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const { env } = useShell();
  const host = useCatalogHost(doc);
  const open = useOpenCatalogDialog(doc);
  const [only, setOnly] = useState('');
  if (!host) return null;
  const state = host.editor.view.state;
  const rows = readCatalogs(host.item()).flatMap((catalog) => {
    const uses = catalogUses(state.doc, catalog.id);
    const popups = popupsUsing(host.item(), catalog.id);
    return catalog.cards.map((card) => ({ catalog, card, uses, popups }));
  });
  const kinds = [...new Set(rows.map((r) => r.card.support))];
  const known = SUPPORTS.map((s) => s.id);
  kinds.sort((a, b) => known.indexOf(a) - known.indexOf(b));
  const shown = rows.filter((r) => only === '' || r.card.support === only);

  const edit = (target: CatalogTarget | undefined, support: string) => {
    if (!target) return;
    const mode =
      target.kind === 'word' && support === 'glossary-on-screen'
        ? 'glossary'
        : target.kind === 'word' && support === 'keyword-translation'
          ? 'translate'
          : 'alternative';
    onClose();
    open({ kind: 'catalog', mode, target, support });
  };

  return (
    <ShellDialog
      isOpen
      title={editorT('a11y.catalog.table.title')}
      os={env.os}
      buttons={[{ id: 'close', label: editorT('a11y.catalog.table.close'), role: 'default' }]}
      onClose={onClose}
      dialogId="catalog-table"
    >
      <div className="qe-a11y-stack">
        <label className="qe-field" style={{ maxWidth: '16rem' }}>
          <span className="qe-field-label">{editorT('a11y.catalog.table.showOnly')}</span>
          <select
            className="qe-input"
            value={only}
            onChange={(e) => {
              setOnly(e.target.value);
            }}
          >
            <option value="">{editorT('a11y.catalog.table.all')}</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {kindName(k)}
              </option>
            ))}
          </select>
        </label>
        <p className="qe-a11y-hint" role="status">
          {shown.length === 1
            ? editorT('a11y.catalog.table.countOne')
            : editorT('a11y.catalog.table.count', { count: shown.length })}
        </p>
        {shown.length === 0 ? (
          <p>{editorT('a11y.catalog.table.none')}</p>
        ) : (
          <table className="qe-a11y-table" data-alternatives-table>
            <thead>
              <tr>
                <th scope="col">{editorT('a11y.catalog.table.colFor')}</th>
                <th scope="col">{editorT('a11y.catalog.table.colKind')}</th>
                <th scope="col">{editorT('a11y.catalog.table.colContent')}</th>
                <th scope="col">{editorT('a11y.catalog.table.colEdit')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map(({ catalog, card, uses, popups }) => {
                const first = uses[0];
                const popup = popups[0];
                const name = first
                  ? targetName(first)
                  : popup
                    ? editorT('a11y.catalog.table.inPopup', {
                        name:
                          popup.title || editorT('feedback.modal.legend', { n: popup.index + 1 }),
                      })
                    : editorT('a11y.catalog.table.nowhere');
                const places = uses.length + popups.length;
                return (
                  <tr key={`${catalog.id}-${card.support}`}>
                    <td>{places > 1 ? `${name} +${String(places - 1)}` : name}</td>
                    <td>{kindName(card.support)}</td>
                    <td>
                      <CardSummary card={card} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="qe-btn qe-a11y-btn"
                        disabled={!first && !popup}
                        aria-label={editorT('a11y.catalog.table.editEntry', {
                          kind: kindName(card.support),
                          name,
                        })}
                        onClick={() => {
                          if (first || !popup) edit(first, card.support);
                          else {
                            onClose();
                            popupCards.request({
                              docId: doc.id,
                              index: popup.index,
                              catalogId: catalog.id,
                              support: card.support,
                            });
                          }
                        }}
                      >
                        {editorT('a11y.catalog.table.edit')}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </ShellDialog>
  );
}
