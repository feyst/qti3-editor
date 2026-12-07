import { CALCULATOR_KINDS, sharedText } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useId, useState } from 'react';
import { useShell } from '../context';
import { focusSoon } from '../focus';
import { columnName, useSheetEdit, valueName } from './SharedSheet';
import { sheetChangeKey, useSheetStore } from './state';
import { st } from './texts';

const DIFFERENT = '\u0000different';

/** The values a material column offers ("None" first); other material is a text field. */
function choicesOf(column: sharedText.MaterialColumn): readonly string[] {
  if (column === 'calculator') return ['', ...CALCULATOR_KINDS];
  if (column === 'rule') return ['', 'si', 'us'];
  if (column === 'protractor') return ['', 'us', 'si'];
  return [];
}

/**
 * Enter on a material cell (ADR 0050, from variant D and C): the value for the selected questions.
 * When they differ, "Different — keep each" stays chosen and nothing is written until the author
 * picks a value ("nothing is overwritten without you"). QTI keeps it per question (ADR 0015).
 */
export function MaterialDialog({ sheet }: { sheet: sharedText.Sheet }) {
  const { env, controller } = useShell();
  const ids = useId();
  const dialog = useSheetStore((s) => s.sheet.dialog);
  const edit = useSheetEdit();
  const column = dialog?.column ?? 'calculator';
  const key = `material:${column}`;
  const rows = sheet.rows.filter((r) => dialog?.items.includes(r.path));
  const values = new Set(rows.map((r) => r.cells[key] ?? ''));
  const start = values.size === 1 ? ([...values][0] ?? '') : DIFFERENT;
  const [choice, setChoice] = useState(start);
  if (!dialog) return null;
  const col = sheet.columns.find((c) => c.key === key);
  const name = col ? columnName(col) : '';
  const count = rows.length;
  const close = () => {
    useSheetStore.getState().patch({ dialog: null });
    focusSoon(() => document.querySelector<HTMLElement>('[data-sheet-grid] td[tabindex="0"]'));
  };
  const ok = () => {
    if (choice === DIFFERENT) return;
    const changed = edit(
      dialog.items,
      (p) => sharedText.setMaterial(p, dialog.items, column, choice),
      sheetChangeKey('set'),
    );
    if (changed?.length) controller.announce(st('set', { column: name, count: changed.length }));
  };
  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: st('dialog.ok', { count }),
      role: 'default',
      disabled: choice === DIFFERENT,
      onPress: ok,
    },
    { id: 'cancel', label: st('dialog.cancel'), role: 'cancel' },
  ];
  const choices = choicesOf(column);

  return (
    <ShellDialog
      isOpen
      title={st('dialog.title', { column: name, count, title: rows[0]?.title ?? '' })}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="shared-material"
    >
      <p className="qe-to-note">{st('dialog.note')}</p>
      {column === 'other' ? (
        <label className="qe-sheet-field">
          <span>{st('dialog.otherLabel')}</span>
          <input
            type="text"
            className="qe-input"
            data-autofocus
            value={choice === DIFFERENT ? '' : choice}
            placeholder={choice === DIFFERENT ? st('dialog.differs') : undefined}
            aria-describedby={`${ids}-hint`}
            onChange={(e) => {
              setChoice(e.target.value);
            }}
          />
          <span className="qe-prop-hint" id={`${ids}-hint`}>
            {st('dialog.otherHint')}
          </span>
        </label>
      ) : (
        <fieldset className="qe-to-add-list">
          <legend>{name}</legend>
          <ul>
            {[...(start === DIFFERENT ? [DIFFERENT] : []), ...choices].map((v, i) => (
              <li key={v || 'none'}>
                <label>
                  <input
                    type="radio"
                    name={`${ids}-value`}
                    value={v}
                    checked={choice === v}
                    data-autofocus={
                      choice === v || (i === 0 && !choices.includes(choice)) ? true : undefined
                    }
                    onChange={() => {
                      setChoice(v);
                    }}
                  />{' '}
                  {v === DIFFERENT ? st('dialog.differs') : valueName(column, v)}
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </ShellDialog>
  );
}
