import { engineMessageText, setMaxScore, type Answer, type ScoringRun } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { useShellState } from '../context';
import { s, type Scoring } from './useScoring';
import { withRoot, type Question } from './model';
import { fmtValue } from './values';

const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? textOf(c) : ''))
    .join('');

/** The key of a question as answers: the values of `qti-correct-response`. */
export function correctOf(q: Question): string[] {
  const el = q.decl.element;
  const key = el?.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-correct-response',
  );
  return key
    ? key.children
        .filter((c): c is XmlElement => c.kind === 'element' && c.name === 'qti-value')
        .map((v) => textOf(v).trim())
    : [];
}

const asList = (a: Answer): string[] =>
  a === undefined || a === null
    ? []
    : typeof a === 'string'
      ? a === ''
        ? []
        : a.split(',')
      : [...a];

function AnswerInput({ sc, q }: { sc: Scoring; q: Question }) {
  const value = sc.ui.answers[q.id];
  const set = (a: Answer) => {
    sc.patch({ answers: { ...sc.ui.answers, [q.id]: a } });
  };
  const name = `${s('try.question', { n: q.n })}${q.prompt ? `: ${q.prompt}` : ''}`;
  const single = q.decl.cardinality === 'single';
  if (q.options.length > 0 && single) {
    return (
      <fieldset className="qe-sc-answer">
        <legend>{name}</legend>
        <label>
          <input
            type="radio"
            name={`ans-${q.id}`}
            checked={asList(value).length === 0}
            onChange={() => {
              set(null);
            }}
          />{' '}
          {s('try.noAnswer')}
        </label>
        {q.options.map((o) => (
          <label key={o.id}>
            <input
              type="radio"
              name={`ans-${q.id}`}
              checked={asList(value)[0] === o.id}
              onChange={() => {
                set(o.id);
              }}
            />{' '}
            {o.text || o.id}
          </label>
        ))}
      </fieldset>
    );
  }
  if (q.options.length > 0) {
    const on = asList(value);
    return (
      <fieldset className="qe-sc-answer">
        <legend>{name}</legend>
        {q.options.map((o) => (
          <label key={o.id}>
            <input
              type="checkbox"
              checked={on.includes(o.id)}
              onChange={(e) => {
                set(e.target.checked ? [...on, o.id] : on.filter((x) => x !== o.id));
              }}
            />{' '}
            {o.text || o.id}
          </label>
        ))}
      </fieldset>
    );
  }
  return (
    <label className="qe-sc-answer">
      <span>{name}</span>
      <input
        className="qe-input"
        type="text"
        value={asList(value).join(',')}
        placeholder={s('try.noAnswer')}
        onChange={(e) => {
          set(e.target.value);
        }}
      />
    </label>
  );
}

/**
 * The name of an outcome in Try scoring: SCORE and MAXSCORE in teacher words (woordenlijst W17b,
 * W17c), their QTI names only with Show QTI names. Other variables are the author's own names.
 */
function outcomeName(id: string, showQtiNames: boolean): string {
  if (showQtiNames) return id;
  if (id === 'SCORE') return s('try.score');
  if (id === 'MAXSCORE') return s('try.maximum');
  return id;
}

/** Try scoring (scoring.md section 8): answers in, the engine's outcomes out. */
export function TryPanel({ sc, now }: { sc: Scoring; now: ScoringRun }) {
  const { model, ui, tr } = sc;
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const score = now.outcomes['SCORE'];
  const max = now.values.get('MAXSCORE');
  const scoreNum = score?.cardinality === 'single' ? Number(score.value) : NaN;
  const maxNum = max?.cardinality === 'single' ? Number(max.value) : NaN;
  const over = Number.isFinite(scoreNum) && Number.isFinite(maxNum) && scoreNum > maxNum;
  const warnings = [
    ...(over ? [s('try.overMax', { score: String(scoreNum), max: String(maxNum) })] : []),
    ...now.bad.map((id) => {
      const q = model.questions.find((x) => x.id === id);
      return s('try.badAnswer', { q: q ? String(q.n) : id });
    }),
    ...now.errors.map((e) => engineMessageText(e, tr)),
  ];

  const check = () => {
    const parts = Object.entries(now.outcomes).map(
      ([k, v]) => `${outcomeName(k, showQtiNames)} ${fmtValue(v)}`,
    );
    sc.announce(s('try.checked', { outcomes: parts.join(', ') }));
  };

  return (
    <section
      className="qe-sc-try"
      aria-label={s('try.title')}
      onKeyDown={(e) => {
        if (e.key === 'F9') {
          e.preventDefault();
          check();
        }
      }}
    >
      <h3 className="qe-sc-h">{s('try.title')}</h3>
      {model.questions.length === 0 ? <p>{s('try.noQuestions')}</p> : null}
      {model.questions.map((q) => (
        <AnswerInput key={q.id} sc={sc} q={q} />
      ))}
      <div className="qe-sc-buttons">
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            const answers: Record<string, Answer> = {};
            for (const q of model.questions) answers[q.id] = correctOf(q);
            sc.patch({ answers });
            sc.announce(s('try.correctFilled'));
          }}
        >
          {s('try.useCorrect')}
        </button>
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            sc.patch({ answers: {} });
          }}
        >
          {s('try.clear')}
        </button>
        <button type="button" className="qe-btn" data-scoring-check onClick={check}>
          {s('try.check')}
        </button>
        <button
          type="button"
          className="qe-btn"
          data-scoring-save-student
          onClick={() => {
            const name = s('try.studentName', {
              letter: String.fromCharCode(65 + ui.students.length),
            });
            sc.patch({
              students: [
                ...ui.students,
                { name, answers: ui.answers, score: score ? fmtValue(score) : 'NULL' },
              ],
            });
            sc.announce(s('try.saved', { name }));
          }}
        >
          {s('try.saveStudent')}
        </button>
      </div>
      <table className="qe-sc-results" aria-label={s('try.results')} data-scoring-results>
        <tbody>
          {Object.entries(now.outcomes).map(([id, v]) => (
            <tr key={id}>
              <th scope="row">{outcomeName(id, showQtiNames)}</th>
              <td className={id === 'SCORE' ? 'qe-sc-score' : undefined}>{fmtValue(v)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {over && sc.editable ? (
        <button
          type="button"
          className="qe-btn"
          data-control-id="scoringview.maxscore.set"
          onClick={() => {
            sc.edit(
              (item) =>
                withRoot(item, (root) => {
                  setMaxScore(root, scoreNum);
                }),
              'scoring-maxscore',
            );
            sc.announce(s('try.maxSet', { max: String(scoreNum) }));
          }}
        >
          {s('try.setMax', { score: String(scoreNum) })}
        </button>
      ) : null}
      {warnings.length > 0 ? (
        <ul className="qe-sc-warnings">
          {warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
      {ui.students.length > 0 ? (
        <p className="qe-sc-help">
          {ui.students.map((st) => st.name).join(', ')}
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              sc.patch({ students: [] });
            }}
          >
            {s('try.forgetStudents')}
          </button>
        </p>
      ) : null}
    </section>
  );
}
