import { TABLE_MAX_COLUMNS, TABLE_MAX_ROWS } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { afterDialogFrame } from '../focus';

/**
 * Insert › Table… (`table`, `caption`, `thead`, `th scope="col"`): how many rows and columns, whether
 * the first row names the columns, and an optional caption. A header row is on by default: a table
 * without one cannot be read by a screen reader.
 */
export function TableDialog({ doc }: { doc: Doc }) {
  const { env, controller } = useShell();
  const [rows, setRows] = useState('3');
  const [columns, setColumns] = useState('3');
  const [header, setHeader] = useState(false);
  const [bordered, setBordered] = useState(true);
  const [caption, setCaption] = useState('');
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    controller.page.closeDialog(doc.id);
    afterDialogFrame(() => {
      controller.focusDocument();
    });
  };
  const inRange = (value: string, max: number) => {
    const n = Number(value);
    return Number.isInteger(n) && n >= 1 && n <= max;
  };
  const apply = () => {
    if (!inRange(rows, TABLE_MAX_ROWS) || !inRange(columns, TABLE_MAX_COLUMNS)) {
      setError(
        editorT('page.table.dialog.range', {
          rows: String(TABLE_MAX_ROWS),
          columns: String(TABLE_MAX_COLUMNS),
        }),
      );
      return;
    }
    const editor = controller.page.editor(doc.id);
    close();
    editor?.run('insert.table', {
      rows: Number(rows),
      columns: Number(columns),
      header,
      bordered,
      caption,
    });
  };
  const buttons: DialogButton[] = [
    {
      id: 'apply',
      label: editorT('page.table.dialog.apply'),
      role: 'default',
      onPress: apply,
      keepOpen: true,
    },
    { id: 'cancel', label: editorT('page.table.dialog.cancel'), role: 'cancel' },
  ];
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    apply();
  };
  const number = (
    id: string,
    label: string,
    value: string,
    set: (v: string) => void,
    autofocus = false,
  ) => (
    <label className="qe-field">
      <span className="qe-field-label">{label}</span>
      <input
        type="number"
        inputMode="numeric"
        className="qe-input"
        data-control-id={id}
        {...(autofocus ? { 'data-autofocus': true } : {})}
        value={value}
        onChange={(e) => {
          set(e.target.value);
          setError(null);
        }}
        onKeyDown={onEnter}
      />
    </label>
  );
  return (
    <ShellDialog
      isOpen
      title={editorT('page.table.dialog.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="table"
    >
      {number('format.table.rows', editorT('page.table.dialog.rows'), rows, setRows, true)}
      {number('format.table.columns', editorT('page.table.dialog.columns'), columns, setColumns)}
      <label className="qe-field qe-field-inline">
        <input
          type="checkbox"
          className="qe-checkbox"
          data-control-id="format.table.header"
          checked={header}
          onChange={(e) => {
            setHeader(e.target.checked);
          }}
        />
        <span>{editorT('page.table.dialog.header')}</span>
      </label>
      <label className="qe-field qe-field-inline">
        <input
          type="checkbox"
          className="qe-checkbox"
          data-control-id="format.table.bordered"
          checked={bordered}
          onChange={(e) => {
            setBordered(e.target.checked);
          }}
        />
        <span>{editorT('page.table.dialog.bordered')}</span>
      </label>
      <label className="qe-field">
        <span className="qe-field-label">{editorT('page.table.dialog.caption')}</span>
        <input
          type="text"
          className="qe-input"
          data-control-id="format.table.caption"
          value={caption}
          onChange={(e) => {
            setCaption(e.target.value);
          }}
          onKeyDown={onEnter}
        />
      </label>
      <p className="qe-hint">{editorT('page.table.dialog.hint')}</p>
      {error ? (
        <p role="alert" className="qe-error">
          {error}
        </p>
      ) : null}
    </ShellDialog>
  );
}
