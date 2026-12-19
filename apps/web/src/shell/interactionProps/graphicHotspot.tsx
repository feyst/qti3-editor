import { maxChoices, setPick, withAttr } from '@qti3-editor/editor';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row } from '../propsParts';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import {
  AreaSection,
  LookSection,
  MoreSection,
  PictureSection,
  ReadingOrderSection,
  useChosenName,
  useGraphic,
} from './graphicShared';

/** Properties of Hotspot (grafisch.md 4.3, kaart.md): How students click, Correct, the area, the picture, Look. */
export function HotspotProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const g = useGraphic(ctx, 'qti-hotspot-choice');
  const { xml, key, apply } = ctx;
  const max = maxChoices(xml);
  const min = Number.parseInt(xml.attributes['min-choices'] ?? '0', 10) || 0;
  const pick = max === 1 ? 'one' : max === 0 ? 'any' : 'upto';
  const setMax = (next: number, lowest?: number) => {
    apply({ xml: setPick(xml, next, lowest), step: true });
  };
  return (
    <>
      <Slot id="answer">
        <Row id="graphic.hotspot.pick" label={editorT('editor.graphic.props.click')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={pick}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'one') setMax(1, 0);
                else if (v === 'any') setMax(0, 0);
                else setMax(Math.max(2, max, key.length));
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
            <Row id="graphic.hotspot.maxChoices" label={editorT('page.props.choice.atMost')}>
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
            <Row id="graphic.hotspot.minChoices" label={editorT('page.props.choice.atLeast')}>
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
        ) : (
          <Row id="graphic.hotspot.required" label={editorT('editor.graphic.props.required')}>
            {(f) => (
              <input
                {...f}
                type="checkbox"
                className="qe-checkbox"
                checked={min >= 1}
                onChange={(e) => {
                  // POS-01/MINMAX: 0 is never written; an answer is required means 1.
                  apply({
                    xml: withAttr(xml, 'min-choices', e.target.checked ? '1' : null),
                    step: true,
                  });
                }}
              />
            )}
          </Row>
        )}
      </Slot>
      <Slot id="correct">
        <Row id="graphic.hotspot.correct" label={editorT('editor.graphic.props.correctHelp')}>
          {() => (
            <ul className="qe-checklist">
              {g.model.rows.map((row, i) => (
                <li key={row.id}>
                  <label className="qe-check">
                    <input
                      type="checkbox"
                      className="qe-checkbox"
                      data-control-id="graphic.hotspot.correct"
                      disabled={!row.placed}
                      checked={key.includes(row.id)}
                      onChange={(e) => {
                        apply({
                          key: e.target.checked
                            ? [...key, row.id]
                            : key.filter((k) => k !== row.id),
                          step: true,
                        });
                      }}
                    />
                    <span>
                      {i + 1}. {row.name.trim() || editorT('editor.graphic.props.empty')}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </Row>
      </Slot>
      <AreaSection g={g} />
      <PictureSection g={g} />
      <LookSection g={g} />
      <MoreSection g={g} />
    </>
  );
}

/** Accessibility tab of Hotspot: reading order and the count of described areas. */
export function HotspotAccessibility({ ctx }: { ctx: InteractionPropsContext }) {
  const g = useGraphic(ctx, 'qti-hotspot-choice');
  return <ReadingOrderSection g={g} />;
}

/** Hotspot in the fixed sections; the picture is General, the chosen area Selected part. */
export const hotspotSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(HotspotProperties, { ctx }, ['general', 'answer', 'correct', 'part', 'look', 'more'], {
    usePartTitle: () => useChosenName(ctx, 'qti-hotspot-choice'),
  });
