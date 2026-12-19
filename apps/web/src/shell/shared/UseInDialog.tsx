import { sharedText } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useState } from 'react';
import { useShell, useShellState } from '../context';
import { rowName, useSheetEdit } from './SharedSheet';
import { closeSheetDialog, sheetChangeKey, useSheetStore } from './state';
import { st } from './texts';

/**
 * *Use in other questions…* (ADR 0050, variant B): Enter on a shared-text column. The questions
 * that do not show the text yet, as check boxes; the selected rows are ticked to start with. Each
 * ticked question gets a `qti-assessment-stimulus-ref` (info§7.6) and its resource a dependency
 * (PKG-03); the text stays in one file. Where it shows stays with the player until it is placed in
 * the question (impl§3.7.7, the page). A question that is open in a tab cannot be ticked.
 */
export function UseInDialog({ sheet }: { sheet: sharedText.Sheet }) {
  const { env, controller } = useShell();
  const open = useSheetStore((s) => s.sheet.dialog);
  const dialog = open?.kind === 'useIn' ? open : null;
  const docs = useShellState((s) => s.docs);
  const edit = useSheetEdit();
  const column = sheet.columns.find(
    (c): c is Extract<sharedText.SheetColumn, { kind: 'stimulus' }> =>
      c.kind === 'stimulus' && c.path === dialog?.path,
  );
  const candidates = column ? sheet.rows.filter((r) => (r.cells[column.key] ?? '') === '') : [];
  const isOpen = (path: string) => docs.some((d) => d.id === path);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(
    new Set(
      candidates
        .filter((r) => dialog?.items.includes(r.path) && !isOpen(r.path))
        .map((r) => r.path),
    ),
  );
  if (!dialog || !column) return null;
  const used = sheet.feet[column.key]?.filled ?? 0;
  const chosen = candidates.filter((r) => ticked.has(r.path)).map((r) => r.path);

  const ok = () => {
    const changed = edit(
      chosen,
      (p) => sharedText.linkStimulus(p, chosen, column.path, true),
      sheetChangeKey('use'),
    );
    const done = changed?.filter((c) => c !== sharedText.MANIFEST).length ?? 0;
    if (done)
      controller.announce(
        st('useIn.done', { title: column.title, count: used + done, added: done }),
      );
  };
  const buttons: DialogButton[] = [
    {
      id: 'ok',
      label: st('useIn.ok', { count: chosen.length }),
      role: 'default',
      disabled: chosen.length === 0,
      onPress: ok,
    },
    { id: 'cancel', label: st('dialog.cancel'), role: 'cancel' },
  ];

  return (
    <ShellDialog
      isOpen
      title={st('useIn.title', { title: column.title })}
      os={env.os}
      buttons={buttons}
      onClose={closeSheetDialog}
      dialogId="shared-use-in"
    >
      <p className="qe-to-note">{st('useIn.usedBy', { count: used })}</p>
      <fieldset className="qe-to-add-list">
        <legend>{st('useIn.questions')}</legend>
        <ul>
          {candidates.map((r, i) => {
            const busy = isOpen(r.path);
            return (
              <li key={r.path}>
                <label>
                  <input
                    type="checkbox"
                    className="qe-checkbox"
                    checked={ticked.has(r.path)}
                    disabled={busy}
                    data-use-in={r.path}
                    data-autofocus={i === 0 ? true : undefined}
                    onChange={(e) => {
                      const on = e.target.checked;
                      setTicked((t) => {
                        const next = new Set(t);
                        if (on) next.add(r.path);
                        else next.delete(r.path);
                        return next;
                      });
                    }}
                  />{' '}
                  {rowName(r)} <code className="qe-to-id">{r.identifier}</code>
                  {busy ? <span className="qe-to-note"> · {st('useIn.openInTab')}</span> : null}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      <p className="qe-to-note">{st('useIn.note')}</p>
    </ShellDialog>
  );
}
