import {
  hasScorerRubric,
  pointsOf,
  scoreNameOf,
  scoringChange,
  scoringOf,
  scoringOptions,
  setScorerRubric,
  type ScoringMode,
} from '@qti3-editor/editor';
import { useTranslation } from 'react-i18next';
import { useShellState } from '../context';
import { editorT } from '../editorTexts';
import { Row } from '../propsParts';
import { AutoScoring } from './AutoScoring';
import type { InteractionPropsContext } from '.';

/**
 * The scoring choice of Properties, the same four words for every kind (overige.md section 3):
 * who scores, the highest score and where it is stored, and instructions for the scorer. The
 * XML (`external-scored`, `normal-maximum`, the rule) is written by `scoring.ts` on save.
 */
export function ScoringChoice({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, state, apply, sel } = ctx;
  const mode = scoringOf(xml, state);
  const options = scoringOptions(xml.name);
  const external = mode === 'human' || mode === 'externalMachine';
  const reason = options.find((o) => o.mode === mode)?.reasonKey;
  const rid = xml.attributes['response-identifier'] ?? '';
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const rubric = hasScorerRubric(sel.editor.view, sel.pos);
  const disabledReasons = options.filter((o) => o.disabled && o.reasonKey);
  return (
    <>
      <Row id="scoring.mode" label={editorT('page.props.scoring.mode')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={mode}
            onChange={(e) => {
              const next = e.target.value as ScoringMode;
              apply({
                ...scoringChange(
                  next,
                  next === 'human' || next === 'externalMachine' ? pointsOf(state) : undefined,
                ),
                announce: editorT('editor.ix.scoring.chosen', {
                  how: editorT(`editor.ix.scoring.${next}`),
                }),
              });
            }}
          >
            {options.map((o) => (
              <option key={o.mode} value={o.mode} disabled={o.disabled}>
                {editorT(`editor.ix.scoring.p.${o.mode}`)}
              </option>
            ))}
          </select>
        )}
      </Row>
      {disabledReasons.map((o) => (
        <p key={o.mode} className="qe-hint">
          {editorT(`editor.ix.scoring.p.${o.mode}`)}: {editorT(o.reasonKey ?? '')}
        </p>
      ))}
      {reason ? <p className="qe-hint">{editorT(reason)}</p> : null}
      {external ? (
        <>
          <Row id="scoring.points" label={editorT('page.props.scoring.points')}>
            {(f) => (
              <input
                {...f}
                type="number"
                min={0}
                step={0.5}
                className="qe-input"
                value={pointsOf(state)}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (e.target.value !== '' && Number.isFinite(n) && n >= 0)
                    apply({ state: { points: n } });
                }}
              />
            )}
          </Row>
          <p className="qe-hint">
            {/* The variable is a QTI name: only with Show QTI names (woordenlijst rule 3). */}
            {showQtiNames ? (
              <>
                {editorT('page.props.scoring.storedIn')}:{' '}
                <code>{scoreNameOf(() => sel.editor.currentItem(), rid)}</code>.{' '}
              </>
            ) : null}
            {editorT('editor.ix.scoring.storedHelp')}
          </p>
        </>
      ) : null}
      {mode === 'auto' && xml.name !== 'qti-slider-interaction' ? (
        <AutoScoring
          ctx={ctx}
          numeric={
            xml.name === 'qti-text-entry-interaction' &&
            (state['baseType'] === 'integer' || state['baseType'] === 'float')
          }
        />
      ) : null}
      {mode === 'human' ? (
        <Row id="scoring.rubric" label={editorT('page.props.scoring.rubric')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={rubric}
              onChange={(e) => {
                setScorerRubric(sel.editor.view, sel.pos, e.target.checked);
              }}
            />
          )}
        </Row>
      ) : null}
    </>
  );
}
