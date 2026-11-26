import { gapMatch } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row } from '../propsParts';
import { runOp } from './textKinds';
import type { InteractionPropsContext } from '.';

/** Properties of Drag words into gaps (interacties.md 2.5): the answer, the gaps, the words. */
export function GapMatchProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { sel, state } = ctx;
  const { editor, node, pos } = sel;
  const attrs = (node.attrs['xmlAttrs'] as Record<string, string> | undefined) ?? {};
  const data = gapMatch.dataOf({ pos, node });
  const max = attrs['max-associations'] ?? String(data.gaps.length);
  const min = attrs['min-associations'] ?? '0';
  const follows = state['maxSource'] !== 'author';
  const reuse = state['reuse'] === true;
  const set = (name: string, value: string | null) => {
    runOp(editor, gapMatch.setIxAttr(editor.view.state, pos, name, value));
  };
  return (
    <>
      <PropertySection title={editorT('page.props.choice.howAnswer')} count={4}>
        <Row
          id="gapMatch.maxAssociations"
          label={editorT('page.props.gap.maxAssociations')}
          extra={{
            hint: editorT(follows ? 'page.props.gap.followsGaps' : 'page.props.gap.setByYou'),
          }}
        >
          {(f) => (
            <>
              <input
                {...f}
                type="number"
                min={0}
                className="qe-input"
                value={max}
                onChange={(e) => {
                  set(
                    'max-associations',
                    String(Math.max(0, Number.parseInt(e.target.value || '0', 10))),
                  );
                }}
              />
              {follows ? null : (
                <button
                  type="button"
                  className="qe-btn"
                  onClick={() => {
                    runOp(editor, gapMatch.followGaps(editor.view.state, pos));
                  }}
                >
                  {editorT('page.props.gap.followAgain')}
                </button>
              )}
            </>
          )}
        </Row>
        <Row id="gapMatch.minAssociations" label={editorT('page.props.gap.minAssociations')}>
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              className="qe-input"
              value={min}
              onChange={(e) => {
                const n = Math.max(0, Number.parseInt(e.target.value || '0', 10));
                set('min-associations', n > 0 ? String(n) : null);
              }}
            />
          )}
        </Row>
        <Row id="gapMatch.reuse" label={editorT('page.props.gap.reuse')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={reuse}
              onChange={(e) => {
                runOp(editor, gapMatch.setReuse(editor.view.state, pos, e.target.checked));
              }}
            />
          )}
        </Row>
        <Row id="gapMatch.shuffle" label={editorT('page.props.choice.shuffle')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={attrs['shuffle'] === 'true'}
              onChange={(e) => {
                set('shuffle', e.target.checked ? 'true' : 'false');
              }}
            />
          )}
        </Row>
      </PropertySection>
      <PropertySection title={editorT('page.props.choice.correct')} count={data.gaps.length}>
        <Row id="gapMatch.correct" label={editorT('page.props.gap.correctHelp')}>
          {() => (
            <ul className="qe-checklist">
              {data.gaps.map((gap, i) => (
                <li key={gap.id}>
                  <label className="qe-check">
                    <span>{editorT('page.props.gap.gapN', { n: i + 1 })}</span>
                    <select
                      className="qe-input"
                      data-control-id="gapMatch.correct"
                      data-gap-id={gap.id}
                      value={data.correct.get(gap.id) ?? ''}
                      onChange={(e) => {
                        runOp(
                          editor,
                          gapMatch.setCorrectWord(
                            editor.view.state,
                            gap.pos,
                            e.target.value || null,
                          ),
                        );
                      }}
                    >
                      <option value="">{editorT('page.props.gap.noWord')}</option>
                      {data.words.map((w, wi) => (
                        <option key={w.id} value={w.id}>
                          {w.node.textContent ||
                            editorT('editor.interaction.gap.emptyWord', { n: wi + 1 })}
                        </option>
                      ))}
                    </select>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </Row>
      </PropertySection>
      <PropertySection
        title={editorT('page.props.gap.thisGap')}
        count={data.gaps.length}
        defaultOpen={false}
      >
        <Row id="gapMatch.required" label={editorT('page.props.gap.requiredGaps')}>
          {() => (
            <ul className="qe-checklist">
              {data.gaps.map((gap, i) => (
                <li key={gap.id}>
                  <label className="qe-check">
                    <input
                      type="checkbox"
                      className="qe-checkbox"
                      data-control-id="gapMatch.required"
                      checked={
                        (gap.node.attrs['xmlAttrs'] as Record<string, string>)['required'] ===
                        'true'
                      }
                      onChange={(e) => {
                        runOp(
                          editor,
                          gapMatch.setGapRequired(editor.view.state, gap.pos, e.target.checked),
                        );
                      }}
                    />
                    <span>{editorT('page.props.gap.gapN', { n: i + 1 })}</span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </Row>
      </PropertySection>
      <PropertySection
        title={editorT('page.props.choice.answerVariable')}
        count={1}
        defaultOpen={false}
      >
        <p className="qe-hint">
          {editorT('page.props.choice.answerName')}: {attrs['response-identifier'] ?? ''}
        </p>
      </PropertySection>
    </>
  );
}
