import {
  isRequired,
  INPUT_WIDTH_SIZES,
  labelOf,
  mapChildren,
  optionsOf,
  setAttribute,
  setClassOf,
  setLabel,
  setRequired,
  textOf,
  withAttr,
} from '@qti3-editor/editor';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import { AnswerName } from './AnswerName';
import { parseXsBoolean } from '@qti3-editor/qti-model';

/** `qti-input-width-*` classes (interacties.md: Box width). */
export const WIDTH_SIZES = INPUT_WIDTH_SIZES;
export const WIDTH_CLASSES = WIDTH_SIZES.map((n) => `qti-input-width-${String(n)}`);

/** The Box width row of the dropdown and the answer box. */
export function WidthRow({
  ctx,
  id,
}: {
  ctx: InteractionPropsContext;
  id: 'inlineChoice.width' | 'textEntry.width';
}) {
  const { xml, apply } = ctx;
  const current = (xml.attributes['class'] ?? '')
    .split(/\s+/)
    .find((c) => WIDTH_CLASSES.includes(c));
  return (
    <Row id={id} label={editorT('page.props.inline.width')}>
      {(f) => (
        <select
          {...f}
          className="qe-input"
          value={current ?? ''}
          onChange={(e) => {
            apply({ xml: setClassOf(xml, WIDTH_CLASSES, e.target.value || null), step: true });
          }}
        >
          <option value="">{editorT('page.props.inline.widthAuto')}</option>
          {WIDTH_SIZES.map((n) => (
            <option key={n} value={`qti-input-width-${String(n)}`}>
              {String(n)}
            </option>
          ))}
        </select>
      )}
    </Row>
  );
}

/** Properties of the dropdown (interacties.md 2.6). */
export function InlineChoiceProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, key, apply } = ctx;
  const options = optionsOf(xml);
  const label = labelOf(xml);
  return (
    <>
      <Slot id="answer">
        {label.simple ? (
          <TextRow
            id="inlineChoice.label"
            label={editorT('page.props.inline.visibleLabel')}
            value={label.text}
            hint={editorT('page.props.inline.visibleLabelHint')}
            onChange={(v) => {
              apply({ xml: setLabel(xml, v) });
            }}
          />
        ) : (
          <Row id="inlineChoice.label" label={editorT('page.props.inline.visibleLabel')}>
            {(f) => (
              <>
                <input {...f} type="text" className="qe-input" value="" readOnly />
                <p className="qe-hint">{editorT('page.props.inline.visibleLabelMarkup')}</p>
              </>
            )}
          </Row>
        )}
        <Row id="inlineChoice.required" label={editorT('page.props.inline.required')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={isRequired(xml)}
              onChange={(e) => {
                apply({ xml: setRequired(xml, e.target.checked), step: true });
              }}
            />
          )}
        </Row>
        <TextRow
          id="inlineChoice.prompt"
          label={editorT('page.props.inline.textBefore')}
          hint={editorT('page.props.inline.textBeforeHint')}
          value={xml.attributes['data-prompt'] ?? ''}
          onChange={(v) => {
            apply({ xml: setAttribute(xml, 'data-prompt', v) });
          }}
        />
        <TextRow
          id="inlineChoice.message"
          label={editorT('page.props.inline.messageNothing')}
          value={xml.attributes['data-min-selections-message'] ?? ''}
          onChange={(v) => {
            apply({ xml: setAttribute(xml, 'data-min-selections-message', v) });
          }}
        />
        <Row id="inlineChoice.shuffle" label={editorT('page.props.inline.shuffle')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={parseXsBoolean(xml.attributes['shuffle']) === true}
              onChange={(e) => {
                apply({
                  xml: withAttr(xml, 'shuffle', e.target.checked ? 'true' : null),
                  step: true,
                });
              }}
            />
          )}
        </Row>
        {parseXsBoolean(xml.attributes['shuffle']) === true ? (
          <Row id="inlineChoice.keepInPlace" label={editorT('page.props.inline.keepInPlace')}>
            {() => (
              <ul className="qe-checklist">
                {options.map((c, i) => {
                  const id = c.attributes['identifier'] ?? '';
                  return (
                    <li key={id}>
                      <label className="qe-check">
                        <input
                          type="checkbox"
                          className="qe-checkbox"
                          data-control-id="inlineChoice.keepInPlace"
                          checked={parseXsBoolean(c.attributes['fixed']) === true}
                          onChange={(e) => {
                            apply({
                              xml: mapChildren(
                                xml,
                                (o) =>
                                  o.attributes['identifier'] === id
                                    ? withAttr(o, 'fixed', e.target.checked ? 'true' : null)
                                    : o,
                                'qti-inline-choice',
                              ),
                              step: true,
                            });
                          }}
                        />
                        <span>
                          {textOf(c).trim() ||
                            editorT('editor.interaction.inline-choice.optionName', { n: i + 1 })}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </Row>
        ) : null}
      </Slot>
      <Slot id="correct">
        <Row id="inlineChoice.correct" label={editorT('page.props.choice.correct')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={key[0] ?? ''}
              onChange={(e) => {
                apply({ key: e.target.value ? [e.target.value] : [], step: true });
              }}
            >
              <option value="">{editorT('page.props.inline.noCorrect')}</option>
              {options.map((c, i) => (
                <option key={c.attributes['identifier']} value={c.attributes['identifier']}>
                  {textOf(c).trim() ||
                    editorT('editor.interaction.inline-choice.optionName', { n: i + 1 })}
                </option>
              ))}
            </select>
          )}
        </Row>
      </Slot>
      <Slot id="look">
        <WidthRow ctx={ctx} id="inlineChoice.width" />
      </Slot>
      <Slot id="more">
        <AnswerName value={xml.attributes['response-identifier'] ?? ''} />
      </Slot>
    </>
  );
}

/** The dropdown in the fixed sections (properties-opbouw.md section 4). */
export const inlineChoiceSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(InlineChoiceProperties, { ctx }, ['answer', 'correct', 'look', 'more']);
