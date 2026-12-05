import { testOutline } from '@qti3-editor/editor';
import { useId, useState } from 'react';
import type { Doc } from '../store';
import { valueOf } from './format';
import { tt } from './texts';
import { useTest } from './useTest';

type Score = testOutline.TestScore;

/** A number field that writes every valid value and says why when it is not (one undo step). */
function NumberField({
  label,
  value,
  allowEmpty,
  onCommit,
  id,
}: {
  label: string;
  value: number | null;
  allowEmpty: boolean;
  onCommit: (v: number | null) => void;
  id: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value === null ? '' : String(value));
  const parse = (v: string): number | null | undefined => {
    const t = v.trim().replace(',', '.');
    if (t === '') return allowEmpty ? null : undefined;
    const n = Number(t);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  };
  const bad = draft !== null && parse(draft) === undefined;
  return (
    <>
      <input
        type="text"
        inputMode="decimal"
        className="qe-input qe-to-value"
        aria-label={label}
        aria-invalid={bad}
        aria-describedby={bad ? `${id}-bad` : undefined}
        value={shown}
        data-score-field={id}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = parse(e.target.value);
          if (n !== undefined) onCommit(n);
        }}
        onBlur={() => {
          setDraft(null);
        }}
      />
      {bad ? (
        <span className="qe-to-error" id={`${id}-bad`}>
          {tt('score.numberBad')}
        </span>
      ) : null}
    </>
  );
}

/**
 * The Test score sheet (ADR 0046 §6, kaart.md §6): the standard test score as a form — sum or
 * percentage, a weight per question, a score per category and feedback at the end. The model
 * writes the rules (`rp.writeTestScore`); with own rules only the weights are set here.
 */
