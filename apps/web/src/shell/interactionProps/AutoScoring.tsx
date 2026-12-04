import { validTolerance, type MarginChoice } from '@qti3-editor/editor';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row } from '../propsParts';
import type { InteractionPropsContext } from '.';

const asMargin = (v: unknown): MarginChoice | null => {
  if (typeof v !== 'object' || v === null) return null;
  const m = v as Partial<MarginChoice>;
  return (m.mode === 'absolute' || m.mode === 'relative') && typeof m.tolerance === 'string'
    ? (m as MarginChoice)
    : null;
};

/**
 * Points and margin of an automatically scored question (ADR 0029 section 2). The XML (`n` of the
 * rule, `qti-equal` with `tolerance-mode` and `tolerance`) is written by `scoring.ts` on save.
 * The margin only exists for a number (integer or float); it is `null` for "none".
 */
export function AutoScoring({ ctx, numeric }: { ctx: InteractionPropsContext; numeric: boolean }) {
  useTranslation();
  const { state, apply } = ctx;
  const stored = typeof state['points'] === 'number' ? state['points'] : 1;
  const margin = asMargin(state['margin']);
  const [points, setPoints] = useState<string | null>(null);
  const [tolerance, setTolerance] = useState<string | null>(null);
  const toleranceText = tolerance ?? margin?.tolerance ?? '';
  const bad = margin !== null && !validTolerance(margin.tolerance);
  const put = (next: MarginChoice | null) => {
    apply({ state: { margin: next }, step: true });
  };
  return (
    <>
      <Row id="scoring.autoPoints" label={editorT('page.props.scoring.autoPoints')}>
        {(f) => (
          <input
            {...f}
            type="number"
            min={0.5}
            step={0.5}
            className="qe-input"
            value={points ?? String(stored)}
            onChange={(e) => {
              setPoints(e.target.value);
              const n = Number(e.target.value);
              if (e.target.value !== '' && Number.isFinite(n) && n > 0)
                apply({ state: { points: n } });
            }}
            onBlur={() => {
              setPoints(null);
            }}
          />
        )}
      </Row>
      {numeric ? (
        <>
          <Row id="scoring.margin.mode" label={editorT('page.props.scoring.margin')}>
            {(f) => (
              <select
                {...f}
                className="qe-input"
                value={margin?.mode ?? 'none'}
                onChange={(e) => {
                  const mode = e.target.value;
                  setTolerance(null);
                  if (mode === 'absolute' || mode === 'relative')
                    put({ mode, tolerance: margin?.tolerance ?? '0.1' });
                  else put(null);
                }}
              >
                <option value="none">{editorT('page.props.scoring.margin.none')}</option>
                <option value="absolute">{editorT('page.props.scoring.margin.absolute')}</option>
                <option value="relative">{editorT('page.props.scoring.margin.relative')}</option>
              </select>
            )}
          </Row>
          {margin ? (
            <>
              <Row
                id="scoring.margin.tolerance"
                label={editorT('page.props.scoring.margin.tolerance')}
                extra={
                  bad
                    ? { error: editorT('page.props.scoring.margin.invalid') }
                    : { hint: editorT('page.props.scoring.margin.toleranceHint') }
                }
              >
                {(f) => (
                  <input
                    {...f}
                    type="text"
                    inputMode="decimal"
                    className="qe-input"
                    value={toleranceText}
                    onChange={(e) => {
                      setTolerance(e.target.value);
                      put({ ...margin, tolerance: e.target.value });
                    }}
                    onBlur={() => {
                      setTolerance(null);
                    }}
                  />
                )}
              </Row>
              {(['lower', 'upper'] as const).map((side) => (
                <Row
                  key={side}
                  id={side === 'lower' ? 'scoring.margin.lower' : 'scoring.margin.upper'}
                  label={editorT(`page.props.scoring.margin.${side}`)}
                >
                  {(f) => (
                    <input
                      {...f}
                      type="checkbox"
                      className="qe-checkbox"
                      checked={
                        (side === 'lower' ? margin.includeLower : margin.includeUpper) !== false
                      }
                      onChange={(e) => {
                        const lower =
                          side === 'lower' ? e.target.checked : margin.includeLower !== false;
                        const upper =
                          side === 'upper' ? e.target.checked : margin.includeUpper !== false;
                        put({
                          mode: margin.mode,
                          tolerance: margin.tolerance,
                          ...(lower ? {} : { includeLower: false }),
                          ...(upper ? {} : { includeUpper: false }),
                        });
                      }}
                    />
                  )}
                </Row>
              ))}
            </>
          ) : null}
        </>
      ) : null}
    </>
  );
}
