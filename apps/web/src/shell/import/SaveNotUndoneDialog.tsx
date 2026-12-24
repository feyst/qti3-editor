import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useShell } from '../context';
import { ir } from './texts';

/**
 * A folder whose last save was cut off and could not be put back (ADR 0013): it is open read-only. Two calm
 * sentences; what is in the folder is behind Details.
 */
export function SaveNotUndoneDialog() {
  const { env, store, controller } = useShell();
  const close = () => {
    store.getState().setDialog(null);
    controller.focusDocument();
  };
  const buttons: DialogButton[] = [
    { id: 'close', label: ir('saveNotUndone.close'), role: 'default' },
  ];
  return (
    <ShellDialog
      isOpen
      title={ir('saveNotUndone.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="save-not-undone"
    >
      <p>{ir('saveNotUndone.text')}</p>
      <details className="qe-details">
        <summary>{ir('saveNotUndone.details')}</summary>
        <p>{ir('saveNotUndone.more')}</p>
      </details>
    </ShellDialog>
  );
}
