import { computedMaxScore, maxScoreOf } from '@qti3-editor/editor';
import { useShell, useShellState } from '../context';
import { kindName } from '../plainNames';
import { correctOf } from './TryPanel';
import { s, type Scoring } from './useScoring';
import type { Question } from './model';

/** How a question is scored now, read from the item (the words of scoring.md section 3). */
function howOf(sc: Scoring, q: Question): string {
  const external = sc.model.decls.find(
    (d) =>
      d.kind === 'outcome' &&
      d.externalScored !== undefined &&
      (d.id === `SCORE_${q.id}` || d.id.startsWith(`SCORE_${q.id}_`) || d.id === 'SCORE'),
  );
  if (external)
    return external.externalScored === 'human' ? s('points.byPerson') : s('points.byMachine');
  if (q.decl.hasAreaMapping) return s('points.perArea');
  if (q.decl.hasMapping) return s('points.perAnswer');
  if (correctOf(q).length > 0) return s('points.rightOrWrong');
  return s('points.notScored');
}

/**
 * Layer 1 (scoring.md section 3): one row per question, with how its points are given. The words are
 * read from the item; they are changed in Properties of the question (design step 3c), not here yet.
 */
export function PointsTab({ sc }: { sc: Scoring }) {
  const { controller } = useShell();
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const { model } = sc;
  // A response processing template declares no MAXSCORE: the editor computes it (ADR 0029 section 3).
  const computed = computedMaxScore(model.root);
  const max = maxScoreOf(model.root) ?? (computed === null ? undefined : String(computed));
  return (
    <div className="qe-sc-points">
      {model.questions.length === 0 ? (
        <p>{s('points.noQuestions')}</p>
      ) : (
        <table className="qe-sc-table" data-scoring-points>
          <thead>
            <tr>
              <th scope="col">{s('points.colQuestion')}</th>
              <th scope="col">{s('points.colAnswer')}</th>
              <th scope="col">{s('points.colHow')}</th>
            </tr>
          </thead>
          <tbody>
            {model.questions.map((q) => (
              <tr key={q.id}>
                <th scope="row">
                  {s('try.question', { n: q.n })}
                  {q.prompt ? <span className="qe-sc-prompt"> {q.prompt}</span> : null}
                </th>
                <td data-scoring-kind={q.kind}>{kindName(q.kind, showQtiNames)}</td>
                <td data-scoring-how={q.id}>{howOf(sc, q)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={2}>
                {s('points.highest')}
              </th>
              <td data-scoring-highest>{max ?? s('points.unknown')}</td>
            </tr>
          </tfoot>
        </table>
      )}
      <p className="qe-sc-help">{s('points.help')}</p>
      <button
        type="button"
        className="qe-btn"
        onClick={() => {
          controller.setView('page');
        }}
      >
        {s('points.toPage')}
      </button>
    </div>
  );
}
