import { graphic, maxChoices, setPick, withAttr } from '@qti3-editor/editor';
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
  useChosenName,
  useGraphic,
} from './graphicShared';

const POINT = 'data-qte-point';

/** The store of select point: its areas live in the editor state (graphic/selectPoint.ts). */
const store: graphic.GraphicStore = {
  read: (c) => graphic.readPointModel(c.xml, c.state),
  write: (_c, next) => {
    const { xml, key, state } = graphic.splitModel(next);
    return { xml, key, state };
  },
};

const number = (value: string): number => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};

/** Properties of Select point (grafisch.md 4.3, kaart.md): How students click, the correct point, the area, the picture. */
export function SelectPointProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const g = useGraphic(ctx, 'qti-hotspot-choice', 'listed', { store });
  const { xml, state } = ctx;
  const max = maxChoices(xml);
  const min = Number.parseInt(xml.attributes['min-choices'] ?? '0', 10) || 0;
  const pick = max === 1 ? 'one' : max === 0 ? 'any' : 'upto';
  // The key (the points of the first k rows) follows `max-choices`: write it through the store.
  const setXml = (next: typeof xml) => {
    g.commit(store.read({ xml: next, state, key: ctx.key }));
  };
  const row = g.row;
  const point = row ? graphic.parsePoint(row.el.attributes[POINT]) : null;
  const outside =
    row !== null &&
    point !== null &&
    row.placed &&
    row.area.shape !== 'default' &&
    !graphic.hit(row.area, point.x, point.y);
  const setPoint = (p: graphic.Pt | null) => {
    if (!row) return;
    const rows = g.model.rows.map((r) =>
      r.id === row.id ? { ...r, el: graphic.withPoint(r.el, p) } : r,
    );
    g.commit(graphic.readModel(graphic.writeModel({ ...g.model, rows }, g.order), g.model.choice));
  };
  return (
    <>
      <Slot id="answer">
        <Row id="graphic.selectPoint.pick" label={editorT('editor.graphic.pprops.click')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={pick}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'one') setXml(setPick(xml, 1, 0));
                else if (v === 'any') setXml(setPick(xml, 0, 0));
                else setXml(setPick(xml, Math.max(2, max, ctx.key.length)));
              }}
            >
              <option value="one">{editorT('editor.graphic.pprops.one')}</option>
              <option value="upto">{editorT('editor.graphic.pprops.upTo')}</option>
              <option value="any">{editorT('editor.graphic.pprops.any')}</option>
            </select>
          )}
        </Row>
        {pick === 'upto' ? (
          <>
            <Row id="graphic.selectPoint.maxChoices" label={editorT('page.props.choice.atMost')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={1}
                  className="qe-input"
                  value={max}
                  onChange={(e) => {
                    setXml(setPick(xml, Math.max(1, number(e.target.value))));
                  }}
                />
              )}
            </Row>
            <Row id="graphic.selectPoint.minChoices" label={editorT('page.props.choice.atLeast')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={0}
                  className="qe-input"
                  value={min}
                  onChange={(e) => {
                    setXml(setPick(xml, max, number(e.target.value)));
                  }}
                />
              )}
            </Row>
          </>
        ) : (
          <Row id="graphic.selectPoint.required" label={editorT('editor.graphic.props.required')}>
            {(f) => (
              <input
                {...f}
                type="checkbox"
                className="qe-checkbox"
                checked={min >= 1}
                onChange={(e) => {
                  // MINMAX: 0 is never written; an answer is required means 1.
                  setXml(withAttr(xml, 'min-choices', e.target.checked ? '1' : null));
                }}
              />
            )}
          </Row>
        )}
      </Slot>
      <Slot id="correct">
        {row ? (
          <>
            {point ? null : <p className="qe-hint">{editorT('editor.graphic.pprops.noPoint')}</p>}
            <Row id="graphic.selectPoint.pointX" label={editorT('editor.graphic.pprops.pointX')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={0}
                  className="qe-input"
                  value={point?.x ?? ''}
                  onChange={(e) => {
                    setPoint({ x: number(e.target.value), y: point?.y ?? 0 });
                  }}
                />
              )}
            </Row>
            <Row id="graphic.selectPoint.pointY" label={editorT('editor.graphic.pprops.pointY')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={0}
                  className="qe-input"
                  value={point?.y ?? ''}
                  onChange={(e) => {
                    setPoint({ x: point?.x ?? 0, y: number(e.target.value) });
                  }}
                />
              )}
            </Row>
            {outside ? (
              <>
                <p className="qe-hint" role="alert">
                  {editorT('editor.graphic.pprops.outside')}
                </p>
                <button
                  type="button"
                  className="qe-btn"
                  data-control-id="graphic.selectPoint.moveInside"
                  onClick={() => {
                    setPoint(graphic.interior(row.area, g.model.image));
                    ctx.sel.editor.announce(editorT('editor.graphic.pprops.pointMoved'));
                  }}
                >
                  {editorT('editor.graphic.pprops.moveInside')}
                </button>
              </>
            ) : null}
          </>
        ) : (
          <p className="qe-empty">{editorT('editor.graphic.pprops.noRow')}</p>
        )}
      </Slot>
      <AreaSection g={g} />
      <PictureSection g={g} />
      <LookSection g={g} />
      <MoreSection g={g} />
    </>
  );
}

/** Select point in the fixed sections. */
export const selectPointSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(
    SelectPointProperties,
    { ctx },
    ['general', 'answer', 'correct', 'part', 'look', 'more'],
    { usePartTitle: () => useChosenName(ctx, 'qti-hotspot-choice', 'listed', { store }) },
  );
