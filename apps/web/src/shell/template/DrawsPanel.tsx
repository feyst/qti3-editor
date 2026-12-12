import {
  conditionalChoices,
  describeCorrect,
  hiddenChoices,
  numberOf,
  removeVariable,
  showValue,
  templateVariables,
  templateShowKey,
  variableInUse,
  type Draw,
  type ShownDraw,
} from '@qti3-editor/editor';
import { descendants, rp, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { useEffect, useMemo } from 'react';
import { useShell, useShellState } from '../context';
import { editorT, type AppTextKey } from '../editorTexts';
import type { Doc } from '../store';
import {
  drawAgainCommand,
  drawsOf,
  hasDraws,
  lockDraw,
  showDraw,
  shownDrawOf,
  useDrawsTick,
} from './drawsStore';
import { testSources, testValuesForItem } from '../test/itemInTests';
import { useTestStore } from '../test/state';
import { saysOf } from './says';
import './template.css';

interface Question {
  response: string;
  interaction: XmlElement | undefined;
  /** The answers, gaps or areas that are shown only when a condition holds. */
  conditional: boolean;
}

function questionsOf(root: XmlElement): Question[] {
  const interactions = descendants(root).filter(
    (e) => e.name.endsWith('-interaction') && e.attributes['response-identifier'] !== undefined,
  );
  return root.children
    .filter((c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-declaration')
    .map((d) => {
      const response = d.attributes['identifier'] ?? '';
      const interaction = interactions.find(
        (e) => e.attributes['response-identifier'] === response,
      );
      return {
        response,
        interaction,
        conditional: interaction
          ? conditionalChoices(interaction).some(
              (c) => c.element.attributes['template-identifier'] !== undefined,
            )
          : false,
      };
    });
}

/** The correct answer of a draw as the author knows it: the letter of an answer, else the value. */
function correctText(q: Question, draw: Draw): string {
  const value = draw.correct[q.response];
  if (value === undefined || value === null) return editorT('template.draws.noKey');
  return describeCorrect(q.interaction, value) || editorT('template.draws.empty');
}

function shownText(q: Question, draw: Draw): string {
  if (!q.interaction) return '';
  const all = conditionalChoices(q.interaction);
  const hidden = new Set(hiddenChoices(q.interaction, draw.values));
  if (hidden.size === 0) return editorT('template.draws.allShown');
  const shown = all.filter((c) => !hidden.has(c.label)).map((c) => c.label);
  return shown.length === 0 ? editorT('template.draws.noneShown') : shown.join(', ');
}

type FillKind = rp.TemplateSubstitution['kind'];

const STAYS: Partial<Record<string, AppTextKey>> = {
  'rp.template-value-null': 'template.draws.filled.null',
  'rp.template-math-not-single': 'template.draws.filled.notSingle',
  'rp.template-param-file': 'template.draws.filled.file',
};

/**
 * What the student sees where the value is filled in (ADR 0054 section 1; info§2.3.3 for `mi`/`ci`
 * in formulas, info§7.29.2 for object settings), per variable and kind, for one draw. The text is
 * the one the engine writes, so a float reads as "%G" does; a value that cannot be filled in says
 * why.
 */
function filledIn(root: XmlElement, draw: Draw): Map<string, string> {
  const out = new Map<string, Set<string>>();
  const add = (key: string, text: string) => {
    const set = out.get(key) ?? new Set<string>();
    set.add(text);
    out.set(key, set);
  };
  const result = rp.substituteTemplateValues(root, draw.values);
  for (const s of result.substitutions) add(`${s.kind}:${s.identifier}`, s.text);
  for (const m of result.messages) {
    const name = String(m.params?.['identifier'] ?? '');
    const use = m.params?.['use'] === 'param' ? 'param' : 'math';
    add(`${use}:${name}`, editorT(STAYS[m.code] ?? 'template.draws.filled.unusable', { name }));
  }
  return new Map([...out].map(([k, v]) => [k, [...v].join(', ')]));
}

/**
 * "Can a student get this right?" (ADR 0045 point 4): the score of a student who types the correct
 * answer as it is shown. A float key with a rounding tail (7.109999999999999) is typed as 7.11 and
 * may then score nothing (ADR 0029 section 2d).
 */
function scoreText(draw: Draw): { text: string; zero: boolean; tail: boolean } {
  const right = numberOf(draw.rightScore);
  const score = numberOf(draw.typedScore) ?? right;
  if (Object.keys(draw.correct).length === 0 || score === null)
    return { text: editorT('template.draws.noKey'), zero: false, tail: false };
  const tail = draw.roundingTails.length > 0 && right !== null && score < right;
  if (score <= 0) return { text: editorT('template.draws.scoreZero', { score }), zero: true, tail };
  const max = numberOf(draw.maxScore);
  return {
    text: max === null ? String(score) : editorT('template.draws.scoreOf', { score, max }),
    zero: false,
    tail,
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
  const draws = view ? drawsOf(doc.id, view.item) : null;
  const shownIndex = draws ? shownDrawOf(doc.id) : null;
  const shown = shownIndex === null ? undefined : draws?.[shownIndex];
  // The page follows: the fields show the values of that draw, or their names again.
  useEffect(() => {
    const editor = controller.page.editor(doc.id);
    if (!editor) return;
    const { state } = editor.view;
    const now = templateShowKey.getState(state) ?? null;
    const next: ShownDraw | null =
      shown && shownIndex !== null
        ? { n: shownIndex + 1, values: shown.values, correct: shown.correct }
        : null;
    if (now === next || (now && next && now.n === next.n && now.values === next.values)) return;
    editor.view.dispatch(state.tr.setMeta(templateShowKey, { draw: next }));
  }, [controller, doc.id, shown, shownIndex]);
  // ---- 8 test ---- a test of the package that gives a variable its value (ADR 0054 section 2)
  const tests = useTestStore((s) => s.docs);
  const fromTest = useMemo(() => {
    const files = controller.packageData()?.files.map((f) => f.path) ?? [];
    return files.includes(doc.id)
      ? testValuesForItem(
          doc.id,
          testSources(files, controller.packageText, tests),
          controller.packageText,
        )
      : null;
  }, [controller, doc.id, tests]);
  if (!view || !draws) return null;
  const { root, variables, questions } = view;
  const several = questions.length > 1;
  const conditional = questions.filter((q) => q.conditional);
  const tries = draws.some((d) => d.attempts > 1 || d.failed);
  const scores = draws.map(scoreText);
  const filled = draws.map((d) => filledIn(root, d));
  const fillRows = (id: string): FillKind[] =>
    (['math', 'param'] as const).filter((k) => filled.some((f) => f.has(`${k}:${id}`)));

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
          aria-keyshortcuts="Shift+F9"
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
                    data-control-id="template.draws.show"
                    aria-pressed={shownIndex === i}
                    aria-label={editorT('template.draws.showName', { n: i + 1 })}
                    onClick={() => {
                      showDraw(doc.id, shownIndex === i ? null : i);
                      controller.announce(
                        shownIndex === i
                          ? editorT('template.draws.names')
                          : editorT('template.draws.showing', { n: i + 1 }),
                      );
                    }}
                  >
                    {editorT('template.draws.show')}
                  </button>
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
            {variables.flatMap((v) => [
              <tr key={v.id} data-variable={v.id}>
                <th scope="row">
                  <span className="qe-draws-name">{`«${v.id}»`}</span>
                  <span className="qe-draws-says">{saysOf(v)}</span>
                  {v.uses === 0 ? (
                    <span className="qe-draws-note">{editorT('template.draws.notInText')}</span>
                  ) : null}
                  {((t) =>
                    t ? (
                      <span className="qe-draws-note" data-draws-from-test={v.id}>
                        {t.constant === null
                          ? editorT('template.draws.fromTest', { name: v.id })
                          : editorT('template.draws.fromTestValue', {
                              name: v.id,
                              value: t.constant,
                            })}
                      </span>
                    ) : null)(fromTest?.get(v.id))}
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
              </tr>,
              ...fillRows(v.id).map((k) => (
                <tr key={`${v.id}-${k}`} data-filled={`${k}:${v.id}`} className="qe-draws-filled">
                  <th scope="row">
                    <span className="qe-draws-name">
                      {editorT(`template.draws.filled.${k}`, { name: v.id })}
                    </span>
                    <span className="qe-draws-says">{editorT('template.draws.filled.hint')}</span>
                  </th>
                  {filled.map((f, i) => (
                    <td key={i}>{f.get(`${k}:${v.id}`) ?? ''}</td>
                  ))}
                </tr>
              )),
            ])}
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
              <li key={`z-${String(i)}`}>
                {editorT(s.tail ? 'template.draws.tail' : 'template.draws.zeroScore', {
                  n: i + 1,
                })}
              </li>
            ) : null,
          )}
        </ul>
      ) : null}
    </section>
  );
}
