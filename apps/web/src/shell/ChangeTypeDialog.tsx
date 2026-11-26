import {
  conversionOptions,
  conversionRows,
  kindOf,
  sourceOf,
  type DialogRequest,
} from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from './context';
import { editorT } from './editorTexts';
import type { Doc } from './store';

type Request = Extract<DialogRequest, { kind: 'changeType' }>;

/**
 * Change question type (interacties.md 1.6): a list of the other types, a table What / After the
 * change / Why, and Change. A type that cannot be reached says "(not possible)" in the list; picking
 * it shows the one reason and Change stays off. The change itself is one transaction in the page.
 */
export function ChangeTypeDialog({ doc, request }: { doc: Doc; request: Request }) {
  const { env, controller } = useShell();
  const editor = controller.page.editor(doc.id);
  const node = editor?.view.state.doc.nodeAt(request.pos) ?? null;
  const options = node ? conversionOptions(node) : [];
  const source = node ? sourceOf(node) : null;
  const fromId = source ? kindOf(source.xml.name)?.id : undefined;
  const [to, setTo] = useState(() => (options.find((o) => o.possible) ?? options[0])?.to ?? '');
  const chosen = options.find((o) => o.to === to);

  const close = () => {
    controller.page.closeDialog(doc.id);
    window.requestAnimationFrame(() => {
      if (document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const apply = () => {
    if (!chosen?.possible) return;
    controller.page.closeDialog(doc.id);
    // After the dialog is gone, so the focus lands on the key of the new object (not the opener).
    window.requestAnimationFrame(() => {
      controller.page.run(doc.id, 'interaction.changeType', { pos: request.pos, to });
    });
  };

  const buttons: DialogButton[] = [
    { id: 'cancel', label: editorT('editor.convert.cancel'), role: 'cancel' },
  ];
  const rows = chosen?.possible && chosen.rule ? conversionRows(chosen.rule) : [];

  return (
    <ShellDialog
      isOpen
      title={editorT('editor.convert.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="change-type"
    >
      <p className="qe-field">
        <span className="qe-field-label">
          {editorT('editor.convert.from')}: {fromId ? editorT(`editor.convert.kind.${fromId}`) : ''}
        </span>
      </p>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('editor.convert.to')}</span>
        <select
          className="qe-input"
          data-control-id="page.changeType"
          data-autofocus
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              apply();
            }
          }}
        >
          {options.map((o) => (
            <option key={o.to} value={o.to}>
              {editorT(`editor.convert.kind.${o.to}`)}
              {o.possible ? '' : ` ${editorT('editor.convert.notPossible')}`}
            </option>
          ))}
        </select>
      </label>
      <div aria-live="polite" className="qe-convert-result">
        {chosen && !chosen.possible && chosen.reasonKey ? (
          <p className="qe-convert-reason">{editorT(chosen.reasonKey, chosen.params ?? {})}</p>
        ) : null}
        {rows.length > 0 ? (
          <table className="qe-convert-table">
            <caption className="qe-sr">{editorT('editor.convert.table')}</caption>
            <thead>
              <tr>
                <th scope="col">{editorT('editor.convert.what')}</th>
                <th scope="col">{editorT('editor.convert.after')}</th>
                <th scope="col">{editorT('editor.convert.why')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.what}>
                  <th scope="row">{editorT(r.what)}</th>
                  <td>{editorT(r.after)}</td>
                  <td>{editorT(r.why)}</td>
                </tr>
              ))}
              {chosen?.dropped ? (
                <tr>
                  <th scope="row">{editorT('editor.convert.what')}</th>
                  <td colSpan={2}>
                    {editorT('editor.convert.dropped', { count: chosen.dropped })}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        ) : null}
      </div>
      <p className="qe-convert-actions">
        <button
          type="button"
          className="qe-btn"
          data-change-type-apply
          disabled={!chosen?.possible}
          onClick={apply}
        >
          {editorT('editor.convert.change')}
        </button>
      </p>
    </ShellDialog>
  );
}
