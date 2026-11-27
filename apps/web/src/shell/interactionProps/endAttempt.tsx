import {
  buttonShowsHint,
  setAdaptiveOnButtons,
  setHintPurpose,
  setAttribute,
} from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';
import type { InteractionPropsContext } from '.';

/** Properties of the hint button (overige.md 2.5): the button, what it gives, what follows. */
export function EndAttemptProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, state, apply, sel } = ctx;
  const id = xml.attributes['response-identifier'] ?? '';
  const hint = buttonShowsHint(sel.editor.view.state.doc, id);
  const counts =
    xml.attributes['count-attempt'] === 'true' || xml.attributes['count-attempt'] === '1';
  const adaptive = state['adaptive'] === true;
  return (
    <>
      <PropertySection title={editorT('page.props.choice.howAnswer')} count={4}>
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
              <option value="hint">{editorT('editor.ix.endAttempt.purpose.hint')}</option>
              <option value="finish">{editorT('editor.ix.endAttempt.purpose.finish')}</option>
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
      </PropertySection>
      <PropertySection title={editorT('page.props.choice.correct')} count={2} defaultOpen={false}>
        {/* TODO(frontend-overig): <ScoringChoice ctx={ctx} /> — only "not scored" is possible here. */}
        <p className="qe-hint">
          {editorT('page.props.endAttempt.whatItGives')}:{' '}
          {editorT('page.props.endAttempt.givesNothing')}
        </p>
        <p className="qe-hint">
          {editorT('page.props.endAttempt.after')}:{' '}
          {editorT(
            !adaptive
              ? 'page.props.endAttempt.afterNotAdaptive'
              : hint
                ? 'page.props.endAttempt.afterHint'
                : 'page.props.endAttempt.afterFinish',
          )}
        </p>
      </PropertySection>
      <PropertySection
        title={editorT('page.props.choice.answerVariable')}
        count={1}
        defaultOpen={false}
      >
        <p className="qe-hint">
          {editorT('page.props.choice.answerName')}: {id}
        </p>
      </PropertySection>
    </>
  );
}
