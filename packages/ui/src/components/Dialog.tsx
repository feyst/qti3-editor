import { useEffect, useLayoutEffect, useRef, type SyntheticEvent, type ReactNode } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { focusFallback } from '../focus/restore';
import type { Os } from '../keys/keys';

export type DialogButtonRole = 'default' | 'destructive' | 'normal' | 'cancel';

export interface DialogButton {
  readonly id: string;
  readonly label: string;
  readonly role: DialogButtonRole;
  /** Runs the action; the dialog then closes unless `keepOpen` is set. */
  onPress?: () => void;
  readonly keepOpen?: boolean;
  /** The button is shown but cannot be used (a default button that is disabled also stops Enter). */
  readonly disabled?: boolean;
  /** The control id of the button in the coverage matrix (`data-control-id`). */
  readonly controlId?: string;
}

/**
 * Button order per platform (schil.md section 7). Windows: default first, right-aligned.
 * macOS and GNOME (Linux): destructive and other choices left, Cancel and then the default
 * button last.
 */
export function orderDialogButtons<T extends { role: DialogButtonRole }>(
  buttons: readonly T[],
  os: Os,
): T[] {
  const by = (role: DialogButtonRole) => buttons.filter((b) => b.role === role);
  const others = [...by('destructive'), ...by('normal')];
  if (os === 'win') return [...by('default'), ...others, ...by('cancel')];
  return [...others, ...by('cancel'), ...by('default')];
}

export interface ShellDialogProps {
  isOpen: boolean;
  title: string;
  os: Os;
  buttons: readonly DialogButton[];
  /** Called for every way of closing (buttons, Esc). */
  onClose: () => void;
  children: ReactNode;
  /** Id for tests. */
  dialogId?: string;
}

/**
 * Modal dialog on React Aria: focus is held inside (`aria-modal`), Esc closes, focus returns
 * to the opener. Initial focus: first text field (text selected), else the default button.
 * `Enter` in a text field activates the default button.
 */
export function ShellDialog({
  isOpen,
  title,
  os,
  buttons,
  onClose,
  children,
  dialogId,
}: ShellDialogProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const ordered = orderDialogButtons(buttons, os);
  const defaultButton = buttons.find((b) => b.role === 'default');

  useEffect(() => {
    if (!isOpen) return;
    const form = formRef.current;
    if (!form) return;
    const target =
      form.querySelector<HTMLElement>('[data-autofocus]') ??
      form.querySelector<HTMLElement>('input[type="text"], input:not([type]), textarea') ??
      form.querySelector<HTMLElement>('[data-default-button]');
    if (target) {
      target.focus();
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)
        target.select();
    }
  }, [isOpen]);

  // The element that had the focus when the dialog appeared. React Aria puts the focus back in an animation
  // frame, so for a moment (longer in WebKit) it sits on body, where a screen reader says "document" and a
  // keyboard user sees no focus. Give it back synchronously when the dialog goes, unless the focus is already
  // somewhere that is not the dialog or body.
  const opener = useRef<Element | null>(isOpen ? document.activeElement : null);
  useLayoutEffect(() => {
    if (isOpen) opener.current ??= document.activeElement;
    return () => {
      const target = opener.current;
      opener.current = null;
      // Not in the cleanup itself: the page is still hidden for assistive technology (and not focusable)
      // there. A microtask runs right after the commit, before any animation frame or paint.
      queueMicrotask(() => {
        const now = document.activeElement;
        if (now && now !== document.body && now.isConnected) return;
        if (target instanceof HTMLElement && target.isConnected && target !== document.body)
          target.focus();
        if (document.activeElement === document.body) focusFallback();
      });
    };
  }, [isOpen]);

  const press = (button: DialogButton) => {
    button.onPress?.();
    if (!button.keepOpen) onClose();
  };

  const onSubmit = (event: SyntheticEvent) => {
    event.preventDefault();
    if (defaultButton && !defaultButton.disabled) press(defaultButton);
  };

  return (
    <ModalOverlay
      isOpen={isOpen}
      isDismissable={false}
      isKeyboardDismissDisabled={false}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      className="qe-overlay"
    >
      <Modal className="qe-dialog" data-dialog-id={dialogId}>
        <Dialog className="qe-dialog-inner" aria-label={title}>
          <form ref={formRef} onSubmit={onSubmit}>
            <Heading slot="title" className="qe-dialog-title">
              {title}
            </Heading>
            <div className="qe-dialog-body">{children}</div>
            <div className="qe-dialog-buttons">
              {ordered.map((button) => (
                <button
                  key={button.id}
                  type={button.role === 'default' ? 'submit' : 'button'}
                  className={`qe-btn${button.role === 'default' ? ' qe-btn-default' : ''}`}
                  data-default-button={button.role === 'default' ? 'true' : undefined}
                  data-button-id={button.id}
                  data-control-id={button.controlId}
                  disabled={button.disabled === true}
                  onClick={
                    button.role === 'default'
                      ? undefined
                      : () => {
                          press(button);
                        }
                  }
                >
                  {button.label}
                </button>
              ))}
            </div>
          </form>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
