import { graphic, maxChoices, withAttr } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { XmlAttributes } from '../attributes/SharedAttributes';
import { Row, TextRow } from '../propsParts';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import {
  LookSection,
  MoreSection,
  PictureSection,
  useChosenName,
  useGraphic,
} from './graphicShared';

const OBJECT = 'qti-position-object-interaction';

/** The store of position object: one row per object, kept in the editor state (graphic/positionObject.ts). */
const store: graphic.GraphicStore = {
  read: (c) => graphic.readPositionModel(c.xml, c.state),
  write: (c, next) => {
    const { xml, state } = graphic.splitPositionModel(next);
    return { xml, key: [], state: { ...c.state, ...state } };
  },
};

const number = (value: string): number => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};

const objectsOf = (xml: XmlElement): XmlElement[] =>
  xml.children.filter((c): c is XmlElement => c.kind === 'element' && c.name === OBJECT);

/** The stage with the object `rid` replaced. */
const withObject = (
  xml: XmlElement,
  rid: string,
  fn: (o: XmlElement) => XmlElement,
): XmlElement => ({
  ...xml,
  children: xml.children.map((c) =>
    c.kind === 'element' && c.name === OBJECT && c.attributes['response-identifier'] === rid
      ? fn(c)
      : c,
  ),
});

