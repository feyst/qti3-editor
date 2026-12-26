import { IconError, IconNote, IconWarning } from '@qti3-editor/ui';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { usePackageActions } from '../package/actions';
import { attentionOf } from '../package/attention';
import { usePackageProblemCounts } from '../package/problemCounts';
import { pk } from '../package/texts';
import { useCountedPackage } from '../package/usePackageEdit';
import type { Doc } from '../store';
import { placeInTest, problemsElsewhere, problemsOfTest, rowKeyOfPlace } from './testProblemPlaces';
import { focusRow } from './TestView';
import { useTest } from './useTest';

/**
 * The Problems panel of a test: what the validation layer finds in the test file (the AUTH rules
 * among them), in plain words, each with a button that goes to its place in the outline, like a
 * problem of a question goes to its place on the page.
 */
export function TestProblems({ doc }: { doc: Doc }) {
  const { t } = useTranslation();
  const { controller } = useShell();
  const test = useTest(doc);
  const loaded = useCountedPackage();
  const path = controller.pathOfDoc(doc.id);
  const entries = useMemo(
    () => (loaded ? problemsOfTest(attentionOf(loaded.pkg, loaded.index), path) : []),
    [loaded, path],
  );
  const counts = usePackageProblemCounts(doc);
  const actions = usePackageActions(loaded?.index ?? null, loaded?.pkg ?? null);
  // The status bar counts the whole package; this list is the test's own. The difference is said.
  const elsewhere = problemsElsewhere(counts, entries);
  const rest =
    elsewhere > 0 ? (
      <div className="qe-empty" data-package-problems>
        <p>{pk('problems.elsewhere', { count: elsewhere })}</p>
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
    ) : null;
  if (entries.length === 0)
    return (
      <>
        {elsewhere === 0 ? <p className="qe-empty">{pk('problems.noneTest')}</p> : null}
        {rest}
      </>
    );
  const root = test.state?.doc.root;
  const go = (at: (typeof entries)[number]['at']): void => {
    const key = root && at ? rowKeyOfPlace(root, at) : null;
    test.patch({
      sheet: 'outline',
      ...(key !== null ? { selected: key } : {}),
    });
    controller.setPanel('properties', true);
    if (key !== null) {
      // The jump is the user's own move: the focus leaves the button for the row.
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      focusRow(key);
    }
  };
  return (
    <>
      <ul className="qe-problems" data-test-problems>
        {entries.map((e) => (
          <li key={e.key}>
            <button
              type="button"
              className={`qe-problem qe-sev-${e.severity}`}
              data-problem-rule={e.rule}
              onClick={() => {
                go(e.at);
              }}
            >
              <span className="qe-problem-sev">
                {e.severity === 'error' ? (
                  <IconError />
                ) : e.severity === 'warning' ? (
                  <IconWarning />
                ) : (
                  <IconNote />
                )}
                <span>{t(e.todo ? 'problems.todo' : `problems.severity.${e.severity}`)}</span>
              </span>
              <span className="qe-problem-msg">{e.text}</span>
              <span className="qe-problem-place">
                {(root && e.at ? placeInTest(root, e.at) : null) ??
                  (e.place || editorT('page.problem.nowhere'))}
              </span>
            </button>
            {/* TEST-10 also has the fix of the questions, as in the packing list (ADR 0069). */}
            {e.rule === 'TEST-10'
              ? e.fixes.map((f) =>
                  f.id === 'rule' ? (
                    <button
                      key={f.fixId}
                      type="button"
                      className="qe-linkbtn"
                      data-problem-fix={f.fixId}
                      onClick={() => {
                        void actions.fix(f);
                      }}
                    >
                      {f.label}
                    </button>
                  ) : null,
                )
              : null}
            {e.source ? (
              <button
                type="button"
                className="qe-linkbtn"
                data-show-xml={e.rule}
                onClick={() => {
                  if (e.source) controller.showInXml(e.source);
                }}
              >
                {editorT('marginView.showInXml')}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {rest}
    </>
  );
}
