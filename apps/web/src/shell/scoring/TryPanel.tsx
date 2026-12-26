import { setMaxScore, type Answer, type ScoringRun } from '@qti3-editor/editor';
import { useViewHandler } from '../viewHandlers';
import type { XmlElement } from '@qti3-editor/qti-model';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { modelMessageText } from '../plainParams';
import { answerLabel } from './answerLabel';
import { s, type Scoring } from './useScoring';
import { withRoot, type Question } from './model';
import { fmtNumber, fmtOutcome } from './values';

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

/** A pair as a key: halves on one space; an unordered `pair` with its halves sorted. */
const pairKey = (v: string, unordered: boolean): string => {
  const halves = v.trim().split(/\s+/);
  return (unordered ? halves.sort() : halves).join(' ');
};

/**
 * The values of a typed answer that are no identifier of the question: an answer of identifiers or
 * pairs (`identifier`, `pair`, `directedPair`) can only use what the interaction has. Without that
 * check "Paris France" quietly scores 0 (doorloop punten geven, point 3).
 */
export function unknownValues(q: Question, typed: string[]): string[] {
  const t = q.decl.baseType;
  if (q.known.length === 0 || (t !== 'identifier' && t !== 'pair' && t !== 'directedPair'))
    return [];
  const known = new Set(q.known);
  return typed.filter((v) => {
    const parts = v.trim().split(/\s+/).filter(Boolean);
    const want = t === 'identifier' ? 1 : 2;
    return parts.length !== want || parts.some((p) => !known.has(p));
  });
}

/** The picture a point answer is given on: of select point, or of the stage of a position object. */
export function pictureOfPoint(
  root: XmlElement,
  rid: string,
): { src: string; alt: string; width: number; height: number } | null {
  const img = (el: XmlElement) =>
    el.children.find((c): c is XmlElement => c.kind === 'element' && c.name === 'img');
  const walk = (el: XmlElement, parent: XmlElement | null): XmlElement | undefined => {
    if (el.attributes['response-identifier'] === rid && el.name.endsWith('-interaction'))
      return el.name === 'qti-position-object-interaction' && parent ? img(parent) : img(el);
    for (const c of el.children)
      if (c.kind === 'element') {
        const found = walk(c, el);
        if (found) return found;
      }
    return undefined;
  };
  const found = walk(root, null);
  const width = Number(found?.attributes['width']);
  const height = Number(found?.attributes['height']);
  if (!found || !(width > 0) || !(height > 0)) return null;
  return { src: found.attributes['src'] ?? '', alt: found.attributes['alt'] ?? '', width, height };
}

const SHOWN_WIDTH = 320;

/**
 * A point answer given by clicking on the picture (walkthrough graphic 2026-12-24, K4): the click
 * becomes "x y" in picture pixels; more points when the question takes more. The text field stays
 * for the keyboard.
 */
function PointPicture({
  root,
  q,
  values,
  set,
}: {
  root: XmlElement;
  q: Question;
  values: string[];
  set: (a: Answer) => void;
}) {
  const { controller } = useShell();
  const picture = pictureOfPoint(root, q.id);
  if (!picture) return null;
  const k = Math.min(1, SHOWN_WIDTH / picture.width);
  const points = values
    .map((v) => v.trim().split(/\s+/).map(Number))
    .filter((p) => p.length === 2 && p.every(Number.isFinite));
  return (
    <button
      type="button"
      className="qe-sc-point-picture"
      data-try-picture={q.id}
      style={{ width: picture.width * k, height: picture.height * k }}
      aria-label={s('try.pointPicture', { alt: picture.alt })}
      onClick={(e) => {
        // A click with the mouse only: Enter or Space has no place on the picture.
        if (e.detail === 0) return;
        const box = e.currentTarget.getBoundingClientRect();
        const x = Math.round((e.clientX - box.left) / k);
        const y = Math.round((e.clientY - box.top) / k);
        const point = `${String(x)} ${String(y)}`;
        set(q.decl.cardinality === 'single' ? point : [...values, point]);
      }}
    >
      <img src={controller.resolveMedia(picture.src)} alt="" draggable={false} />
      {points.map(([x = 0, y = 0], i) => (
        <span
          key={i}
          className="qe-sc-point-mark"
          aria-hidden="true"
          style={{ left: x * k, top: y * k }}
        />
      ))}
    </button>
  );
}

