import { useMemo } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { whoSees, type Row, type RowWhen, type Student } from './whoSees';
import './whosees.css';

const studentName = (s: Student): string =>
  editorT(`whosees.student.${s.kind}`, { n: String(s.question ?? ''), answer: s.answer ?? '' });

const whenText = (w: RowWhen): string =>
  w.kind === 'chosen'
    ? editorT('whosees.when.chosen', { answer: w.answer })
    : w.kind === 'other'
      ? editorT('whosees.when.other')
      : editorT(`whosees.when.${w.kind}`, { n: String(w.question) });

/**
 * Who sees what (ADR 0042, variant D; View › Who sees what): a table under the page with a row per
 * feedback and a column per example student. Every cell is the answer of the item session of the
 * model after that student handed in his answers; the table reads, it never decides.
 */
export function WhoSeesPanel({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const on = useShellState((s) => s.whoSees);
  // `doc` changes with every edit; the rules that show the feedback are written with the body.
  const table = useMemo(() => {
    if (!on) return null;
    const item = controller.page.currentItem(doc.id);
    return item ? whoSees(item) : null;
  }, [on, controller, doc]);
  if (!on || !table) return null;
  const { students, rows, scores, error } = table;
  return (
    <section className="qe-whosees" aria-labelledby="qe-whosees-title" data-who-sees>
      <h2 id="qe-whosees-title" className="qe-whosees-title">
        {editorT('whosees.title')}
      </h2>
      {error !== null ? (
        <p role="alert" className="qe-error">
          {editorT('whosees.error', { why: error })}
        </p>
      ) : rows.length === 0 ? (
        <p className="qe-hint">{editorT('whosees.none')}</p>
      ) : students.length === 0 ? (
        <p className="qe-hint">{editorT('whosees.noStudents')}</p>
      ) : (
        <>
          <p className="qe-hint">{editorT('whosees.intro')}</p>
          <div className="qe-whosees-scroll">
            <table className="qe-whosees-table">
              <thead>
                <tr>
                  <th scope="col">{editorT('whosees.feedback')}</th>
                  {students.map((s) => (
                    <th key={s.id} scope="col" data-student={s.id}>
                      {studentName(s)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row, i) => (
                  <FeedbackRow key={i} row={row} students={students} index={i} />
                ))}
              </tbody>
              <tfoot>
                <tr data-count-row>
                  <th scope="row">{editorT('whosees.count')}</th>
                  {students.map((s, i) => (
                    <td key={s.id}>{String(rows.filter((r) => r.shown[i] === true).length)}</td>
                  ))}
                </tr>
                <tr data-score-row>
                  <th scope="row">{editorT('whosees.score')}</th>
                  {scores.map((score, i) => (
                    <td key={students[i]?.id ?? i}>
                      {score === null ? editorT('whosees.scoreNone') : String(score)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

function FeedbackRow({
  row,
  students,
  index,
}: {
  row: Row;
  students: readonly Student[];
  index: number;
}) {
  const never = row.shown.every((x) => !x);
  const kind =
    row.element === 'qti-modal-feedback'
      ? 'modal'
      : row.element === 'qti-feedback-block'
        ? 'block'
        : 'inline';
  return (
    <tr data-feedback-row={index} data-never={never ? 'true' : undefined}>
      <th scope="row">
        <span className="qe-whosees-kind">{editorT(`whosees.kind.${kind}`)}</span>{' '}
        <span className="qe-whosees-text">{row.text || editorT('whosees.empty')}</span>
        <span className="qe-whosees-when">{whenText(row.when)}</span>
        {never ? <span className="qe-whosees-never">{editorT('whosees.never')}</span> : null}
      </th>
      {students.map((s, i) => {
        const yes = row.shown[i] === true;
        return (
          <td key={s.id} data-shown={yes ? 'true' : 'false'}>
            <span aria-hidden="true">{yes ? '✓' : '–'}</span>
            <span className="qe-sr">
              {yes ? editorT('whosees.shown') : editorT('whosees.notShown')}
            </span>
          </td>
        );
      })}
    </tr>
  );
}