/** Properties of Position object (grafisch.md 4.3, 7.7): the chosen object, its place and tolerance, the picture. */
export function PositionProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const g = useGraphic(ctx, 'qti-hotspot-choice', 'listed', { store });
  const { xml } = ctx;
  const row = g.row;
  const object = row
    ? objectsOf(xml).find((o) => o.attributes['response-identifier'] === row.id)
    : undefined;
  const circle = row?.placed && row.area.shape === 'circle' ? row.area : null;
  const centre = circle?.points[0] ?? null;
  const tol = circle?.r ?? 60;
  const apply = (next: XmlElement) => {
    ctx.apply({ xml: next, step: true });
  };
  const place = (x: number, y: number, r: number) => {
    if (!row) return;
    const area = graphic.circleArea({ x, y }, Math.max(1, r));
    g.commit(graphic.setArea(g.model, row.id, area, g.order));
  };
  const max = object ? maxChoices(object) : 1;
  const min = Number.parseInt(object?.attributes['min-choices'] ?? '0', 10) || 0;
  const pick = max === 1 ? 'once' : max === 0 ? 'any' : 'upto';
  const set = (name: string, value: string | null) => {
    if (row) apply(withObject(xml, row.id, (o) => withAttr(o, name, value)));
  };
  const centrePoint = object?.attributes['center-point'];
  const hold = graphic.parsePoint(centrePoint) ?? { x: 0, y: 0 };
  const img = object?.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'img',
  );
  const setImg = (name: string, value: string) => {
    if (!row) return;
    apply(
      withObject(xml, row.id, (o) => ({
        ...o,
        children: o.children.map((c) =>
          c.kind === 'element' && c.name === 'img'
            ? withAttr(
                withAttr(c, name, value),
                'data-qte-needs-description',
                name === 'alt' && value.trim() === '' ? 'true' : null,
              )
            : c,
        ),
      })),
    );
  };
  return (
    <>
      <Slot id="part">
        {row && object ? (
          <>
            <Row id="graphic.position.pick" label={editorT('editor.graphic.pprops.place')}>
              {(f) => (
                <select
                  {...f}
                  className="qe-input"
                  value={pick}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'once') {
                      set('max-choices', '1');
                      return;
                    }
                    set('max-choices', v === 'any' ? '0' : String(Math.max(2, max)));
                  }}
                >
                  <option value="once">{editorT('editor.graphic.pprops.once')}</option>
                  <option value="upto">{editorT('editor.graphic.pprops.upTo')}</option>
                  <option value="any">{editorT('editor.graphic.pprops.any')}</option>
                </select>
              )}
            </Row>
            {pick === 'upto' ? (
              <>
                <Row id="graphic.position.maxChoices" label={editorT('page.props.choice.atMost')}>
                  {(f) => (
                    <input
                      {...f}
                      type="number"
                      min={1}
                      className="qe-input"
                      value={max}
                      onChange={(e) => {
                        set('max-choices', String(Math.max(1, number(e.target.value))));
                      }}
                    />
                  )}
                </Row>
                <Row id="graphic.position.minChoices" label={editorT('page.props.choice.atLeast')}>
                  {(f) => (
                    <input
                      {...f}
                      type="number"
                      min={0}
                      className="qe-input"
                      value={min}
                      onChange={(e) => {
                        const v = number(e.target.value);
                        set('min-choices', v > 0 ? String(v) : null);
                      }}
                    />
                  )}
                </Row>
              </>
            ) : (
              <Row id="graphic.position.required" label={editorT('editor.graphic.props.required')}>
                {(f) => (
                  <input
                    {...f}
                    type="checkbox"
                    className="qe-checkbox"
                    checked={min >= 1}
                    onChange={(e) => {
                      // POS-01: 0 is never written; an answer is required means 1.
                      set('min-choices', e.target.checked ? '1' : null);
                    }}
                  />
                )}
              </Row>
            )}
            <Row id="graphic.position.placeX" label={editorT('editor.graphic.pprops.placeX')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={0}
                  className="qe-input"
                  value={centre?.x ?? ''}
                  onChange={(e) => {
                    place(number(e.target.value), centre?.y ?? 0, tol);
                  }}
                />
              )}
            </Row>
            <Row id="graphic.position.placeY" label={editorT('editor.graphic.pprops.placeY')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={0}
                  className="qe-input"
                  value={centre?.y ?? ''}
                  onChange={(e) => {
                    place(centre?.x ?? 0, number(e.target.value), tol);
                  }}
                />
              )}
            </Row>
            <Row id="graphic.position.tolerance" label={editorT('editor.graphic.pprops.tolerance')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={1}
                  className="qe-input"
                  value={tol}
                  onChange={(e) => {
                    place(centre?.x ?? 0, centre?.y ?? 0, number(e.target.value));
                  }}
                />
              )}
            </Row>
            <Row id="graphic.position.holding" label={editorT('editor.graphic.pprops.holding')}>
              {(f) => (
                <select
                  {...f}
                  className="qe-input"
                  value={centrePoint === undefined ? 'middle' : 'at'}
                  onChange={(e) => {
                    set('center-point', e.target.value === 'middle' ? null : '0 0');
                  }}
                >
                  <option value="middle">{editorT('editor.graphic.pprops.holdMiddle')}</option>
                  <option value="at">{editorT('editor.graphic.pprops.holdAt')}</option>
                </select>
              )}
            </Row>
            {centrePoint === undefined ? null : (
              <>
                <Row id="graphic.position.holdX" label={editorT('editor.graphic.pprops.holdX')}>
                  {(f) => (
                    <input
                      {...f}
                      type="number"
                      min={0}
                      className="qe-input"
                      value={hold.x}
                      onChange={(e) => {
                        set('center-point', `${String(number(e.target.value))} ${String(hold.y)}`);
                      }}
                    />
                  )}
                </Row>
                <Row id="graphic.position.holdY" label={editorT('editor.graphic.pprops.holdY')}>
                  {(f) => (
                    <input
                      {...f}
                      type="number"
                      min={0}
                      className="qe-input"
                      value={hold.y}
                      onChange={(e) => {
                        set('center-point', `${String(hold.x)} ${String(number(e.target.value))}`);
                      }}
                    />
                  )}
                </Row>
              </>
            )}
            <TextRow
              id="graphic.position.objectSrc"
              label={editorT('editor.graphic.pprops.objectSrc')}
              value={img?.attributes['src'] ?? ''}
              onChange={(v) => {
                setImg('src', v);
              }}
            />
            <TextRow
              id="graphic.position.objectAlt"
              label={editorT('editor.graphic.pprops.objectAlt')}
              value={img?.attributes['alt'] ?? ''}
              onChange={(v) => {
                setImg('alt', v);
              }}
            />
          </>
        ) : (
          <p className="qe-empty">{editorT('editor.graphic.pprops.noObject')}</p>
        )}
      </Slot>
      <Slot id="part">
        {row && object ? (
          <XmlAttributes
            key={row.id}
            element={object}
            apply={(next) => {
              apply(withObject(xml, row.id, () => next));
            }}
          />
        ) : null}
      </Slot>
      <PictureSection g={g} />
      <LookSection g={g} />
      <MoreSection g={g} messages={false} />
    </>
  );
}

/** Position object in the fixed sections: the chosen object, with its place, is Selected part. */
export const positionSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(PositionProperties, { ctx }, ['general', 'part', 'look', 'more'], {
    usePartTitle: () => useChosenName(ctx, 'qti-hotspot-choice', 'listed', { store }, 'object'),
  });
