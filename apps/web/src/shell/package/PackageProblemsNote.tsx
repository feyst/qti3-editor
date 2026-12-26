import { useShell } from '../context';
import type { Doc } from '../store';
import { usePackageProblemCounts } from './problemCounts';
import { pk } from './texts';

/**
 * The Problems panel on the packing list, the sheet of shared texts and a test: the same answer as
 * the status bar and "Not right yet" (walkthrough H5), not the empty list of a question.
 */
export function PackageProblemsNote({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const counts = usePackageProblemCounts(doc);
  if (!counts || counts.pending) return null;
  const open = counts.errors + counts.warnings;
  // The test page counts the whole package, as Export for delivery does.
  const scope = 'Package';
  if (open === 0) return <p className="qe-empty">{pk(`problems.none${scope}`)}</p>;
  return (
    <div className="qe-empty" data-package-problems>
      <p>{pk(`problems.some${scope}`, { count: open })}</p>
      <p>
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            controller.openPackageList();
          }}
        >
          {pk('problems.go')}
        </button>
      </p>
    </div>
  );
}
