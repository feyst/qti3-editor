import { gapMatch } from '@qti3-editor/editor';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { MessageRows, Row } from '../propsParts';
import { runOp } from './textKinds';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import { AnswerName } from './AnswerName';
import { parseXsBoolean } from '@qti3-editor/qti-model';

/** A word of the word bank as the author sees it: its text, or "picture: <description>". */
const wordName = (node: Parameters<typeof gapMatch.wordLabel>[0], i: number): string =>
  node.type.name === 'gap_img'
    ? editorT('editor.interaction.gap.pictureWord', { alt: gapMatch.wordLabel(node) })
    : node.textContent || editorT('editor.interaction.gap.emptyWord', { n: i + 1 });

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
      <Slot id="answer">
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
              checked={parseXsBoolean(attrs['shuffle']) === true}
              onChange={(e) => {
                set('shuffle', e.target.checked ? 'true' : 'false');
              }}
            />
          )}
        </Row>
      </Slot>
      <Slot id="correct">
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
                          {wordName(w.node, wi)}
                        </option>
                      ))}
                    </select>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </Row>
      </Slot>
      <Slot id="answer">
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
        <Row id="gapMatch.wordMin" label={editorT('page.props.gap.wordMin')}>
          {() => (
            <ul className="qe-checklist">
              {data.words.map((w, wi) => (
                <li key={w.id}>
                  <label className="qe-check">
                    <span>{wordName(w.node, wi)}</span>
                    <input
                      type="number"
                      min={0}
                      className="qe-input"
                      data-control-id="gapMatch.wordMin"
                      value={
                        (w.node.attrs['xmlAttrs'] as Record<string, string>)['match-min'] ?? '0'
                      }
                      onChange={(e) => {
                        const n = Math.max(0, Number.parseInt(e.target.value || '0', 10));
                        runOp(
                          editor,
                          gapMatch.setPartAttr(
                            editor.view.state,
                            w.pos,
                            w.node.type.name === 'gap_img' ? 'gap_img' : 'gap_text',
                            'match-min',
                            n > 0 ? String(n) : null,
                          ),
                        );
                      }}
                    />
                  </label>
                </li>
              ))}
            </ul>
          )}
        </Row>
      </Slot>
      <Slot id="more">
        {data.gaps.map((gap, gi) => {
          const group = (
            (gap.node.attrs['xmlAttrs'] as Record<string, string>)['match-group'] ?? ''
          )
            .split(/\s+/)
            .filter(Boolean);
          return (
            <Row
              key={gap.id}
              id="gapMatch.gapWords"
              label={editorT('page.props.gap.gapWords', { n: gi + 1 })}
            >
              {() => (
                <ul className="qe-checklist">
                  {data.words.map((w, wi) => (
                    <li key={w.id}>
                      <label className="qe-check">
                        <input
                          type="checkbox"
                          className="qe-checkbox"
                          data-control-id="gapMatch.gapWords"
                          data-gap-id={gap.id}
                          checked={group.includes(w.id)}
                          onChange={(e) => {
                            // In the order of the words, whatever the order of the clicks
                            const next = data.words
                              .map((x) => x.id)
                              .filter((x) => (x === w.id ? e.target.checked : group.includes(x)));
                            runOp(
                              editor,
                              gapMatch.setPartAttr(
                                editor.view.state,
                                gap.pos,
                                'gap',
                                'match-group',
                                next.length > 0 ? next.join(' ') : null,
                              ),
                            );
                          }}
                        />
                        <span>{wordName(w.node, wi)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </Row>
          );
        })}
        <AnswerName value={attrs['response-identifier'] ?? ''} />
        <MessageRows
          few="gapMatch.messageFew"
          many="gapMatch.messageMany"
          values={{
            few: attrs['data-min-selections-message'] ?? '',
            many: attrs['data-max-selections-message'] ?? '',
          }}
          labels={{
            few: editorT('page.props.pairs.messageFew'),
            many: editorT('page.props.pairs.messageMany'),
          }}
          onChange={(name, v) => {
            set(name, v === '' ? null : v);
          }}
        />
      </Slot>
    </>
  );
}

/** Drag words into gaps in the fixed sections; which gaps must be filled is How students answer. */
export const gapMatchSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(GapMatchProperties, { ctx }, ['answer', 'correct', 'more']);
