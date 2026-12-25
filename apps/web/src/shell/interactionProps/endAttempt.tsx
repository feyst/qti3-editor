import {
  buttonShowsHint,
  retrySetting,
  setAdaptiveOnButtons,
  setHintPurpose,
  setAttribute,
} from '@qti3-editor/editor';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import { AnswerName } from './AnswerName';
import { parseXsBoolean } from '@qti3-editor/qti-model';

/** Properties of the hint button (overige.md 2.5): the button, what it gives, what follows. */
export function EndAttemptProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, state, apply, sel } = ctx;
  const id = xml.attributes['response-identifier'] ?? '';
  const hint = buttonShowsHint(sel.editor.view.state.doc, id);
  // Without the attribute the attempt counts (ADR 0033).
  const counts = parseXsBoolean(xml.attributes['count-attempt']) !== false;
  const adaptive = state['adaptive'] === true;
  const retry = retrySetting(sel.editor.currentItem().root) !== null;
  return (
    <>
      <Slot id="answer">
        <TextRow
          id="endAttempt.title"
          label={editorT('page.props.endAttempt.title')}
          value={xml.attributes['title'] ?? ''}
          onChange={(v) => {
            apply({ xml: setAttribute(xml, 'title', v) });
          }}
        />
        <Row id="endAttempt.purpose" label={editorT('page.props.endAttempt.button')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={hint ? 'hint' : 'finish'}
              onChange={(e) => {
                setHintPurpose(sel.editor.view, sel.pos, e.target.value === 'hint');
              }}
            >
              <option value="hint">{editorT('editor.ix.endAttempt.purposeOption.hint')}</option>
              <option value="finish">{editorT('editor.ix.endAttempt.purposeOption.finish')}</option>
            </select>
          )}
        </Row>
        <Row id="endAttempt.countAttempt" label={editorT('page.props.endAttempt.counts')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={counts}
              onChange={(e) => {
                apply({
                  xml: setAttribute(xml, 'count-attempt', String(e.target.checked)),
                  step: true,
                });
              }}
            />
          )}
        </Row>
        <Row id="endAttempt.adaptive" label={editorT('page.props.endAttempt.adaptive')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={adaptive}
              onChange={(e) => {
                setAdaptiveOnButtons(sel.editor.view, e.target.checked);
              }}
            />
          )}
        </Row>
      </Slot>
      <Slot id="correct">
        {/* One sentence, not the scoring choice: a button is never scored (walkthrough adaptive K2). */}
        <p className="qe-hint" data-end-attempt-no-score>
          {editorT('page.props.endAttempt.noScore')}
        </p>
        <p className="qe-hint">
          {editorT('page.props.endAttempt.after')}:{' '}
          {editorT(
            !adaptive
              ? 'page.props.endAttempt.afterNotAdaptive'
              : hint
                ? retry
                  ? 'page.props.endAttempt.afterHintRetry'
                  : 'page.props.endAttempt.afterHint'
                : 'page.props.endAttempt.afterFinish',
          )}
        </p>
      </Slot>
      <Slot id="more">
        <AnswerName value={id} />
      </Slot>
    </>
  );
}

/** Hint button in the fixed sections. */
export const endAttemptSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(EndAttemptProperties, { ctx }, ['answer', 'correct', 'more']);
