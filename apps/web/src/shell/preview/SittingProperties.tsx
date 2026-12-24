import { PropertyRow } from '@qti3-editor/ui';
import { useMemo } from 'react';
import { PRESETS, PRESET_IDS, presetOf } from '../a11y/simulate';
import { PRESET_KEY } from '../a11y/simulateLabels';
import { SittingSupports } from '../a11y/SittingSupports';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import {
  CONTEXT_FIELDS,
  contextValue,
  contextVariables,
  defaultScenario,
  type Scenario,
} from './sitting';
import { pt } from './texts';
import { parseXsBoolean } from '@qti3-editor/qti-model';

const ATTEMPTS = [1, 2, 3, 5, 0] as const;

/**
 * Right panel while trying a question (ADR 0052): the settings of this sitting. Every change
 * starts the sitting again; the preview says so.
 */
export function SittingProperties({ doc }: { doc: Doc }) {
  const { store, controller } = useShell();
  const showQti = useShellState((s) => s.showQtiNames);
  const scenario = doc.preview.scenario;
  const item = useMemo(() => controller.page.currentItem(doc.id), [controller, doc.id]);
  const adaptive = parseXsBoolean(item?.root.attributes['adaptive']) === true;
  const outside = item ? contextVariables(item) : [];
  const preset = presetOf(scenario.supports);
  // Open when a setting under it is not the usual one, or the question reads values from outside:
  // nothing that matters for this question stays out of sight.
  const moreOpen =
    !scenario.allowReview ||
    scenario.validateResponses ||
    outside.length > 0 ||
    Object.keys(scenario.context).length > 0;

  const change = (fn: (s: Scenario) => void) => {
    store.getState().update(doc.id, (d) => {
      fn(d.preview.scenario);
      d.preview.run += 1;
      d.preview.changed = true;
    });
  };
  const check = (
    id: string,
    label: string,
    qtiName: string,
    key: 'showFeedback' | 'allowReview' | 'showSolution' | 'validateResponses',
  ) => (
    <div className="qe-prop">
      <label className="qe-check">
        <input
          type="checkbox"
          className="qe-checkbox"
          data-control-id={id}
          checked={scenario[key]}
          onChange={(e) => {
            const on = e.target.checked;
            change((s) => {
              s[key] = on;
            });
          }}
        />{' '}
        {label}
      </label>
      {showQti ? <code className="qe-qtiname">{qtiName}</code> : null}
    </div>
  );
  const text = (id: string, label: string, name: string, value: string) => (
    <PropertyRow key={name} controlId={id} label={label} qtiName={name} showQtiName={showQti}>
      {(f) => (
        <input
          {...f}
          type="text"
          className="qe-input"
          data-context={name}
          defaultValue={value}
          key={`${name}-${String(doc.preview.run)}`}
          onBlur={(e) => {
            const v = e.target.value;
            if (v !== value)
              change((s) => {
                s.context[name] = v;
              });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
      )}
    </PropertyRow>
  );

  return (
    <div className="qe-sitting-props" data-sitting-props>
      <p className="qe-muted">{pt('props.hint')}</p>
      {/* One list for Student needs, first in the panel (properties-opbouw.md §T3, W18). */}
      <PropertyRow
        controlId="sitting.studentNeeds"
        label={pt('props.supports')}
        hint={pt('props.supportsHint')}
      >
        {(f) => (
          <select
            {...f}
            className="qe-input"
            data-sitting-needs
            value={preset ?? 'custom'}
            onChange={(e) => {
              const id = PRESET_IDS.find((p) => p === e.target.value);
              if (id)
                change((s) => {
                  s.supports = PRESETS[id];
                });
            }}
          >
            {PRESET_IDS.map((id) => (
              <option key={id} value={id}>
                {editorT(PRESET_KEY[id])}
              </option>
            ))}
            {preset === null ? (
              <option value="custom">{editorT('a11y.simulate.preset.custom')}</option>
            ) : null}
          </select>
        )}
      </PropertyRow>
      <details className="qe-sitting-needs" data-sitting-supports-group open={preset === null}>
        <summary>{pt('props.supportsMore')}</summary>
        <SittingSupports
          doc={doc}
          presets={false}
          value={scenario.supports}
          onChange={(next) => {
            change((s) => {
              s.supports = next;
            });
          }}
        />
      </details>
      <PropertyRow
        controlId="sitting.maxAttempts"
        label={pt('props.attempts')}
        qtiName="max-attempts"
        showQtiName={showQti}
        {...(adaptive ? { hint: pt('props.attemptsAdaptive') } : {})}
      >
        {(f) => (
          <select
            {...f}
            className="qe-input"
            disabled={adaptive}
            value={String(scenario.maxAttempts)}
            onChange={(e) => {
              const n = Number(e.target.value);
              change((s) => {
                s.maxAttempts = n;
              });
            }}
          >
            {ATTEMPTS.map((n) => (
              <option key={n} value={String(n)}>
                {n === 0 ? pt('props.attemptsAny') : String(n)}
              </option>
            ))}
          </select>
        )}
      </PropertyRow>
      {check('sitting.showFeedback', pt('props.showFeedback'), 'show-feedback', 'showFeedback')}
      {check('sitting.showSolution', pt('props.showSolution'), 'show-solution', 'showSolution')}
      {/* What a teacher seldom changes when trying a question (first-use walkthrough, H7). */}
      <details className="qe-sitting-more" data-sitting-more open={moreOpen}>
        <summary>{pt('props.more')}</summary>
        {check('sitting.allowReview', pt('props.allowReview'), 'allow-review', 'allowReview')}
        {check(
          'sitting.validateResponses',
          pt('props.validate'),
          'validate-responses',
          'validateResponses',
        )}
        <fieldset className="qe-fieldset">
          <legend>{pt('props.outside')}</legend>
          <p className="qe-muted">
            {outside.length > 0 ? pt('props.outsideHint') : pt('props.outsideNone')}
          </p>
          {item
            ? outside.map((v) =>
                text('sitting.context', v.identifier, v.identifier, contextValue(scenario, v)),
              )
            : null}
          {CONTEXT_FIELDS.map((field) =>
            text(
              'sitting.qtiContext',
              pt(`props.context.${field}`),
              `QTI_CONTEXT.${field}`,
              scenario.context[`QTI_CONTEXT.${field}`] ?? '',
            ),
          )}
        </fieldset>
      </details>
      <button
        type="button"
        className="qe-btn"
        onClick={() => {
          store.getState().update(doc.id, (d) => {
            d.preview = { scenario: defaultScenario(), run: d.preview.run + 1, changed: true };
          });
        }}
      >
        {pt('props.defaults')}
      </button>
    </div>
  );
}
