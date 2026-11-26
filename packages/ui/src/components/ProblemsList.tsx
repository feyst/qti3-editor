import { IconError, IconNote, IconWarning } from './Icons';

export type Severity = 'error' | 'warning' | 'note';

export interface ProblemRow {
  readonly id: string;
  readonly severity: Severity;
  /** One sentence: what is wrong and why it matters. */
  readonly message: string;
  /** Where: "Question 1, answer A". */
  readonly place: string;
  onActivate: () => void;
}

export function ProblemsList({
  problems,
  severityLabel,
  emptyText,
}: {
  problems: readonly ProblemRow[];
  severityLabel: (severity: Severity) => string;
  emptyText: string;
}) {
  if (problems.length === 0) return <p className="qe-empty">{emptyText}</p>;
  return (
    <ul className="qe-problems">
      {problems.map((problem) => (
        <li key={problem.id}>
          <button
            type="button"
            className={`qe-problem qe-sev-${problem.severity}`}
            data-problem-id={problem.id}
            onClick={problem.onActivate}
          >
            <span className="qe-problem-sev">
              {problem.severity === 'error' ? (
                <IconError />
              ) : problem.severity === 'warning' ? (
                <IconWarning />
              ) : (
                <IconNote />
              )}
              <span>{severityLabel(problem.severity)}</span>
            </span>
            <span className="qe-problem-msg">{problem.message}</span>
            <span className="qe-problem-place">{problem.place}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
