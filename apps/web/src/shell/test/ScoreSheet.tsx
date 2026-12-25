import { testOutline } from '@qti3-editor/editor';
import { useId } from 'react';
import type { Doc } from '../store';
import { FeedbackTable, NumberField } from './FeedbackTable';
import { useShellState } from '../context';
import { valueOf } from './format';
import { tt } from './texts';
import { useTest } from './useTest';

type Score = testOutline.TestScore;

/**
 * The Test score sheet (ADR 0046 §6, kaart.md §6): the standard test score as a form — sum or
 * percentage, a weight per question, a score per category and feedback. The model writes the
 * rules (`rp.writeTestScore`); with own rules the weights and the test feedback are set here.
 */
export function ScoreSheet({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const ids = useId();
  const state = test.state;
  const showQti = useShellState((s) => s.showQtiNames);
  if (!state) return null;
  const at = testOutline.pathFromKey(state.selected);
  // After *Edit rules myself…* the Rules sheet decides; here only the weights (kaart.md §6).
  const score = state.ownRules ? null : testOutline.readScore(state.doc);
  // The items of section files count too; their weights are read-only (info§7.5).
  const weights = testOutline.itemWeights(state.doc, test.sectionFile);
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
  let unscored = 0;
  for (const w of weights) {
    const points = test.itemPoints(w.href);
    if (points === undefined) unscored += 1;
    else max += points * (w.weight ?? 1);
  }
  const maxKnown = unscored === 0;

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
                  data-control-id={`test.score.${kind}`}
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
          {weights.map((w, n) => {
            const points = test.itemPoints(w.href);
            const title = test.itemTitle(w.href) ?? `${tt('plain.question')} ${String(n + 1)}`;
            return (
              <tr
                key={w.inFile === null ? w.path.join('.') : `${w.path.join('.')}:${String(n)}`}
                data-score-item={w.identifier}
                data-in-file={w.inFile ?? undefined}
              >
                <th scope="row">
                  {title} {showQti ? <code className="qe-to-id">{w.identifier}</code> : null}
                </th>
                <td className="qe-to-num">{points ?? tt('points.unknown')}</td>
                <td>
                  {w.inFile !== null ? (
                    <>
                      {w.weight ?? ''}{' '}
                      <span className="qe-to-note">{tt('inFileRow', { file: w.inFile })}</span>
                    </>
                  ) : (
                    <NumberField
                      id={`${ids}-w-${w.identifier}`}
                      controlId="test.score.weight"
                      label={tt('score.weightOf', { title })}
                      value={w.weight}
                      placeholder={tt('score.weightEmpty')}
                      allowEmpty
                      onCommit={(v) =>
                        test.apply(
                          { ...testOutline.setWeight(state.doc, w.path, v), selected: at },
                          `weight-${w.identifier}`,
                        )
                      }
                    />
                  )}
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
              {maxKnown
                ? String(max)
                : tt('score.partialMaximum', {
                    total: tt('rowPoints', { count: max }),
                    without: tt('unscored', { count: unscored }),
                  })}
            </td>
          </tr>
        </tfoot>
      </table>
      <p className="qe-prop-hint">
        {run
          ? tt('score.maxRun', {
              seed: run.seed,
              // NULL when a question has no maximum (info§2.11.2.7): unknown, not "(empty)".
              max:
                run.run.outcomes['MAXSCORE'] == null
                  ? tt('points.maxUnknown')
                  : valueOf(run.run.outcomes['MAXSCORE']),
            })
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
                    data-control-id="test.score.category"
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

          <FeedbackTable doc={doc} score={score} max={maxKnown ? max : null} at={at} />
        </>
      ) : score === null ? (
        <FeedbackTable doc={doc} score={null} max={maxKnown ? max : null} at={at} />
      ) : null}
    </div>
  );
}