function AnswerInput({ sc, q }: { sc: Scoring; q: Question }) {
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const hintId = useId();
  const value = sc.ui.answers[q.id];
  const set = (a: Answer) => {
    sc.patch({ answers: { ...sc.ui.answers, [q.id]: a } });
  };
  const name = `${s('try.question', { n: q.n })}${q.prompt ? `: ${q.prompt}` : ''}`;
  const single = q.decl.cardinality === 'single';
  // Pairs in teacher words ("Paris → France", "blue in gap 1"), like Points per answer; the
  // identifiers only with Show QTI names (woordenlijst rule 3).
  const unordered = q.decl.baseType === 'pair';
  const norm = (v: string) => (q.pairs.length > 0 ? pairKey(v, unordered) : v);
  const choices =
    q.options.length > 0
      ? q.options.map((o, i) => ({
          id: o.id,
          // An empty answer is named as in Properties ("B. (empty answer)"), not by its
          // identifier (walkthrough 2026-12-25, L-n2).
          text:
            o.text ||
            (o.area !== undefined
              ? s('points.area', { n: o.area })
              : `${String.fromCharCode(65 + i)}. ${editorT('page.props.choice.empty')}`),
        }))
      : q.pairs.map((a) => ({ id: a.key, text: answerLabel(a) }));
  const label = (c: { id: string; text: string }) => (
    <>
      {c.text}
      {showQtiNames && c.text !== c.id ? (
        <>
          {' '}
          <code>{c.id}</code>
        </>
      ) : null}
    </>
  );
  if (choices.length > 0 && single) {
    const on = asList(value).map(norm);
    return (
      <fieldset className="qe-sc-answer">
        <legend>{name}</legend>
        <label>
          <input
            type="radio"
            name={`ans-${q.id}`}
            checked={on.length === 0}
            onChange={() => {
              set(null);
            }}
          />{' '}
          {s('try.noAnswer')}
        </label>
        {choices.map((c) => (
          <label key={c.id}>
            <input
              type="radio"
              name={`ans-${q.id}`}
              checked={on[0] === norm(c.id)}
              onChange={() => {
                set(c.id);
              }}
            />{' '}
            {label(c)}
          </label>
        ))}
      </fieldset>
    );
  }
  if (choices.length > 0) {
    const on = asList(value).map(norm);
    return (
      <fieldset className="qe-sc-answer">
        <legend>{name}</legend>
        {choices.map((c) => (
          <label key={c.id}>
            <input
              type="checkbox"
              checked={on.includes(norm(c.id))}
              onChange={(e) => {
                set(e.target.checked ? [...on, norm(c.id)] : on.filter((x) => x !== norm(c.id)));
              }}
            />{' '}
            {label(c)}
          </label>
        ))}
      </fieldset>
    );
  }
  const unknown = typeof value === 'string' ? unknownValues(q, asList(value)) : [];
  const typed = (
    <label className="qe-sc-answer">
      <span>{name}</span>
      <input
        className="qe-input"
        type="text"
        value={asList(value).join(',')}
        placeholder={s('try.noAnswer')}
        aria-invalid={unknown.length > 0 || undefined}
        aria-describedby={unknown.length > 0 ? hintId : undefined}
        onChange={(e) => {
          set(e.target.value);
        }}
      />
      {unknown.length > 0 ? (
        <span id={hintId} className="qe-sc-warn" data-try-unknown>
          {s('try.unknownAnswer', { values: unknown.join(', ') })}
        </span>
      ) : null}
    </label>
  );
  if (q.decl.baseType !== 'point') return typed;
  return (
    <div className="qe-sc-point">
      {typed}
      <PointPicture root={sc.model.root} q={q} values={asList(value)} set={set} />
    </div>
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
  const { model, ui } = sc;
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const { i18n } = useTranslation();
  const outcomeText = (v: ScoringRun['outcomes'][string]) => fmtOutcome(v, i18n.language);
  const number = (n: number) => fmtNumber(n, i18n.language);
  // A button is pressed or not; it is no question with an answer (walkthrough adaptive K1).
  const questions = model.questions.filter((q) => q.button === undefined);
  const buttons = model.questions.filter((q) => q.button !== undefined);
  const score = now.outcomes['SCORE'];
  const max = now.values.get('MAXSCORE');
  const scoreNum = score?.cardinality === 'single' ? Number(score.value) : NaN;
  const maxNum = max?.cardinality === 'single' ? Number(max.value) : NaN;
  const over = Number.isFinite(scoreNum) && Number.isFinite(maxNum) && scoreNum > maxNum;
  const warnings = [
    ...(over ? [s('try.overMax', { score: number(scoreNum), max: number(maxNum) })] : []),
    ...now.bad.map((id) => {
      const q = model.questions.find((x) => x.id === id);
      return s('try.badAnswer', { q: q ? String(q.n) : id });
    }),
    ...now.errors.map((e) => modelMessageText(e, showQtiNames)),
  ];

  const check = () => {
    const parts = Object.entries(now.outcomes).map(
      ([k, v]) => `${outcomeName(k, showQtiNames)} ${outcomeText(v)}`,
    );
    sc.announce(s('try.checked', { outcomes: parts.join(', ') }));
  };

  // Item › Calculate score (F9) works from anywhere in Scoring, not only from this panel.
  useViewHandler('calculate', { can: () => true, run: check });

  return (
    <div className="qe-sc-try">
      <h3 className="qe-sc-h">{s('try.title')}</h3>
      {questions.length === 0 ? <p>{s('try.noQuestions')}</p> : null}
      {questions.map((q) => (
        <AnswerInput key={q.id} sc={sc} q={q} />
      ))}
      {buttons.length > 0 ? (
        <fieldset className="qe-sc-answer" data-try-buttons>
          <legend>{s('try.buttons')}</legend>
          {buttons.map((q) => (
            <label key={q.id}>
              <input
                type="checkbox"
                checked={asList(sc.ui.answers[q.id]).includes('true')}
                onChange={(e) => {
                  sc.patch({
                    answers: { ...sc.ui.answers, [q.id]: e.target.checked ? 'true' : null },
                  });
                }}
              />{' '}
              {s('try.pressed', { button: q.button ?? q.id })}
              {showQtiNames ? (
                <>
                  {' '}
                  <code>{q.id}</code>
                </>
              ) : null}
            </label>
          ))}
        </fieldset>
      ) : null}
      <div className="qe-sc-buttons">
        <button
          type="button"
          className="qe-btn"
          onClick={() => {
            const answers: Record<string, Answer> = {};
            for (const q of questions) answers[q.id] = correctOf(q);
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
                { name, answers: ui.answers, score: score ? outcomeText(score) : 'NULL' },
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
              <td className={id === 'SCORE' ? 'qe-sc-score' : undefined}>{outcomeText(v)}</td>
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
            sc.announce(s('try.maxSet', { max: number(scoreNum) }));
          }}
        >
          {s('try.setMax', { score: number(scoreNum) })}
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
    </div>
  );
}
