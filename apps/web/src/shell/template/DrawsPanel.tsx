import {
  choicesOf,
  numberOf,
  removeVariable,
  showValue,
  shownWith,
  templateVariables,
  variableInUse,
  type Draw,
} from '@qti3-editor/editor';
import { descendants, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { useMemo } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { drawAgainCommand, drawsOf, hasDraws, lockDraw, useDrawsTick } from './drawsStore';
import { saysOf } from './says';
import './template.css';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const letter = (i: number): string => LETTERS[i] ?? String(i + 1);

interface Question {
  response: string;
  /** The answers of a question that has them (multiple choice), in the order of the page. */
  choices: XmlElement[];
}

function questionsOf(root: XmlElement): Question[] {
  const interactions = descendants(root).filter(
    (e) => e.name.endsWith('-interaction') && e.attributes['response-identifier'] !== undefined,
  );
  return root.children
    .filter((c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-declaration')
    .map((d) => {
      const response = d.attributes['identifier'] ?? '';
      const ix = interactions.find((e) => e.attributes['response-identifier'] === response);
      return { response, choices: ix?.name === 'qti-choice-interaction' ? choicesOf(ix) : [] };
    });
}

/** The correct answer of a draw as the author knows it: the letter of an answer, else the value. */
function correctText(q: Question, draw: Draw): string {
  const value = draw.correct[q.response];
  if (value === undefined || value === null) return editorT('template.draws.noKey');
  if (q.choices.length > 0 && value.cardinality !== 'record') {
    const ids = value.cardinality === 'single' ? [value.value] : value.value;
    const letters = ids.map((id) => {
      const at = q.choices.findIndex((c) => c.attributes['identifier'] === id);
      return at < 0 ? String(id) : letter(at);
    });
    return letters.join(', ');
  }
  return showValue(value) || editorT('template.draws.empty');
}

function shownText(q: Question, draw: Draw): string {
  const shown = q.choices
    .map((c, i) => (shownWith(c, draw.values) ? letter(i) : null))
    .filter((l): l is string => l !== null);
  if (shown.length === q.choices.length) return editorT('template.draws.allShown');
  return shown.length === 0 ? editorT('template.draws.noneShown') : shown.join(', ');
}

function scoreText(draw: Draw): { text: string; zero: boolean } {
  const score = numberOf(draw.rightScore);
  if (Object.keys(draw.correct).length === 0 || score === null)
    return { text: editorT('template.draws.noKey'), zero: false };
  if (score <= 0) return { text: editorT('template.draws.scoreZero', { score }), zero: true };
  const max = numberOf(draw.maxScore);
  return {
    text: max === null ? String(score) : editorT('template.draws.scoreOf', { score, max }),
    zero: false,
  };
}

/**
 * The Draws table under the page (ADR 0045): what five students get, one column per draw. Shown
 * as soon as the item has template processing.
 */
export function DrawsPanel({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const showQtiNames = useShellState((s) => s.showQtiNames);
  // Draw again and Lock change the draws, not the item.
  useDrawsTick((s) => s.n);
  // `doc` is a new object after every change of the document; the item follows it.
  const item = useMemo<ItemDocument | null>(
    () => controller.page.currentItem(doc.id),

    [controller, doc],
  );
  const view = useMemo(() => {
    if (!item || !hasDraws(item)) return null;
    const root = item.root;
    const named = new Set(
      descendants(root)
        .map((e) => e.attributes['template-identifier'])
        .filter((v): v is string => v !== undefined),
    );
    return {
      root,
      item,
      // A variable that only says whether an answer is shown has its own row: Answers shown.
      variables: templateVariables(root).filter((v) => !named.has(v.id)),
      questions: questionsOf(root),
    };
  }, [item]);
  if (!view) return null;
  const { root, variables, questions } = view;
  const draws = drawsOf(doc.id, view.item);
  const several = questions.length > 1;
  const conditional = questions.filter((q) =>
    q.choices.some((c) => c.attributes['template-identifier'] !== undefined),
  );
  const tries = draws.some((d) => d.attempts > 1 || d.failed);
  const scores = draws.map(scoreText);

  const remove = (name: string) => {
    const done = controller.page.editItem(
      doc.id,
      (it) => removeVariable(it, name),
      `template-remove-${name}`,
    );
    controller.announce(
      editorT(done ? 'template.draws.removed' : 'template.draws.inUse', { name }),
    );
    window.requestAnimationFrame(() => {
      const again = document.querySelector<HTMLElement>('[data-control-id="template.draws.again"]');
      if (again) again.focus();
      else controller.focusDocument();
    });
  };

  return (
    <section className="qe-draws" aria-labelledby="qe-draws-title" data-draws>
      <div className="qe-draws-head">
        <h2 id="qe-draws-title" className="qe-draws-title">
          {editorT('template.draws.title')}
        </h2>
        <p className="qe-draws-help" id="qe-draws-help">
          {editorT('template.draws.help')}
        </p>
        <button
          type="button"
          className="qe-btn"
          data-control-id="template.draws.again"
          aria-keyshortcuts="F9"
          onClick={() => {
            drawAgainCommand(controller, doc.id);
          }}
        >
          {editorT('template.draws.again')}
          <kbd className="qe-draws-key">{editorT('template.draws.againHint')}</kbd>
        </button>
      </div>
      <div className="qe-draws-wrap">
        <table className="qe-draws-table" aria-describedby="qe-draws-help">
          <thead>
            <tr>
              <th scope="col">{editorT('template.draws.variable')}</th>
              {draws.map((d, i) => (
                <th scope="col" key={i} data-draw={i + 1} data-seed={d.seed}>
                  <span className="qe-draws-col">
                    {editorT('template.draws.column', { n: i + 1 })}
                  </span>
                  {showQtiNames ? (
                    <span className="qe-draws-seed">
                      {editorT('template.draws.seed', { seed: d.seed })}
                    </span>
                  ) : null}
                  <button
                    type="button"
                    className="qe-btn qe-draws-lock"
                    data-control-id="template.draws.lock"
                    aria-pressed={d.locked}
                    aria-label={editorT('template.draws.lockName', { n: i + 1 })}
                    onClick={() => {
                      lockDraw(doc.id, i, !d.locked);
                      controller.announce(
                        editorT(d.locked ? 'template.draws.unlocked' : 'template.draws.locked', {
                          n: i + 1,
                        }),
                      );
                    }}
                  >
                    {editorT('template.draws.lock')}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {variables.map((v) => (
              <tr key={v.id} data-variable={v.id}>
                <th scope="row">
                  <span className="qe-draws-name">{`«${v.id}»`}</span>
                  <span className="qe-draws-says">{saysOf(v)}</span>
                  {v.uses === 0 ? (
                    <span className="qe-draws-note">{editorT('template.draws.notInText')}</span>
                  ) : null}
                  {variableInUse(root, v.id) ? null : (
                    <button
                      type="button"
                      className="qe-linkbtn"
                      data-control-id="template.draws.remove"
                      aria-label={editorT('template.draws.removeName', { name: v.id })}
                      onClick={() => {
                        remove(v.id);
                      }}
                    >
                      {editorT('template.draws.remove')}
                    </button>
                  )}
                </th>
                {draws.map((d, i) => (
                  <td key={i} className={d.locked ? 'is-locked' : undefined}>
                    {showValue(d.values[v.id]) || editorT('template.draws.empty')}
                  </td>
                ))}
              </tr>
            ))}
            {questions.map((q, n) => (
              <tr key={`c-${q.response}`} data-correct={q.response}>
                <th scope="row">
                  {several
                    ? editorT('template.draws.correctOf', { n: n + 1 })
                    : editorT('template.draws.correct')}
                </th>
                {draws.map((d, i) => (
                  <td key={i}>{correctText(q, d)}</td>
                ))}
              </tr>
            ))}
            {conditional.map((q) => (
              <tr key={`s-${q.response}`} data-shown={q.response}>
                <th scope="row">
                  {several
                    ? editorT('template.draws.shownOf', { n: questions.indexOf(q) + 1 })
                    : editorT('template.draws.shown')}
                </th>
                {draws.map((d, i) => (
                  <td key={i}>{shownText(q, d)}</td>
                ))}
              </tr>
            ))}
            {tries ? (
              <tr data-tries>
                <th scope="row">{editorT('template.draws.tries')}</th>
                {draws.map((d, i) => (
                  <td key={i}>
                    {d.failed
                      ? editorT('template.draws.triesFailed', { n: d.attempts })
                      : String(d.attempts)}
                  </td>
                ))}
              </tr>
            ) : null}
            {questions.length > 0 ? (
              <tr data-right-scores>
                <th scope="row">{editorT('template.draws.rightScores')}</th>
                {scores.map((s, i) => (
                  <td key={i} className={s.zero ? 'is-wrong' : undefined}>
                    {s.text}
                  </td>
                ))}
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {draws.some((d) => d.failed) || scores.some((s) => s.zero) ? (
        <ul className="qe-draws-warnings">
          {draws.map((d, i) =>
            d.failed ? (
              <li key={`f-${String(i)}`}>
                {editorT('template.draws.failed', { n: i + 1, tries: d.attempts })}
              </li>
            ) : null,
          )}
          {scores.map((s, i) =>
            s.zero ? (
              <li key={`z-${String(i)}`}>{editorT('template.draws.zeroScore', { n: i + 1 })}</li>
            ) : null,
          )}
        </ul>
      ) : null}
    </section>
  );
}
