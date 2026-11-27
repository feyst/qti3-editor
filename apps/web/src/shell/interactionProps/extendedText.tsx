import {
  COUNTER_CLASSES,
  HEIGHT_CLASSES,
  maxStrings,
  setAttribute,
  setClassOf,
} from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';
import { ScoringChoice } from './ScoringChoice';
import type { InteractionPropsContext } from '.';

const digits = (v: string) => v.replaceAll(/\D/g, '');

/** Properties of the long answer (interacties.md 2.9). */
export function ExtendedTextProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, apply } = ctx;
  const attr = (name: string) => xml.attributes[name] ?? '';
  const set = (name: string, v: string) => {
    apply({ xml: setAttribute(xml, name, v) });
  };
  const classes = (xml.attributes['class'] ?? '').split(/\s+/);
  const pick = (group: readonly string[]) => classes.find((c) => group.includes(c)) ?? '';
  const separate = Math.max(1, maxStrings(xml));
  return (
    <>
      <PropertySection title={editorT('page.props.choice.howAnswer')} count={5}>
        <TextRow
          id="extendedText.lines"
          label={editorT('page.props.inline.expectedLines')}
          value={attr('expected-lines')}
          onChange={(v) => {
            set('expected-lines', digits(v));
          }}
        />
        <TextRow
          id="extendedText.length"
          label={editorT('page.props.inline.expectedLength')}
          value={attr('expected-length')}
          onChange={(v) => {
            set('expected-length', digits(v));
          }}
        />
        <TextRow
          id="extendedText.placeholder"
          label={editorT('page.props.inline.placeholder')}
          value={attr('placeholder-text')}
          onChange={(v) => {
            set('placeholder-text', v);
          }}
        />
        <Row id="extendedText.format" label={editorT('page.props.inline.studentsWrite')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={attr('format') || 'plain'}
              onChange={(e) => {
                apply({
                  xml: setAttribute(
                    xml,
                    'format',
                    e.target.value === 'plain' ? '' : e.target.value,
                  ),
                  step: true,
                });
              }}
            >
              {['plain', 'preformatted', 'xhtml'].map((v) => (
                <option key={v} value={v}>
                  {editorT(`editor.interaction.extended-text.format.${v}`)}
                </option>
              ))}
            </select>
          )}
        </Row>
        <Row id="extendedText.separate" label={editorT('page.props.inline.separate')}>
          {(f) => (
            <input
              {...f}
              type="number"
              min={1}
              className="qe-input"
              value={separate}
              onChange={(e) => {
                const n = Math.max(1, Number.parseInt(e.target.value || '1', 10));
                apply({
                  xml: setAttribute(
                    setAttribute(xml, 'max-strings', n > 1 ? String(n) : ''),
                    'min-strings',
                    n > 1 ? attr('min-strings') : '',
                  ),
                  step: true,
                });
              }}
            />
          )}
        </Row>
      </PropertySection>
      <PropertySection title={editorT('page.props.choice.correct')} count={1} defaultOpen={false}>
        <ScoringChoice ctx={ctx} />
      </PropertySection>
      <PropertySection title={editorT('page.props.inline.look')} count={2} defaultOpen={false}>
        <Row id="extendedText.counter" label={editorT('page.props.inline.counter')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={pick(COUNTER_CLASSES)}
              onChange={(e) => {
                apply({
                  xml: setClassOf(xml, COUNTER_CLASSES, e.target.value || null),
                  step: true,
                });
              }}
            >
              <option value="">{editorT('page.props.inline.counterNone')}</option>
              <option value="qti-counter-up">{editorT('page.props.inline.counterUp')}</option>
              <option value="qti-counter-down">{editorT('page.props.inline.counterDown')}</option>
            </select>
          )}
        </Row>
        <Row id="extendedText.height" label={editorT('page.props.inline.boxHeight')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={pick(HEIGHT_CLASSES)}
              onChange={(e) => {
                apply({ xml: setClassOf(xml, HEIGHT_CLASSES, e.target.value || null), step: true });
              }}
            >
              <option value="">{editorT('page.props.inline.heightAuto')}</option>
              {[3, 6, 15].map((n) => (
                <option key={n} value={`qti-height-lines-${String(n)}`}>
                  {editorT('page.props.inline.heightLines', { count: n })}
                </option>
              ))}
            </select>
          )}
        </Row>
      </PropertySection>
      <PropertySection title={editorT('page.props.inline.restrict')} count={1} defaultOpen={false}>
        <TextRow
          id="extendedText.pattern"
          label={editorT('page.props.inline.onlyAllow')}
          value={attr('pattern-mask')}
          hint={editorT('page.props.inline.patternHint')}
          onChange={(v) => {
            set('pattern-mask', v);
          }}
        />
      </PropertySection>
      <PropertySection
        title={editorT('page.props.choice.answerVariable')}
        count={1}
        defaultOpen={false}
      >
        <p className="qe-hint">
          {editorT('page.props.choice.answerName')}: {xml.attributes['response-identifier'] ?? ''}
        </p>
      </PropertySection>
    </>
  );
}
