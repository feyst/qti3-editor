import { graphic, maxChoices, withAttr } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { XmlAttributes } from '../attributes/SharedAttributes';
import { Row, TextRow } from '../propsParts';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import { MoreSection, PictureSection, useChosenName, useGraphic } from './graphicShared';
import { ScoringChoice } from './ScoringChoice';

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

const OBJECT_SIDE = 120;

/**
 * The object `rid` as a question of its own (K5): its element, and its way of scoring and points,
 * kept per object in the state of the stage. Properties scores it with the shared ScoringChoice.
 */
function objectContext(
  ctx: InteractionPropsContext,
  object: XmlElement,
  rid: string,
): InteractionPropsContext {
  return {
    ...ctx,
    xml: object,
    key: [],
    state: graphic.objectScoringOf(ctx.state, rid),
    apply: (change) => {
      const { state, ...rest } = change;
      ctx.apply({
        ...rest,
        ...(state ? { state: graphic.withObjectScoring(ctx.state, rid, state) } : {}),
      });
    },
  };
}

/** The size of a chosen picture, scaled down to at most OBJECT_SIDE; null when it cannot be read. */
async function naturalSize(file: File): Promise<{ width: string; height: string } | null> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => {
        resolve();
      };
      image.onerror = () => {
        reject(new Error('picture'));
      };
      image.src = url;
    });
    const { naturalWidth: w, naturalHeight: h } = image;
    if (w < 1 || h < 1) return null;
    const k = Math.min(1, OBJECT_SIDE / Math.max(w, h));
    return {
      width: String(Math.max(1, Math.round(w * k))),
      height: String(Math.max(1, Math.round(h * k))),
    };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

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
  const setImg = (name: string, value: string, extra: Record<string, string> = {}) => {
    if (!row) return;
    apply(
      withObject(xml, row.id, (o) => ({
        ...o,
        children: o.children.map((c) => {
          if (c.kind !== 'element' || c.name !== 'img') return c;
          let next = withAttr(
            withAttr(c, name, value),
            'data-qte-needs-description',
            name === 'alt' && value.trim() === '' ? 'true' : null,
          );
          for (const [k, v] of Object.entries(extra)) next = withAttr(next, k, v);
          return next;
        }),
      })),
    );
  };
  // "Choose file…" for the object's picture, like Add object… (doorloop grafisch 2026-12-24, H2):
  // the file goes into the package and the object takes its proportions, at most OBJECT_SIDE wide or high.
  const { controller } = useShell();
  const docId = useShellState((st) => st.activeId);
  const picker = useRef<HTMLInputElement>(null);
  const choose = async (file: File | undefined) => {
    if (!file || !docId) return;
    const size = await naturalSize(file);
    const href = await controller.addMedia(docId, file);
    setImg('src', href, size ?? {});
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
            <p>
              <button
                type="button"
                className="qe-btn"
                data-control-id="graphic.position.objectFile"
                onClick={() => picker.current?.click()}
              >
                {editorT('editor.graphic.dialog.chooseFile')}
              </button>
              <input
                ref={picker}
                type="file"
                accept="image/*"
                hidden
                tabIndex={-1}
                aria-hidden="true"
                data-ix="position-object-file"
                onChange={(e) => {
                  void choose(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </p>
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
      <Slot id="correct">
        {row && object ? <ScoringChoice ctx={objectContext(ctx, object, row.id)} /> : null}
        {row && object ? null : (
          <p className="qe-hint">{editorT('editor.graphic.pprops.closeEnough')}</p>
        )}
        <p className="qe-hint" data-hint="position.total">
          {editorT('editor.graphic.position.total', {
            points: graphic.stagePoints(xml, ctx.state),
            count: objectsOf(xml).length,
          })}
        </p>
      </Slot>
      <PictureSection g={g} />
      <MoreSection g={g} messages={false} />
    </>
  );
}

/** Position object in the fixed sections: the chosen object, with its place, is Selected part. */
export const positionSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(PositionProperties, { ctx }, ['general', 'correct', 'part', 'look', 'more'], {
    usePartTitle: () => useChosenName(ctx, 'qti-hotspot-choice', 'listed', { store }, 'object'),
  });
