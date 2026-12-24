import { parseItem, type ItemDocument } from '@qti3-editor/qti-model';
import { useId, useMemo } from 'react';
import { presetOf } from '../a11y/simulate';
import { SittingSupports } from '../a11y/SittingSupports';
import { testFiles } from '../preview/testFiles';
import type { Doc } from '../store';
import { pt } from '../preview/texts';
import { patchTestPreview } from './previewState';
import { runToTheEnd } from './RunResult';
import type { TestPreviewState } from './state';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';

const ANSWERS: ReadonlyArray<TestPreviewState['answers']> = [
  'self',
  'right',
  'wrong',
  'firstWrong',
  'blank',
];

/**
 * Preview settings of a test (woordenlijst W4; ADR 0052 aanvulling 2026-12-19): the draw number,
 * who answers, the clock and what the margin shows. *Run to the end* is what Try the test was: one
 * student through the whole test with the model's own session.
 */
export function TestPreviewSettings({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const ids = useId();
  const state = test.state;
  const preview = state?.preview;
  const packageText = test.controller.packageText;
  // The questions of the test, for the needs they offer something for.
  const testDoc = state?.doc;
  const filePath = state?.filePath;
  const items = useMemo((): ItemDocument[] => {
    if (!testDoc || filePath === undefined) return [];
    return Object.values(testFiles(testDoc, filePath, packageText).itemFiles).flatMap((f) => {
      try {
        return [parseItem(f.xml)];
      } catch {
        return [];
      }
    });
  }, [testDoc, filePath, packageText]);
  if (!state || !preview) return null;

  // What to show and the student's needs are folded under More settings, as in the preview of a
  // question (H7; walkthrough Try the test, K4). Open when one of them is not the usual one.
  const moreOpen =
    !preview.showPoints || !preview.showNotDrawn || presetOf(preview.supports) !== 'nothing';
  /** A setting that changes what the student gets starts the preview again. */
  const restart = (change: Partial<TestPreviewState>) => {
    patchTestPreview(doc.id, { ...change, run: preview.run + 1, ran: 0 });
  };
  const run = () => {
    if (preview.answers === 'self') return;
    const tried = runToTheEnd(state, test.controller.packageText, preview.answers);
    test.patch({ tryRun: tried });
    patchTestPreview(doc.id, { ran: preview.ran + 1 });
    const answered = tried.run.items.filter((i) => i.attempted).length;
    const jumps = tried.run.decisions.filter((d) => d.result && d.kind === 'branch-rule').length;
    test.controller.announce(
      tt('try.ran', {
        count: answered,
        route: jumps ? tt('rule.lastTry', { result: tt('rule.result.jumped') }) : '',
      }),
    );
  };

  return (
    <div className="qe-to-try" data-test-preview-settings>
      <p className="qe-prop-hint">{pt('props.hint')}</p>
      <div className="qe-to-try-form">
        <label className="qe-field">
          <span className="qe-field-label">{tt('try.seed')}</span>
          <input
            type="number"
            min={0}
            className="qe-input qe-to-value"
            value={state.trySeed}
            data-control-id="try.seed"
            aria-describedby={`${ids}-seed`}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (!Number.isInteger(n) || n < 0) return;
              test.patch({ trySeed: n });
              restart({});
            }}
          />
        </label>
        <span className="qe-prop-hint" id={`${ids}-seed`}>
          {tt('try.seedHint')}
        </span>
        <label className="qe-field">
          <span className="qe-field-label">{tt('try.answers')}</span>
          <select
            className="qe-input"
            value={preview.answers}
            data-control-id="try.answers"
            onChange={(e) => {
              restart({ answers: e.target.value as TestPreviewState['answers'] });
            }}
          >
            {ANSWERS.map((a) => (
              <option key={a} value={a}>
                {a === 'self' ? tt('preview.answers.self') : tt(`try.answers.${a}` as TestTextKey)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="qe-btn"
          data-try-run
          disabled={preview.answers === 'self'}
          aria-describedby={`${ids}-run`}
          onClick={run}
        >
          {tt('preview.runToEnd')}
        </button>
        <span className="qe-prop-hint" id={`${ids}-run`}>
          {preview.answers === 'self' ? tt('preview.runSelf') : tt('preview.runHint')}
        </span>
      </div>
      <fieldset className="qe-to-fieldset">
        <legend>{tt('preview.clock')}</legend>
        {(['runs', 'still'] as const).map((c) => (
          <label key={c} className="qe-check">
            <input
              type="radio"
              name={`${ids}-clock`}
              checked={preview.clock === c}
              data-preview-clock={c}
              onChange={() => {
                restart({ clock: c });
              }}
            />{' '}
            {tt(`preview.clock.${c}`)}
          </label>
        ))}
      </fieldset>
      <details className="qe-sitting-more" data-test-preview-more open={moreOpen}>
        <summary>{pt('props.more')}</summary>
        <fieldset className="qe-to-fieldset">
          <legend>{tt('preview.show')}</legend>
          <label className="qe-check">
            <input
              type="checkbox"
              className="qe-checkbox"
              checked={preview.showPoints}
              onChange={(e) => {
                patchTestPreview(doc.id, { showPoints: e.target.checked });
              }}
            />{' '}
            {tt('preview.show.points')}
          </label>
          <label className="qe-check">
            <input
              type="checkbox"
              className="qe-checkbox"
              checked={preview.showNotDrawn}
              onChange={(e) => {
                patchTestPreview(doc.id, { showNotDrawn: e.target.checked });
              }}
            />{' '}
            {tt('preview.show.notDrawn')}
          </label>
        </fieldset>
        <fieldset className="qe-to-fieldset" data-sitting-supports-group>
          <legend>{pt('props.supports')}</legend>
          <p className="qe-prop-hint">{pt('props.supportsHint')}</p>
          <SittingSupports
            items={items}
            value={preview.supports}
            onChange={(next) => {
              patchTestPreview(doc.id, { supports: next });
            }}
          />
        </fieldset>
      </details>
    </div>
  );
}
