import { useEffect } from 'react';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { pk as packageT } from '../package/texts';
import { activeDoc } from '../store';

/**
 * Shown when "Export for delivery" meets an error of the validation layer, ALT-01 first of all (ADR 0013,
 * ADR 0030, ADR 0043). Saving is never blocked. The author can go to the first problem, or close.
 */
export function ExportBlockedDialog() {
  const { env, controller, store } = useShell();
  const { t } = useTranslation();
  const doc = useShellState((s) => activeDoc(s));
  const dialog = useShellState((s) => s.dialog);
  // The errors of a whole package (Export for delivery), as the gate found them.
  const packageEntries = dialog?.kind === 'exportBlocked' ? dialog.entries : undefined;
  const docId = doc?.id;
  // The check of the gate holds while the dialog is open; when it goes the page is checked as usual.
  useEffect(
    () => () => {
      if (docId === undefined) return;
      controller.page.holdExportGate(docId, false);
      controller.page.refresh(docId);
    },
    [controller, docId],
  );
  const errors = doc ? controller.problemsOf(doc).filter((p) => p.severity === 'error') : [];
  // What the author's changes made, apart from what was wrong when the item arrived (ADR 0013).
  const { fresh, inherited } = doc ? controller.exportErrors() : { fresh: [], inherited: [] };
  const groups = [
    { key: 'fresh', title: editorT('page.export.fresh'), list: fresh },
    { key: 'inherited', title: editorT('page.export.inherited'), list: inherited },
  ].filter((g) => g.list.length > 0 && !packageEntries);
  const split = groups.length > 1;
  const listed: readonly { readonly todo?: boolean }[] = packageEntries ?? errors;
  const onlyTodo = listed.length > 0 && listed.every((e) => e.todo);
  const todoLabel = `${t('problems.todo')}: `;
  const close = () => {
    store.getState().setDialog(null);
  };
  const buttons: DialogButton[] = packageEntries
    ? [
        {
          id: 'go',
          label: packageT('tabTitle'),
          role: 'default',
          onPress: () => {
            close();
            controller.openPackageList();
          },
          keepOpen: true,
        },
        { id: 'close', label: editorT('page.a11y.export.close'), role: 'cancel' },
      ]
    : [
        {
          id: 'go',
          label: editorT('page.a11y.export.goToFirst'),
          role: 'default',
          onPress: () => {
            const first = errors[0];
            close();
            if (first) controller.goToProblem(first, undefined, true);
          },
          keepOpen: true,
        },
        { id: 'close', label: editorT('page.a11y.export.close'), role: 'cancel' },
      ];
  return (
    <ShellDialog
      isOpen
      title={editorT('page.a11y.export.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="export-blocked"
    >
      <p data-export-intro={onlyTodo ? 'todo' : undefined}>
        {editorT(
          onlyTodo
            ? packageEntries
              ? 'page.a11y.export.introTodo'
              : 'page.a11y.export.introTodoItem'
            : packageEntries
              ? 'page.a11y.export.introPackage'
              : 'page.a11y.export.intro',
        )}
      </p>
      <div data-export-errors>
        {packageEntries ? (
          <ul className="qe-a11y-export-list">
            {packageEntries.map((e, i) => (
              <li key={`${e.text}|${String(i)}`}>
                {e.todo ? todoLabel : null}
                {e.text}{' '}
                <span className="qe-prop-hint">
                  {editorT('page.a11y.export.where', { place: e.place })}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
        {groups.map((g) => (
          <section key={g.key} data-export-group={g.key}>
            {split ? <h3 className="qe-prop-hint">{g.title}</h3> : null}
            <ul className="qe-a11y-export-list">
              {g.list.map((p) => (
                <li key={p.id}>
                  {p.todo ? todoLabel : null}
                  {p.message}{' '}
                  <span className="qe-prop-hint">
                    {editorT('page.a11y.export.where', { place: p.place })}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </ShellDialog>
  );
}
