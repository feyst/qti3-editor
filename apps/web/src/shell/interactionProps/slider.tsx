import { applyIntent, fmt, modelOf, withAttr, type SliderIntent } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row } from '../propsParts';
import type { InteractionPropsContext } from '.';

/**
 * A number that is applied when the author leaves the field or presses Enter (typing "100" must
 * not pass through "1" and move the other end of the slider). `null` means the field is empty.
 */
function NumberRow({
  id,
  label,
  value,
  onCommit,
  hint,
  min,
}: {
  id: Parameters<typeof Row>[0]['id'];
  label: string;
  value: number | null;
  onCommit: (v: number | null) => void;
  hint?: string;
  min?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value === null ? '' : fmt(value));
  const commit = () => {
    if (draft === null) return;
    setDraft(null);
    const text = draft.trim();
    onCommit(text === '' ? null : Number.isFinite(Number(text)) ? Number(text) : null);
  };
  return (
    <Row id={id} label={label} {...(hint ? { extra: { hint } } : {})}>
      {(f) => (
        <input
          {...f}
          type="number"
          step="any"
          {...(min === undefined ? {} : { min })}
          className="qe-input"
          value={shown}
          onChange={(e) => {
            setDraft(e.target.value);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
          }}
        />
      )}
    </Row>
  );
}

/** Properties of the slider (overige.md 2.1): How students answer, Correct answer, Look, variable. */
export function SliderProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, key, state, apply } = ctx;
  const m = modelOf(xml, key, state);
  const intent = (i: SliderIntent) => {
    apply(applyIntent(editorT, xml, key, state, i));
  };
  const decimals = [m.lo, m.hi, m.step].some((x) => !Number.isInteger(x));
  return (
    <>
      <PropertySection title={editorT('page.props.choice.howAnswer')} count={5}>
        <NumberRow
          id="slider.lower"
          label={editorT('page.props.slider.lower')}
          value={m.lo}
          min={0}
          onCommit={(v) => {
            if (v !== null && v >= 0) intent({ lower: v });
          }}
        />
        <NumberRow
          id="slider.upper"
          label={editorT('page.props.slider.upper')}
          value={m.hi}
          min={0}
          onCommit={(v) => {
            if (v !== null && v >= 0) intent({ upper: v });
          }}
        />
        <NumberRow
          id="slider.step"
          label={editorT('page.props.slider.step')}
          value={m.step}
          onCommit={(v) => {
            if (v !== null && v > 0) intent({ step: v });
          }}
        />
        <Row
          id="slider.answerIs"
          label={editorT('page.props.slider.answerIs')}
          {...(decimals ? { extra: { hint: editorT('page.props.slider.answerFloatForced') } } : {})}
        >
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={m.baseType}
              onChange={(e) => {
                intent({ baseType: e.target.value === 'float' ? 'float' : 'integer' });
              }}
            >
              <option value="integer" disabled={decimals}>
                {editorT('page.props.slider.answerInteger')}
              </option>
              <option value="float">{editorT('page.props.slider.answerFloat')}</option>
            </select>
          )}
        </Row>
        <NumberRow
          id="slider.start"
          label={editorT('page.props.slider.start')}
          value={m.start}
          hint={editorT('page.props.slider.startHint')}
          onCommit={(v) => {
            intent({ start: v });
          }}
        />
      </PropertySection>
      <PropertySection title={editorT('page.props.choice.correct')} count={m.range ? 4 : 2}>
        <NumberRow
          id="slider.correct"
          label={editorT('page.props.slider.correct')}
          value={m.key}
          onCommit={(v) => {
            intent({ key: v });
          }}
        />
        <Row id="slider.counts" label={editorT('page.props.slider.counts')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={m.range ? 'range' : 'exact'}
              onChange={(e) => {
                intent(e.target.value === 'range' ? { rangeOn: true } : { range: null });
              }}
            >
              <option value="exact">{editorT('editor.ix.slider.counts.exact')}</option>
              <option value="range">{editorT('editor.ix.slider.counts.range')}</option>
            </select>
          )}
        </Row>
        {m.range ? (
          <>
            <NumberRow
              id="slider.rangeFrom"
              label={editorT('page.props.slider.rangeFrom')}
              value={m.range[0]}
              hint={editorT('page.props.slider.rangeHint')}
              onCommit={(v) => {
                if (v !== null && m.range) intent({ range: [v, Math.max(v, m.range[1])] });
              }}
            />
            <NumberRow
              id="slider.rangeTo"
              label={editorT('page.props.slider.rangeTo')}
              value={m.range[1]}
              onCommit={(v) => {
                if (v !== null && m.range) intent({ range: [Math.min(v, m.range[0]), v] });
              }}
            />
          </>
        ) : null}
        {/* TODO(frontend-overig): <ScoringChoice ctx={ctx} /> comes here (overige.md section 3). */}
      </PropertySection>
      <PropertySection title={editorT('page.props.inline.look')} count={3} defaultOpen={false}>
        <Row id="slider.direction" label={editorT('page.props.slider.direction')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={xml.attributes['orientation'] ?? ''}
              onChange={(e) => {
                apply({
                  xml: withAttr(xml, 'orientation', e.target.value || null),
                  step: true,
                });
              }}
            >
              <option value="">{editorT('page.props.slider.dirPlayer')}</option>
              <option value="horizontal">{editorT('page.props.slider.dirHorizontal')}</option>
              <option value="vertical">{editorT('page.props.slider.dirVertical')}</option>
            </select>
          )}
        </Row>
        <Row id="slider.reverse" label={editorT('page.props.slider.reverse')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={xml.attributes['reverse'] === 'true'}
              onChange={(e) => {
                apply({
                  xml: withAttr(xml, 'reverse', e.target.checked ? 'true' : null),
                  step: true,
                });
              }}
            />
          )}
        </Row>
        <Row id="slider.stepLabel" label={editorT('page.props.slider.stepLabel')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={xml.attributes['step-label'] === 'true'}
              onChange={(e) => {
                apply({
                  xml: withAttr(xml, 'step-label', e.target.checked ? 'true' : null),
                  step: true,
                });
              }}
            />
          )}
        </Row>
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