export function ScoreSheet({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const ids = useId();
  const state = test.state;
  if (!state) return null;
  const at = testOutline.pathFromKey(state.selected);
  // After *Edit rules myself…* the Rules sheet decides; here only the weights (kaart.md §6).
  const score = state.ownRules ? null : testOutline.readScore(state.doc);
  const weights = testOutline.itemWeights(state.doc);
  const categories = testOutline.categoriesOf(state.doc);
  const run = state.tryRun && state.tryRun.doc === state.doc ? state.tryRun : null;

  const write = (next: Score, key: string) => {
    test.apply({ ...testOutline.setScore(state.doc, next), selected: at }, `score-${key}`);
  };
  const base: Score | null = score
    ? {
        kind: score.kind,
        weighted: score.weighted,
        categories: score.categories,
        feedback: score.feedback,
      }
    : null;

  let max = 0;
  let maxKnown = true;
  for (const w of weights) {
    const points = test.itemPoints(w.href);
    if (points === undefined) maxKnown = false;
    else max += points * (w.weight ?? 1);
  }
  const unit = score?.kind === 'percent' ? tt('score.unit.percent') : tt('score.unit.points');

  return (
    <div className="qe-to-sheet-body" data-test-sheet="score" tabIndex={-1}>
      <h2 className="qe-to-h">{tt('sheet.score')}</h2>
      {score === null ? (
        <p className="qe-to-warn" data-score-own>
          {tt('score.own')}
        </p>
      ) : (
        <>
          {score.empty ? <p className="qe-to-note">{tt('score.empty')}</p> : null}
          <fieldset className="qe-to-fieldset">
            <legend>{tt('score.kind')}</legend>
            {(['sum', 'percent'] as const).map((kind) => (
              <label key={kind} className="qe-to-radio">
                <input
                  type="radio"
                  name={`${ids}-kind`}
                  value={kind}
                  checked={!score.empty && score.kind === kind}
                  onChange={() => {
                    if (base) write({ ...base, kind }, 'kind');
                  }}
                />{' '}
                {tt(`score.kind.${kind}`)}
              </label>
            ))}
            <p className="qe-prop-hint">{tt('score.kindHint')}</p>
          </fieldset>
        </>
      )}

      <h3 className="qe-to-h">{tt('score.items')}</h3>
      <table className="qe-to-table" aria-label={tt('score.items')} data-score-items>
        <thead>
          <tr>
            <th scope="col">{tt('score.col.item')}</th>
            <th scope="col" className="qe-to-num">
              {tt('score.col.points')}
            </th>
            <th scope="col">{tt('score.col.weight')}</th>
            <th scope="col" className="qe-to-num">
              {tt('score.col.counts')}
            </th>
          </tr>
        </thead>
        <tbody>
          {weights.map((w) => {
            const points = test.itemPoints(w.href);
            const title = test.itemTitle(w.href) ?? w.identifier;
            return (
              <tr key={w.path.join('.')} data-score-item={w.identifier}>
                <th scope="row">
                  {title} <code className="qe-to-id">{w.identifier}</code>
                </th>
                <td className="qe-to-num">{points ?? tt('points.unknown')}</td>
                <td>
                  <NumberField
                    id={`${ids}-w-${w.identifier}`}
                    label={tt('score.weightOf', { title })}
                    value={w.weight}
                    allowEmpty
                    onCommit={(v) =>
                      test.apply(
                        { ...testOutline.setWeight(state.doc, w.path, v), selected: at },
                        `weight-${w.identifier}`,
                      )
                    }
                  />
                </td>
                <td className="qe-to-num">
                  {points === undefined ? '' : String(points * (w.weight ?? 1))}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={3}>
              {tt('score.maximum')}
            </th>
            <td className="qe-to-num" data-score-max>
              {maxKnown ? String(max) : tt('points.unknown')}
            </td>
          </tr>
        </tfoot>
      </table>
      <p className="qe-prop-hint">
        {run
          ? tt('score.maxRun', { seed: run.seed, max: valueOf(run.run.outcomes['MAXSCORE']) })
          : tt('score.maxHint')}
      </p>

      {base && score && !score.empty ? (
        <>
          <h3 className="qe-to-h">{tt('score.categories')}</h3>
          {categories.length === 0 ? (
            <p className="qe-to-note">{tt('score.noCategories')}</p>
          ) : (
            <fieldset className="qe-to-fieldset">
              <legend>{tt('score.perCategory')}</legend>
              {categories.map((c) => (
                <label key={c} className="qe-to-radio">
                  <input
                    type="checkbox"
                    checked={score.categories.includes(c)}
                    onChange={(e) => {
                      write(
                        {
                          ...base,
                          categories: e.target.checked
                            ? categories.filter((x) => x === c || score.categories.includes(x))
                            : score.categories.filter((x) => x !== c),
                        },
                        `cat-${c}`,
                      );
                    }}
                  />{' '}
                  {tt('score.category', { name: c })}
                </label>
              ))}
            </fieldset>
          )}

          <h3 className="qe-to-h">{tt('score.feedback')}</h3>
          <p className="qe-prop-hint">{tt('score.feedbackHint', { unit })}</p>
          {score.feedback.length ? (
            <table className="qe-to-table" aria-label={tt('score.feedback')} data-score-feedback>
              <thead>
                <tr>
                  <th scope="col">{tt('score.col.from', { unit })}</th>
                  <th scope="col">{tt('score.col.title')}</th>
                  <th scope="col">
                    <span className="qe-sr">{tt('score.col.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {score.feedback.map((f, i) => {
                  const change = (patch: Partial<testOutline.TestScoreFeedback>) => {
                    const feedback = score.feedback.map((x, j) =>
                      j === i ? { ...x, ...patch } : x,
                    );
                    write({ ...base, feedback }, `fb-${f.identifier}-${Object.keys(patch).join()}`);
                  };
                  return (
                    <tr key={f.identifier} data-feedback={f.identifier}>
                      <td>
                        <NumberField
                          id={`${ids}-fb-${f.identifier}`}
                          label={tt('score.fromOf', { unit, title: f.title || f.identifier })}
                          value={f.threshold}
                          allowEmpty={false}
                          onCommit={(v) => {
                            if (v !== null) change({ threshold: v });
                          }}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="qe-input"
                          aria-label={tt('score.titleOf', { identifier: f.identifier })}
                          value={f.title}
                          onChange={(e) => {
                            change({ title: e.target.value });
                          }}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="qe-btn"
                          onClick={() => {
                            write(
                              { ...base, feedback: score.feedback.filter((_, j) => j !== i) },
                              `fb-remove-${f.identifier}`,
                            );
                            test.controller.announce(tt('score.feedbackRemoved'));
                          }}
                        >
                          {tt('score.remove', { title: f.title || f.identifier })}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="qe-to-note">{tt('score.noFeedback')}</p>
          )}
          <div className="qe-to-btnrow">
            <button
              type="button"
              className="qe-btn"
              data-score-add-feedback
              onClick={() => {
                const highest = score.feedback[0]?.threshold;
                const threshold =
                  highest === undefined
                    ? score.kind === 'percent'
                      ? 50
                      : Math.ceil(max / 2)
                    : Math.min(score.kind === 'percent' ? 100 : max, highest + 10);
                write(
                  {
                    ...base,
                    feedback: [
                      ...score.feedback,
                      {
                        threshold,
                        identifier: testOutline.newFeedbackIdentifier(score),
                        title: tt('score.newFeedbackTitle'),
                      },
                    ],
                  },
                  'fb-add',
                );
                test.controller.announce(tt('score.feedbackAdded', { threshold, unit }));
              }}
            >
              {tt('score.addFeedback')}
            </button>
          </div>
          <p className="qe-prop-hint">{tt('score.feedbackText')}</p>
        </>
      ) : null}
    </div>
  );
}
