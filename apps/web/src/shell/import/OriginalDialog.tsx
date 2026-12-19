import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useShell } from '../context';
import { ir } from './texts';

/**
 * What stood in the place of a part that could not be converted, as the QTI 2.x file had it. Read
 * only: it is for copying and for setting the part up again (ADR 0063).
 */
export function ImportOriginalDialog({ text }: { text: string }) {
  const { env, store, controller } = useShell();
  const close = () => {
    store.getState().setDialog(null);
    controller.focusDocument();
  };
  const buttons: DialogButton[] = [
    {
      id: 'copy',
      label: ir('original.copy'),
      role: 'default',
      keepOpen: true,
      onPress: () => {
        void navigator.clipboard
          .writeText(text)
          .then(() => {
            controller.announce(ir('original.copied'));
          })
          .catch(() => undefined);
      },
    },
    { id: 'close', label: ir('original.close'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={ir('original.title')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="import-original"
    >
      <p>{ir('original.hint')}</p>
      <pre
        className="qe-import-original"
        data-import-original-text
        tabIndex={0}
        aria-label={ir('original.label')}
      >
        {text}
      </pre>
    </ShellDialog>
  );
}
