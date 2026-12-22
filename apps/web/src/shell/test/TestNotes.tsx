import { testOutline } from '@qti3-editor/editor';
import { validation } from '@qti3-editor/qti-model';
import { useMemo, useState } from 'react';
import { useShell } from '../context';
import { Card, nextChangeKey, useFixes } from '../margin/ProblemMargin';
import { fixText, mt } from '../margin/texts';
import type { Problem } from '../problems';
import { validateTest } from './validateTest';
import type { Doc } from '../store';
import { useTest } from './useTest';

/**
 * The notes of a test under the outline (the Problems panel of the test page is `TestProblems`;
 * both read `validateTest`, this one has the solutions as buttons), with the same buttons as the margin of an
 * item (ADR 0052): the validation layer's problems of the test document, a solution as a button,
 * and a button that cannot be used now says why (TEST-08: a section with instructions or a jump
 * to it). A fix is one step of the history of the test.
 */
export function TestNotes({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const { state, apply } = useTest(doc);
  const testDoc = state?.doc;
  const problems = useMemo(
    () => (testDoc ? validateTest(testDoc, doc.draft) : []),
    [testDoc, doc.draft],
  );
  const fixes = useFixes(testDoc ?? null, problems, NO_CONTEXT);
  const [failed, setFailed] = useState<{ id: string; text: string } | null>(null);
  if (!state || problems.length === 0) return null;

  const fix = (problem: Problem, chosen: validation.Fix, input?: string) => {
    const source = problem.source;
    if (!source) return;
    const result = validation.applyFix(state.doc, source, chosen.id, input, NO_CONTEXT);
    if (result.error) {
      setFailed({ id: problem.id, text: fixText(result.error.code, result.error.params ?? {}) });
      return;
    }
    setFailed(null);
    const done = apply(
      {
        doc: result.document,
        selected: testOutline.pathFromKey(state.selected),
        changed: true,
        message: 'changed',
      },
      nextChangeKey(problem, chosen.id),
    );
    if (done) controller.announce(mt('solved', { count: Math.max(problems.length - 1, 0) }));
  };

  return (
    <section className="qe-margin qe-test-notes" aria-label={mt('title')} data-problem-margin>
      <h2>
        {mt('title')} <span className="qe-muted">{mt('count', { count: problems.length })}</span>
      </h2>
      <ol className="qe-margin-list">
        {problems.map((problem) => (
          <Card
            key={problem.id}
            problem={problem}
            fixes={fixes.get(problem.id)}
            failed={failed?.id === problem.id ? failed.text : null}
            onShow={() => undefined}
            onFix={(chosen, input) => {
              fix(problem, chosen, input);
            }}
          />
        ))}
      </ol>
    </section>
  );
}

const NO_CONTEXT: validation.FixContext = {};
