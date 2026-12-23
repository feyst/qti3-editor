import type { PciChange } from '@qti3-editor/editor';
import { ShellDialog, type DialogButton } from '@qti3-editor/ui';
import { useEffect } from 'react';
import { useShell } from './context';
import { editorT } from './editorTexts';
import { afterDialogFrame } from './focus';

/** One change in plain words, e.g. `data-selected_color: “green” → “blue”`. */
export function describeChange(c: PciChange): string {
  return editorT(`page.props.pci.change.${c.kind}`, {
    name: c.name ?? '',
    from: c.from ?? '',
    to: c.to ?? '',
    rid: c.rid,
  });
}

/**
 * Ctrl+S on a file with a custom question (overige.md 6.3): what changes, the changed lines, and
 * Save. Focus is on Save; Esc cancels and the focus goes back to where it was.
 */
export function PciSaveDialog({ docId }: { docId: string }) {
  const { env, controller, store } = useShell();
  const diff = controller.pciDiff(docId);
  // Focus on Save (the changed lines are a scrollable region, the first thing the dialog could focus).
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>('[data-default-button]')?.focus();
    });
    return () => {
      window.cancelAnimationFrame(id);
    };
  }, []);
  const close = () => {
    store.getState().setDialog(null);
    afterDialogFrame(() => {
      if (document.activeElement === document.body || !document.activeElement)
        controller.focusDocument();
    });
  };
  const buttons: DialogButton[] = [
    {
      id: 'save',
      label: editorT('page.props.pci.saveDo'),
      role: 'default',
      onPress: () => {
        void controller.confirmPciSave(docId).then(() => {
          if (diff)
            controller.announce(
              editorT('page.props.pci.saved', {
                count: diff.changes.length,
                what: diff.changes.map(describeChange).join('; '),
              }),
            );
        });
      },
    },
    { id: 'cancel', label: editorT('page.props.pci.saveCancel'), role: 'cancel' },
  ];
  return (
    <ShellDialog
      isOpen
      title={editorT('page.props.pci.saveTitle')}
      os={env.os}
      buttons={buttons}
      onClose={close}
      dialogId="pci-save"
    >
      {diff ? (
        <>
          <p data-ix="pci-save-heading">
            {editorT('page.props.pci.saveHeading', { changed: diff.changed, kept: diff.kept })}
          </p>
          {diff.layoutDiffers ? (
            <p className="qe-hint">{editorT('page.props.pci.saveLayout')}</p>
          ) : null}
          {diff.changes.length > 0 ? (
            <>
              <h3 className="qe-subheading">{editorT('page.props.pci.saveChanges')}</h3>
              <ul className="qe-pci-changes">
                {diff.changes.map((c, i) => (
                  <li key={i}>
                    <code>{describeChange(c)}</code>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <h3 className="qe-subheading">{editorT('page.props.pci.saveLines')}</h3>
          <pre
            className="qe-pci-diff"
            tabIndex={0}
            aria-label={editorT('page.props.pci.saveLines')}
          >
            {diff.lines.map((l, i) => (
              <span key={i} className={`qe-pci-diff-${l.sign === '-' ? 'old' : 'new'}`}>
                {`${l.sign} ${l.text}\n`}
              </span>
            ))}
          </pre>
        </>
      ) : null}
    </ShellDialog>
  );
}
