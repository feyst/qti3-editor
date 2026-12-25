import {
  answersOf,
  freeStringIdentifier,
  openChipAt,
  setAttribute,
  withAttr,
} from '@qti3-editor/editor';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';
import { WidthRow } from './inlineChoice';
import { CorrectFormula } from '../template/CorrectFormula'; // ---- 6 template ----
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import { AnswerName } from './AnswerName';

const TYPES = ['string', 'integer', 'float'] as const;

/** The accepted answers as the page has them; Edit… opens them in the answer box itself. */
function CorrectAnswers({ ctx }: { ctx: InteractionPropsContext }) {
  const answers = answersOf(ctx.key, ctx.state).filter((a) => a !== '');
  const shown = useId();
  return (
    <Row id="textEntry.correct" label={editorT('page.props.inline.correct')}>
      {(f) => (
        <div>
          <span id={shown}>{answers.join(', ') || editorT('page.props.inline.noCorrect')}</span>{' '}
          <button
            {...f}
            type="button"
            className="qe-btn"
            aria-describedby={shown}
            onClick={() => {
              openChipAt(ctx.sel.editor.view.nodeDOM(ctx.sel.pos));
            }}
          >
            {editorT('page.props.inline.editAnswers')}
          </button>
        </div>
      )}
    </Row>
  );
}

/** Properties of the answer box (interacties.md 2.8, ADR 0020 section 3). */
export function TextEntryProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, state, apply } = ctx;
  const baseType = typeof state['baseType'] === 'string' ? state['baseType'] : 'string';
  const attr = (name: string) => xml.attributes[name] ?? '';
  const set = (name: string, v: string) => {
    apply({ xml: setAttribute(xml, name, v) });
  };
  return (
    <>
      <Slot id="answer">
        {state['custom'] === true ? (
          <p className="qe-hint" role="note">
            {editorT('editor.interaction.text-entry.customScores')}
          </p>
        ) : null}
        <Row id="textEntry.answerIs" label={editorT('editor.interaction.text-entry.answerIs')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={baseType}
              onChange={(e) => {
                if (state['custom'] === true && e.target.value !== 'string') {
                  apply({ announce: editorT('editor.interaction.text-entry.scoresKept') });
                  return;
                }
                apply({ state: { baseType: e.target.value }, step: true });
              }}
            >
              {TYPES.map((b) => (
                <option key={b} value={b}>
                  {editorT(`editor.interaction.text-entry.type.${b}`)}
                </option>
              ))}
            </select>
          )}
        </Row>
        <Row
          id="textEntry.ignoreCase"
          label={editorT('editor.interaction.text-entry.ignoreCapitals')}
        >
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={state['ignoreCase'] === true}
              onChange={(e) => {
                apply({ state: { ignoreCase: e.target.checked }, step: true });
              }}
            />
          )}
        </Row>
        <TextRow
          id="textEntry.length"
          label={editorT('page.props.inline.boxLength')}
          hint={editorT('page.props.inline.boxLengthHint')}
          value={attr('expected-length')}
          onChange={(v) => {
            set('expected-length', v.replaceAll(/\D/g, ''));
          }}
        />
        <TextRow
          id="textEntry.placeholder"
          label={editorT('page.props.inline.placeholder')}
          value={attr('placeholder-text')}
          onChange={(v) => {
            set('placeholder-text', v);
          }}
        />
      </Slot>
      <Slot id="correct">
        <CorrectAnswers ctx={ctx} />
        <CorrectFormula ctx={ctx} />
      </Slot>
      {/* Expert settings: a pattern, its message and the format (desktop walkthrough 2026-12-25, L6). */}
      <Slot id="more">
        <TextRow
          id="textEntry.pattern"
          label={editorT('page.props.inline.onlyAllow')}
          value={attr('pattern-mask')}
          hint={editorT('page.props.inline.patternHint')}
          onChange={(v) => {
            set('pattern-mask', v);
          }}
        />
        <TextRow
          id="textEntry.patternMessage"
          label={editorT('page.props.inline.messageWrong')}
          value={attr('data-patternmask-message')}
          onChange={(v) => {
            set('data-patternmask-message', v);
          }}
        />
        <TextRow
          id="textEntry.format"
          label={editorT('page.props.inline.formatHint')}
          value={attr('format')}
          onChange={(v) => {
            set('format', v);
          }}
        />
        {baseType === 'integer' ? (
          <TextRow
            id="textEntry.base"
            label={editorT('page.props.inline.numberBase')}
            value={attr('base')}
            onChange={(v) => {
              set('base', v.replaceAll(/\D/g, ''));
            }}
          />
        ) : null}
      </Slot>
      <Slot id="look">
        <WidthRow ctx={ctx} id="textEntry.width" />
      </Slot>
      <Slot id="more">
        <Row
          id="textEntry.stringIdentifier"
          label={editorT('page.props.inline.stringId')}
          extra={
            xml.attributes['string-identifier']
              ? {
                  hint: `${editorT('page.props.choice.answerName')}: ${xml.attributes['string-identifier']}`,
                }
              : {}
          }
        >
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={Boolean(xml.attributes['string-identifier'])}
              onChange={(e) => {
                apply({
                  xml: e.target.checked
                    ? withAttr(
                        xml,
                        'string-identifier',
                        freeStringIdentifier(ctx.sel.editor.currentItem().root, xml),
                      )
                    : withAttr(xml, 'string-identifier', null),
                  step: true,
                });
              }}
            />
          )}
        </Row>
        <AnswerName value={xml.attributes['response-identifier'] ?? ''} />
      </Slot>
    </>
  );
}

/** The answer box in the fixed sections; Only allow and its message are under More. */
export const textEntrySections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(TextEntryProperties, { ctx }, ['answer', 'correct', 'look', 'more']);
