import type { ReactNode } from 'react';

/** Persistent notice above the document, with one dismiss button and at most one other button. */
export function InfoBar({
  children,
  action,
  dismissLabel,
  onDismiss,
  label,
}: {
  children: ReactNode;
  action?: { readonly label: string; readonly onPress: () => void };
  dismissLabel: string;
  onDismiss: () => void;
  label: string;
}) {
  return (
    <section aria-label={label} className="qe-infobar">
      <p>{children}</p>
      {action ? (
        <button type="button" className="qe-btn" onClick={action.onPress}>
          {action.label}
        </button>
      ) : null}
      <button type="button" className="qe-btn" onClick={onDismiss}>
        {dismissLabel}
      </button>
    </section>
  );
}
