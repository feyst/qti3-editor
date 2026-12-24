import type { ReactNode } from 'react';
import { IconCheck, IconError, IconNote, IconWarning } from './Icons';

export function StatusBar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <footer aria-label={label} className="qe-statusbar">
      {children}
    </footer>
  );
}

export function StatusSegment({ children, grow }: { children: ReactNode; grow?: boolean }) {
  return <div className={`qe-status-seg${grow ? ' qe-status-grow' : ''}`}>{children}</div>;
}

/** Problem counter button: shape + word (octagon "2 errors", triangle "1 warning", check "No problems"). */
export function ProblemCounter({
  kind,
  label,
  hint,
  onPress,
}: {
  kind: 'error' | 'warning' | 'note' | 'none';
  label: string;
  /** What the button does, read after its name (and the tooltip). */
  hint?: string;
  onPress?: () => void;
}) {
  const icon =
    kind === 'error' ? (
      <IconError />
    ) : kind === 'warning' ? (
      <IconWarning />
    ) : kind === 'note' ? (
      <IconNote />
    ) : (
      <IconCheck />
    );
  return (
    <button
      type="button"
      className={`qe-problem-counter qe-sev-${kind}`}
      title={hint}
      onClick={onPress}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
