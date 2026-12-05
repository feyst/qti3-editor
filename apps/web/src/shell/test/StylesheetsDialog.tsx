import { testOutline } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from '../context';
import { focusSoon } from '../focus';
import type { Doc } from '../store';
import { tt } from './texts';
import { useTest } from './useTest';

type Row = testOutline.TestStylesheet;
const FIELDS = ['href', 'type', 'media', 'title'] as const;
const LABEL = {
  href: 'css.href',
  type: 'css.type',
  media: 'css.media',
  title: 'css.cssTitle',
} as const;
const LABEL_OF = {
  href: 'css.hrefOf',
  type: 'css.typeOf',
  media: 'css.mediaOf',
  title: 'css.titleOf',
} as const;

/**
 * Test › *Style sheets…* (ADR 0046 aanvulling 2026-12-05 §3; `qti-stylesheet`, info§7.36): the
 * style sheets of the test as rows with file, type, media and title. OK writes them in the XSD
 * place of the test (after the declarations, before the parts); rows without a file are left out.
 */
export function StylesheetsDialog({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const { env } = useShell();
  const test = useTest(doc);
  const state = test.state;
  const [rows, setRows] = useState<Row[]>(() =>
    state ? testOutline.testStylesheets(state.doc) : [],
  );
  if (!state) return null;

  const change = (i: number, field: (typeof FIELDS)[number], value: string) => {
    setRows(rows.map((r, j) => (j === i ? { ...r, [field]: value } : r)));
  };
  const addRow = () => {
    setRows([...rows, { href: '', type: 'text/css', media: '', title: '' }]);
    const n = rows.length + 1;
    focusSoon(() => document.querySelector<HTMLElement>(`[data-css-row="${String(n)}"] input`));
  };
  const save = () => {
    test.apply({
      ...testOutline.setStylesheets(state.doc, rows),
      selected: testOutline.pathFromKey(state.selected),
    });
  };
  const buttons: DialogButton[] = [
    { id: 'ok', label: tt('css.ok'), role: 'default', onPress: save },
    { id: 'cancel', label: tt('css.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={tt('css.title')}
      os={env.os}
      buttons={buttons}
      onClose={() => {
        test.patch({ stylesheetsOpen: false });
        onClose();
      }}
      dialogId="test-stylesheets"
    >
      <p className="qe-to-note">{tt('css.intro')}</p>
      {rows.length === 0 ? (
        <p>{tt('css.none')}</p>
      ) : (
        <table className="qe-to-table" aria-label={tt('css.title')}>
          <thead>
            <tr>
              {FIELDS.map((f) => (
                <th key={f} scope="col">
                  {tt(LABEL[f])}
                </th>
              ))}
              <th scope="col">
                <span className="qe-sr">{tt('score.col.actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const n = i + 1;
              return (
                <tr key={i} data-css-row={n}>
                  {FIELDS.map((f) => (
                    <td key={f}>
                      <input
                        type="text"
                        className="qe-input"
                        value={r[f]}
                        aria-label={tt(LABEL_OF[f], { n })}
                        data-control-id={`test.css.${f}`}
                        spellCheck={false}
                        onChange={(e) => {
                          change(i, f, e.target.value);
                        }}
                      />
                    </td>
                  ))}
                  <td>
                    <button
                      type="button"
                      className="qe-btn qe-to-linkbtn"
                      onClick={() => {
                        setRows(rows.filter((_, j) => j !== i));
                      }}
                    >
                      {tt('css.remove', { n })}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="qe-to-btnrow">
        <button type="button" className="qe-btn" data-css-add onClick={addRow}>
          {tt('css.add')}
        </button>
      </div>
    </ShellDialog>
  );
}
