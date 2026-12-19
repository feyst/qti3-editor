import { hottext, atomsOfType } from '@qti3-editor/editor';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { MessageRows, Row } from '../propsParts';
import { runOp, toggleToken } from './textKinds';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';

/** Properties of Select words in a text (interacties.md 2.7). */
export function HottextProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { sel, key } = ctx;
  const { editor, node, pos } = sel;
  const attrs = (node.attrs['xmlAttrs'] as Record<string, string> | undefined) ?? {};
  const words = atomsOfType({ pos, node }, 'hottext');
  const max = Number.parseInt(attrs['max-choices'] ?? '1', 10) || 0;
  const min = Number.parseInt(attrs['min-choices'] ?? '0', 10) || 0;
  const pick = max === 1 ? 'one' : max === 0 ? 'any' : 'upto';
  const set = (name: string, value: string | null) => {
    runOp(editor, hottext.setIxAttr(editor.view.state, pos, name, value));
  };
  const classes = attrs['class'];
  const hasToken = (t: string) => (classes ?? '').split(/\s+/).includes(t);
  return (
    <>
      <Slot id="answer">
        <Row id="hottext.pick" label={editorT('page.props.choice.pick')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={pick}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'one') set('max-choices', '1');
                else if (v === 'any') set('max-choices', '0');
                else set('max-choices', String(Math.max(2, max, key.length)));
              }}
            >
              <option value="one">{editorT('page.props.choice.pickOne')}</option>
              <option value="upto">{editorT('page.props.choice.pickUpTo')}</option>
              <option value="any">{editorT('page.props.choice.pickAny')}</option>
            </select>
          )}
        </Row>
        {pick === 'upto' ? (
          <>
            <Row id="hottext.maxChoices" label={editorT('page.props.choice.atMost')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={1}
                  className="qe-input"
                  value={max}
                  onChange={(e) => {
                    set(
                      'max-choices',
                      String(Math.max(1, Number.parseInt(e.target.value || '1', 10))),
                    );
                  }}
                />
              )}
            </Row>
            <Row id="hottext.minChoices" label={editorT('page.props.choice.atLeast')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={0}
                  className="qe-input"
                  value={min}
                  onChange={(e) => {
                    const n = Math.max(0, Number.parseInt(e.target.value || '0', 10));
                    if (n > max) set('max-choices', String(n));
                    set('min-choices', n > 0 ? String(n) : null);
                  }}
                />
              )}
            </Row>
          </>
        ) : null}
        <Row id="hottext.hideControls" label={editorT('page.props.hottext.hideControls')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={hasToken('qti-input-control-hidden')}
              onChange={(e) => {
                set('class', toggleToken(classes, 'qti-input-control-hidden', e.target.checked));
              }}
            />
          )}
        </Row>
        <Row id="hottext.unselectedHidden" label={editorT('page.props.hottext.unselectedHidden')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={hasToken('qti-unselected-hidden')}
              onChange={(e) => {
                set('class', toggleToken(classes, 'qti-unselected-hidden', e.target.checked));
              }}
            />
          )}
        </Row>
      </Slot>
      <Slot id="correct">
        <Row id="hottext.correct" label={editorT('page.props.choice.correctHelp')}>
          {() => (
            <ul className="qe-checklist">
              {words.map((w) => {
                const text = (w.node.attrs['content'] as { kind: string; value?: string }[])
                  .map((c) => c.value ?? '')
                  .join('');
                return (
                  <li key={w.id}>
                    <label className="qe-check">
                      <input
                        type="checkbox"
                        className="qe-checkbox"
                        data-control-id="hottext.correct"
                        checked={key.includes(w.id)}
                        onChange={(e) => {
                          runOp(
                            editor,
                            hottext.setKey(
                              editor.view.state,
                              pos,
                              e.target.checked ? [...key, w.id] : key.filter((k) => k !== w.id),
                            ),
                          );
                        }}
                      />
                      <span>{text || editorT('page.props.choice.empty')}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </Row>
      </Slot>
      <Slot id="more">
        <p className="qe-hint">
          {editorT('page.props.choice.answerName')}: {attrs['response-identifier'] ?? ''}
        </p>
        <MessageRows
          few="hottext.messageFew"
          many="hottext.messageMany"
          values={{
            few: attrs['data-min-selections-message'] ?? '',
            many: attrs['data-max-selections-message'] ?? '',
          }}
          labels={{
            few: editorT('page.props.choice.messageFew'),
            many: editorT('page.props.choice.messageMany'),
          }}
          onChange={(name, v) => {
            set(name, v === '' ? null : v);
          }}
        />
      </Slot>
    </>
  );
}

/** Select words in the fixed sections. */
export const hottextSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(HottextProperties, { ctx }, ['answer', 'correct', 'more']);
