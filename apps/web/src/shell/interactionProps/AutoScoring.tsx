import {
  answerOptionsOf,
  answerPoints,
  validTolerance,
  type MarginChoice,
} from '@qti3-editor/editor';
import { isElement, type XmlElement } from '@qti3-editor/qti-model';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { focusSoon } from '../focus';
import { useScoringStore } from '../scoring/state';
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
 * The question with response `rid` as the item holds it. Gap match and select words live on the
 * page as text: what Properties gets for them has no children (no words, no gaps), so the answers
 * are read from the item (doorloop punten 3.2).
 */
export function questionIn(root: XmlElement, rid: string): XmlElement | null {
  for (const c of root.children) {
    if (!isElement(c)) continue;
    if (c.attributes['response-identifier'] === rid && c.name.endsWith('-interaction')) return c;
    const found = questionIn(c, rid);
    if (found) return found;
  }
  return null;
}

/** The number of values in the correct response of `rid` (0 without one). */
function correctCount(root: XmlElement, rid: string): number {
  const decl = root.children.find(
    (c): c is XmlElement =>
      isElement(c) && c.name === 'qti-response-declaration' && c.attributes['identifier'] === rid,
  );
  const correct = decl?.children.find(
    (c): c is XmlElement => isElement(c) && c.name === 'qti-correct-response',
  );
  return correct?.children.filter((c) => isElement(c) && c.name === 'qti-value').length ?? 0;
}

/**
 * Points and margin of an automatically scored question (ADR 0029 section 2). The XML (`n` of the
 * rule, `qti-equal` with `tolerance-mode` and `tolerance`) is written by `scoring.ts` on save.
 * The margin only exists for a number (integer or float); it is `null` for "none".
 */
export function AutoScoring({ ctx, numeric }: { ctx: InteractionPropsContext; numeric: boolean }) {
  useTranslation();
  const { state, apply, xml, sel } = ctx;
  const { controller } = useShell();
  const hintId = useId();
  const docId = useShellState((st) => st.activeId);
  // Points per answer (scoring.md section 3) for a question with answers to pick: set in the
  // Scoring view, where the button opens the question; its points then replace this field.
  const rid = xml.attributes['response-identifier'] ?? '';
  const root = sel.editor.currentItem().root;
  const options = answerOptionsOf(questionIn(root, rid) ?? xml) ?? [];
  const offersPerAnswer = options.length > 0;
  const perAnswer = offersPerAnswer && answerPoints(root, rid) !== null;
  // All or nothing with more gaps or pairs: say so, and how to give points per gap or pair
  // (doorloop punten 3.3).
  const parts = options.some((o) => o.gap !== undefined)
    ? 'gaps'
    : options.some((o) => o.to !== undefined)
      ? 'pairs'
      : null;
  const allOrNothing = parts !== null && !perAnswer && correctCount(root, rid) > 1;
  const openPerAnswer = () => {
    useScoringStore.getState().patch(docId, { tab: 'points', question: rid });
    controller.setView('scoring');
    // Its choice "How points are given" gets the focus (kaart.md section 2: the way in).
    focusSoon(
      () => document.querySelector<HTMLElement>(`[data-scoring-how="${CSS.escape(rid)}"] select`),
      controller.focusDocument,
    );
  };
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
      {offersPerAnswer ? (
        <>
          <p className="qe-hint" id={hintId}>
            {editorT(
              perAnswer ? 'page.props.scoring.perAnswerSet' : 'page.props.scoring.perAnswerHint',
            )}
          </p>
          <button
            type="button"
            className="qe-btn"
            data-control-id="scoring.perAnswer"
            aria-describedby={hintId}
            onClick={openPerAnswer}
          >
            {editorT('page.props.scoring.perAnswer')}
          </button>
        </>
      ) : null}
      {perAnswer ? null : (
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
      )}
      {allOrNothing ? (
        <p className="qe-hint" data-hint="scoring.allOrNothing">
          {editorT(`page.props.scoring.allOrNothing.${parts}`, { count: stored })}
        </p>
      ) : null}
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
