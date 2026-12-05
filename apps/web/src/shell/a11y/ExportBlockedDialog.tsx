import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { activeDoc } from '../store';

/**
 * Shown when "Export for delivery" meets an error of the validation layer, ALT-01 first of all (ADR 0013,
 * ADR 0030, ADR 0043). Saving is never blocked. The author can go to the first problem, or close.
 */
export function ExportBlockedDialog() {
  const { env, controller, store } = useShell();
  const doc = useShellState((s) => activeDoc(s));
  const errors = doc ? controller.problemsOf(doc).filter((p) => p.severity === 'error') : [];
  // What the author's changes made, apart from what was wrong when the item arrived (ADR 0013).
  const { fresh, inherited } = doc ? controller.exportErrors() : { fresh: [], inherited: [] };
  const groups = [
    { key: 'fresh', title: editorT('page.export.fresh'), list: fresh },
    { key: 'inherited', title: editorT('page.export.inherited'), list: inherited },
  ].filter((g) => g.list.length > 0);
  const split = groups.length > 1;
  const close = () => {
    store.getState().setDialog(null);
  };
  const buttons: DialogButton[] = [
    {
      id: 'go',
      label: editorT('page.a11y.export.goToFirst'),
      role: 'default',
      onPress: () => {
        const first = errors[0];
        close();
        if (first) controller.goToProblem(first);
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
      <p>{editorT('page.a11y.export.intro')}</p>
      <div data-export-errors>
        {groups.map((g) => (
          <section key={g.key} data-export-group={g.key}>
            {split ? <h3 className="qe-prop-hint">{g.title}</h3> : null}
            <ul className="qe-a11y-export-list">
              {g.list.map((p) => (
                <li key={p.id}>
                  {p.message} <span className="qe-prop-hint">{p.place}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </ShellDialog>
  );
}
