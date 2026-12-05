import { choicesOf, orderKeyFor, setPick, setShuffle, textOf, withAttr } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row } from '../propsParts';
import { AnswerVisibility } from '../template/AnswerVisibility'; // ---- 6 template ----
import type { InteractionPropsContext } from '.';

const identifier = (el: { attributes: Record<string, string | undefined> }) =>
  el.attributes['identifier'] ?? '';

/** Properties of Multiple choice and Put in order (interacties.md 2.1 and 2.2). */
export function ChoiceProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const { xml, key, apply } = ctx;
  const order = xml.name === 'qti-order-interaction';
  const max = Number.parseInt(xml.attributes['max-choices'] ?? (order ? '0' : '1'), 10) || 0;
  const min = Number.parseInt(xml.attributes['min-choices'] ?? '0', 10) || 0;
  const rows = choicesOf(xml);
  const shuffle = xml.attributes['shuffle'] === 'true';
  const pick = order
    ? max === 0
      ? 'all'
      : 'some'
    : max === 1
      ? 'one'
      : max === 0
        ? 'any'
        : 'upto';
  const setMax = (next: number, lowest?: number) => {
    // Put in order, all answers: neither `min-choices` nor `max-choices` is written.
    if (order && next === 0) {
      const all = withAttr(withAttr(xml, 'max-choices', null), 'min-choices', null);
      apply({ xml: all, key: orderKeyFor(all, key), step: true });
      return;
    }
    const picked = setPick(xml, next, lowest);
    apply({ xml: picked, ...(order ? { key: orderKeyFor(picked, key) } : {}), step: true });
  };
  return (
    <>
      <PropertySection title={editorT('page.props.choice.howAnswer')} count={3}>
        <Row
          id={order ? 'order.pick' : 'choice.pick'}
          label={editorT(order ? 'page.props.order.students' : 'page.props.choice.pick')}
        >
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={pick}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'one') setMax(1);
                else if (v === 'any' || v === 'all') setMax(0, 0);
                else setMax(Math.max(2, max, key.length));
              }}
            >
              {order ? (
                <>
                  <option value="all">{editorT('page.props.order.all')}</option>
                  <option value="some">{editorT('page.props.order.some')}</option>
                </>
              ) : (
                <>
                  <option value="one">{editorT('page.props.choice.pickOne')}</option>
                  <option value="upto">{editorT('page.props.choice.pickUpTo')}</option>
                  <option value="any">{editorT('page.props.choice.pickAny')}</option>
                </>
              )}
            </select>
          )}
        </Row>
        {pick === 'upto' || pick === 'some' ? (
          <>
            <Row
              id={order ? 'order.maxChoices' : 'choice.maxChoices'}
              label={editorT('page.props.choice.atMost')}
            >
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={1}
                  className="qe-input"
                  value={max}
                  onChange={(e) => {
                    setMax(Math.max(1, Number.parseInt(e.target.value || '1', 10)));
                  }}
                />
              )}
            </Row>
            <Row
              id={order ? 'order.minChoices' : 'choice.minChoices'}
              label={editorT('page.props.choice.atLeast')}
            >
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={0}
                  className="qe-input"
                  value={min}
                  onChange={(e) => {
                    apply({
                      xml: setPick(
                        xml,
                        max,
                        Math.max(0, Number.parseInt(e.target.value || '0', 10)),
                      ),
                      step: true,
                    });
                  }}
                />
              )}
            </Row>
          </>
        ) : null}
        <Row
          id={order ? 'order.shuffle' : 'choice.shuffle'}
          label={editorT('page.props.choice.shuffle')}
        >
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={shuffle}
              onChange={(e) => {
                apply({ xml: setShuffle(xml, e.target.checked), step: true });
              }}
            />
          )}
        </Row>
      </PropertySection>
      {order ? null : (
        <PropertySection title={editorT('page.props.choice.correct')} count={rows.length}>
          <Row id="choice.correct" label={editorT('page.props.choice.correctHelp')}>
            {() => (
              <ul className="qe-checklist">
                {rows.map((c, i) => {
                  const id = identifier(c);
                  const text = textOf(c).trim();
                  return (
                    <li key={id}>
                      <label className="qe-check">
                        <input
                          type="checkbox"
                          className="qe-checkbox"
                          data-control-id="choice.correct"
                          checked={key.includes(id)}
                          onChange={(e) => {
                            const wanted = e.target.checked;
                            apply({
                              key: wanted ? [...key, id] : key.filter((k) => k !== id),
                              step: true,
                            });
                          }}
                        />
                        <span>
                          {String.fromCharCode(65 + i)}.{' '}
                          {text || editorT('page.props.choice.empty')}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
          </Row>
        </PropertySection>
      )}
      {order ? null : <AnswerVisibility ctx={ctx} />}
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
