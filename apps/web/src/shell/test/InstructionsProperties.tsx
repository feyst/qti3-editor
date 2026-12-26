import { testOutline } from '@qti3-editor/editor';
import { rp } from '@qti3-editor/qti-model';
import { PropertyRow, PropertySection } from '@qti3-editor/ui';
import { useId } from 'react';
import { XmlAttributes } from '../attributes/SharedAttributes';
import { useShellState } from '../context';
import { focusSoon } from '../focus';
import type { Doc } from '../store';
import { kindText, plainTitle } from './format';
import { openTextPlane } from './state';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';

const RUBRIC_VIEW_ATTR = 'view';

/**
 * Properties of instructions (a `qti-rubric-block` of TestRubricBlockDType, info§5.160; ADR 0046
 * aanvulling 2026-12-05 §3): *For* (`view`, at least one), *Use* (`use`, may stay empty) and *Show
 * a test value after the text* (the one `qti-printed-variable` after the content body, info§5.130).
 */
export function InstructionsProperties({
  doc,
  info,
}: {
  doc: Doc;
  info: testOutline.InstructionsInfo;
}) {
  const test = useTest(doc);
  const ids = useId();
  const showQti = useShellState((s) => s.showQtiNames);
  const state = test.state;
  if (!state) return null;
  const ownerEl = testOutline.elementAt(state.doc, info.owner) ?? state.doc.root;
  const ownerTitle = plainTitle(state.doc, ownerEl);
  const key = testOutline.pathKey(info.path);
  const block = testOutline.elementAt(state.doc, info.path);
  const set = (change: Parameters<typeof testOutline.setInstructions>[2], field: string): void => {
    test.apply(testOutline.setInstructions(state.doc, info.path, change), `rubric-${field}-${key}`);
  };
  const outcomes = rp.readTestOutcomes(state.doc.root);
  const printed = info.printedVariable;
  const uses: readonly string[] = testOutline.RUBRIC_USES;
  const otherUse = info.use !== null && !uses.includes(info.use) ? info.use : null;

  return (
    <div className="qe-to-props" data-test-properties data-instructions-props>
      <p className="qe-breadcrumb">
        <span className="qe-sr">{tt('props.crumbs')}: </span>
        {kindText('instructions')} · {ownerTitle}
      </p>
      <PropertySection title={tt('props.instructionsOn', { title: ownerTitle })}>
        <p className="qe-to-note">
          {tt('props.instructionsText')}: {info.firstLine || tt('instructions.empty')}
        </p>
        <p className="qe-prop-hint">{tt('props.instructionsTextHint')}</p>
        <div className="qe-to-btnrow">
          <button
            type="button"
            className="qe-btn"
            data-instructions-text
            onClick={() => {
              openTextPlane(doc.id, { kind: 'instructions', path: key });
            }}
          >
            {tt('instructions.editText')}
          </button>
        </div>
        <fieldset className="qe-to-fieldset" aria-describedby={`${ids}-for`}>
          <legend>
            {tt('props.for')}
            {showQti ? <code className="qe-qtiname">{RUBRIC_VIEW_ATTR}</code> : null}
          </legend>
          {testOutline.RUBRIC_VIEWS.map((view) => {
            const on = info.views.includes(view);
            return (
              <label key={view} className="qe-to-radio">
                <input
                  type="checkbox"
                  checked={on}
                  data-rubric-view={view}
                  data-control-id="test.rubric.view"
                  onChange={(e) => {
                    const views = e.target.checked
                      ? testOutline.RUBRIC_VIEWS.filter((v) => v === view || info.views.includes(v))
                      : info.views.filter((v) => v !== view);
                    set({ views }, `view-${view}`);
                  }}
                />{' '}
                {tt(`props.view.${view}` as TestTextKey)}
              </label>
            );
          })}
          <p className="qe-prop-hint" id={`${ids}-for`}>
            {tt('props.forHint')}
          </p>
        </fieldset>
        <PropertyRow
          controlId="test.rubric.use"
          label={tt('props.use')}
          qtiName="use"
          showQtiName={showQti}
          hint={tt('props.useHint')}
        >
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={info.use ?? ''}
              onChange={(e) => {
                set({ use: e.target.value === '' ? null : e.target.value }, 'use');
              }}
            >
              <option value="">{tt('use.none')}</option>
              {uses.map((u) => (
                <option key={u} value={u}>
                  {tt(`use.${u}` as TestTextKey)}
                </option>
              ))}
              {otherUse ? (
                <option value={otherUse}>{tt('use.other', { value: otherUse })}</option>
              ) : null}
            </select>
          )}
        </PropertyRow>
        <PropertyRow
          controlId="test.rubric.printed"
          label={tt('props.printed')}
          qtiName="qti-printed-variable"
          showQtiName={showQti}
          hint={tt('props.printedHint')}
        >
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={printed?.identifier ?? ''}
              onChange={(e) => {
                const id = e.target.value;
                set({ printedVariable: id ? { ...printed, identifier: id } : null }, 'printed');
              }}
            >
              <option value="">{tt('props.printedNone')}</option>
              {outcomes.map((o) => (
                <option key={o.identifier} value={o.identifier}>
                  {o.identifier}
                </option>
              ))}
            </select>
          )}
        </PropertyRow>
        {printed ? (
          <PropertyRow
            controlId="test.rubric.printedFormat"
            label={tt('props.printedFormat')}
            qtiName="format"
            showQtiName={showQti}
            hint={tt('props.printedFormatHint')}
          >
            {(f) => (
              <input
                {...f}
                type="text"
                className="qe-input"
                value={printed.format ?? ''}
                onChange={(e) => {
                  const rest: rp.PrintedVariableSettings = { ...printed };
                  Reflect.deleteProperty(rest, 'format');
                  set(
                    {
                      printedVariable: e.target.value ? { ...rest, format: e.target.value } : rest,
                    },
                    'printed-format',
                  );
                }}
              />
            )}
          </PropertyRow>
        ) : null}
        <div className="qe-to-btnrow">
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              test.apply(testOutline.removeInstructions(state.doc, info.path));
            }}
          >
            {tt('delete')}
          </button>
        </div>
      </PropertySection>
      {block ? (
        <XmlAttributes
          key={`attributes-${key}`}
          element={block}
          apply={(next) => {
            test.apply(
              testOutline.setNodeAttributes(state.doc, info.path, next.attributes),
              `attributes-${key}`,
            );
          }}
        />
      ) : null}
    </div>
  );
}

/** Properties of "Feedback (n)": how many there are, and the way to the Test score sheet. */
export function FeedbackRowProperties({ doc, rowKey }: { doc: Doc; rowKey: string }) {
  const test = useTest(doc);
  const state = test.state;
  if (!state) return null;
  const owner = testOutline.pathFromKey(rowKey);
  const title = plainTitle(state.doc, testOutline.elementAt(state.doc, owner) ?? state.doc.root);
  const count = testOutline.feedbackOf(state.doc, owner).length;
  return (
    <div className="qe-to-props" data-test-properties data-feedback-props>
      <p className="qe-breadcrumb">
        <span className="qe-sr">{tt('props.crumbs')}: </span>
        {kindText('feedback')} · {title}
      </p>
      <PropertySection title={tt('props.feedbackRow', { title })}>
        <p className="qe-to-note">{tt('props.feedbackRowNote', { count, title })}</p>
        <div className="qe-to-btnrow">
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              test.patch({ sheet: 'score' });
              focusSoon(() => document.querySelector<HTMLElement>('[data-test-sheet="score"]'));
            }}
          >
            {tt('props.toScore')}
          </button>
        </div>
      </PropertySection>
    </div>
  );
}
