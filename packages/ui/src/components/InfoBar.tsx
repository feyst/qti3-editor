import type { ReactNode } from 'react';

/** Persistent notice above the document, with one dismiss button. */
export function InfoBar({
  children,
  dismissLabel,
  onDismiss,
  label,
}: {
  children: ReactNode;
  dismissLabel: string;
  onDismiss: () => void;
  label: string;
}) {
  return (
    <section aria-label={label} className="qe-infobar">
      <p>{children}</p>
      <button type="button" className="qe-btn" onClick={onDismiss}>
        {dismissLabel}
      </button>
    </section>
  );
}
