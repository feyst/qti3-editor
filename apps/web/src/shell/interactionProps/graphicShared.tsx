import { graphic, type EditChange, withAttr } from '@qti3-editor/editor';
import { ItemsHead } from './ItemsHead';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { useState, useSyncExternalStore } from 'react';
import { useShell, useShellState } from '../context';
import { editorT } from '../editorTexts';
import { CommitTextRow, Row, TextRow } from '../propsParts';
import { AddButton, DeleteButton, List, ListRow } from '../panel/lists';
import { Slot } from '../panel/slots';
import type { InteractionPropsContext } from '.';
import { AnswerName } from './AnswerName';

type Area = graphic.Area;
type Shape = graphic.Shape;

/**
 * Properties parts that every graphic kind shares (grafisch.md 4.3 and kaart.md): This picture,
 * This area (the chosen row on the page, with exact coordinates), Look, Reading order. A kind
 * composes them with its own How students answer / Correct answer sections.
 */

export interface GraphicProps {
  ctx: InteractionPropsContext;
  choice: graphic.ChoiceName;
  model: graphic.GraphicModel;
  order: graphic.OrderMode;
  /** The chosen row of the page, if any. */
  row: graphic.AreaRow | null;
  /** Writes a changed model (one transaction); `extra` adds key and editor state. */
  commit: (model: graphic.GraphicModel, extra?: EditChange) => void;
  /** Whole picture is not allowed (graphic gap match, HOT-01). */
  noWhole?: boolean;
  /** 3b point: rows have no name and are always pixels (select point, position object). */
  nameless?: boolean;
}

/** The model of the object and the chosen area, kept in step with the page. */
export function useGraphic(
  ctx: InteractionPropsContext,
  choice: graphic.ChoiceName,
  defaultOrder: graphic.OrderMode = 'listed',
  /** `keyOrder`: the rows are the key (graphic order) and are shown in the order of the key. */
  options: {
    noWhole?: boolean;
    keyOrder?: boolean;
    /** 3b point: the rows live in the editor state (select point, position object). */
    store?: graphic.GraphicStore;
  } = {},
): GraphicProps {
  const { editor, pos } = ctx.sel;
  const frame = editor.view.nodeDOM(pos);
  const chosen = useSyncExternalStore(graphic.subscribeSelectedArea, () =>
    graphic.selectedArea(frame instanceof Element ? frame : null),
  );
  const custom = ctx.state['customOrder'];
  const model = options.store
    ? options.store.read(ctx)
    : graphic.readModel(
        ctx.xml,
        choice,
        options.keyOrder
          ? { key: ctx.key, ...(Array.isArray(custom) ? { customOrder: custom as string[] } : {}) }
          : {},
      );
  const order = graphic.orderOf(ctx.state, defaultOrder);
  const row = model.rows.find((r) => r.id === chosen) ?? null;
  return {
    ctx,
    choice,
    model,
    order,
    row,
    ...(options.noWhole ? { noWhole: true } : {}),
    ...(options.store ? { nameless: true } : {}),
    commit: (next, extra = {}) => {
      const { store } = options;
      if (store) {
        const base = store.write(ctx, next, model);
        ctx.apply({
          ...base,
          step: true,
          ...extra,
          ...(base.state || extra.state ? { state: { ...base.state, ...extra.state } } : {}),
        });
        return;
      }
      ctx.apply({ xml: next.xml, step: true, ...extra });
    },
  };
}

/**
 * The name of the area (or object) chosen on the picture, for the head of Selected part: its
 * label, else "Area 2"; `null` when none is chosen. A hook: it follows the choice on the page.
 */
export function useChosenName(
  ctx: InteractionPropsContext,
  choice: graphic.ChoiceName,
  defaultOrder: graphic.OrderMode = 'listed',
  options: Parameters<typeof useGraphic>[3] = {},
  unit: 'area' | 'object' = 'area',
): string | null {
  const { row, model } = useGraphic(ctx, choice, defaultOrder, options);
  if (!row) return null;
  const n = model.rows.indexOf(row) + 1;
  return (
    row.name.trim() || editorT(unit === 'object' ? 'props.part.object' : 'props.part.area', { n })
  );
}

const int = (value: string): number => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};

const SHAPE_KEYS: Record<Shape, string> = {
  rect: 'editor.graphic.shape.name.rect',
  circle: 'editor.graphic.shape.name.circle',
  poly: 'editor.graphic.shape.name.poly',
  ellipse: 'editor.graphic.shape.name.ellipse',
  default: 'editor.graphic.shape.name.default',
};

function NumberRow({
  id,
  label,
  value,
  onChange,
  min = 0,
}: {
  id: Parameters<typeof Row>[0]['id'];
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
}) {
  return (
    <Row id={id} label={label}>
      {(f) => (
        <input
          {...f}
          type="number"
          min={min}
          className="qe-input"
          value={value}
          onChange={(e) => {
            onChange(int(e.target.value));
          }}
        />
      )}
    </Row>
  );
}

/** This area: name, shape, unit, exact coordinates, show only when. */
export function AreaSection({ g }: { g: GraphicProps }) {
  const { row, model, order, commit } = g;
  const { editor: pageEditor } = g.ctx.sel;
  // Selected part is left out without a chosen area (properties-opbouw.md section 2).
  if (!row) return null;
  const { area } = row;
  const set = (next: Area, announce?: string) => {
    commit(graphic.setArea(model, row.id, next, order), announce ? { announce } : {});
  };
  const point = (i: number) => area.points[i] ?? { x: 0, y: 0 };
  const hide = row.el.attributes['template-identifier'];
  const when =
    hide === undefined ? 'always' : row.el.attributes['show-hide'] === 'hide' ? 'hide' : 'show';
  return (
    <Slot id="part">
      {g.nameless ? null : (
        <TextRow
          id="graphic.area.name"
          label={editorT('editor.graphic.props.name')}
          value={row.name}
          onChange={(v) => {
            commit(graphic.setName(model, row.id, v, order), { step: false });
          }}
        />
      )}
      <Row id="graphic.area.shape" label={editorT('editor.graphic.props.shape')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={area.shape}
            onChange={(e) => {
              const result = graphic.setShape(
                model,
                row.id,
                e.target.value as Shape,
                order,
                g.noWhole === true,
              );
              if (result.reasonKey) {
                pageEditor.announce(editorT(result.reasonKey));
                return;
              }
              commit(result.model);
            }}
          >
            {(Object.keys(SHAPE_KEYS) as Shape[]).map((s) => (
              <option key={s} value={s} disabled={s === 'default' && g.noWhole === true}>
                {editorT(SHAPE_KEYS[s])}
              </option>
            ))}
          </select>
        )}
      </Row>
      {area.shape === 'default' || g.nameless ? null : (
        <Row id="graphic.area.unit" label={editorT('editor.graphic.props.measured')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={area.unit}
              onChange={(e) => {
                const before = area;
                const next = graphic.setUnit(model, row.id, e.target.value as graphic.Unit, order);
                const after = next.rows.find((r) => r.id === row.id)?.area;
                const shifted = JSON.stringify(before.points) !== JSON.stringify(after?.points);
                commit(next, {
                  ...(shifted && e.target.value === 'pct'
                    ? { announce: editorT('editor.graphic.props.percentShift') }
                    : {}),
                });
              }}
            >
              <option value="px">{editorT('editor.graphic.props.pixels')}</option>
              <option value="pct">{editorT('editor.graphic.props.percent')}</option>
            </select>
          )}
        </Row>
      )}
      {area.shape === 'rect' ? (
        <>
          <NumberRow
            id="graphic.area.left"
            label={editorT('editor.graphic.props.left')}
            value={point(0).x}
            onChange={(x) => {
              set(graphic.rectArea({ x, y: point(0).y }, point(1), area.unit));
            }}
          />
          <NumberRow
            id="graphic.area.top"
            label={editorT('editor.graphic.props.top')}
            value={point(0).y}
            onChange={(y) => {
              set(graphic.rectArea({ x: point(0).x, y }, point(1), area.unit));
            }}
          />
          <NumberRow
            id="graphic.area.right"
            label={editorT('editor.graphic.props.right')}
            value={point(1).x}
            onChange={(x) => {
              set(graphic.rectArea(point(0), { x, y: point(1).y }, area.unit));
            }}
          />
          <NumberRow
            id="graphic.area.bottom"
            label={editorT('editor.graphic.props.bottom')}
            value={point(1).y}
            onChange={(y) => {
              set(graphic.rectArea(point(0), { x: point(1).x, y }, area.unit));
            }}
          />
        </>
      ) : null}
      {area.shape === 'circle' || area.shape === 'ellipse' ? (
        <>
          <NumberRow
            id="graphic.area.cx"
            label={editorT('editor.graphic.props.centreX')}
            value={point(0).x}
            onChange={(x) => {
              set({ ...area, points: [{ x, y: point(0).y }] });
            }}
          />
          <NumberRow
            id="graphic.area.cy"
            label={editorT('editor.graphic.props.centreY')}
            value={point(0).y}
            onChange={(y) => {
              set({ ...area, points: [{ x: point(0).x, y }] });
            }}
          />
        </>
      ) : null}
      {area.shape === 'circle' ? (
        <NumberRow
          id="graphic.area.r"
          label={editorT('editor.graphic.props.radius')}
          value={area.r ?? 0}
          min={1}
          onChange={(r) => {
            set({ ...area, r: Math.max(1, r) });
          }}
        />
      ) : null}
      {area.shape === 'ellipse' ? (
        <>
          <NumberRow
            id="graphic.area.rx"
            label={editorT('editor.graphic.props.halfWidth')}
            value={area.rx ?? 0}
            min={1}
            onChange={(rx) => {
              set({ ...area, rx: Math.max(1, rx) });
            }}
          />
          <NumberRow
            id="graphic.area.ry"
            label={editorT('editor.graphic.props.halfHeight')}
            value={area.ry ?? 0}
            min={1}
            onChange={(ry) => {
              set({ ...area, ry: Math.max(1, ry) });
            }}
          />
          <p className="qe-hint" role="note">
            {editorT('editor.graphic.props.ellipseOutdated')}
          </p>
        </>
      ) : null}
      {area.shape === 'poly' ? <PolyPoints area={area} set={set} /> : null}
      {g.nameless ? null : (
        <>
          <Row id="graphic.area.showWhen" label={editorT('editor.graphic.props.showOnlyWhen')}>
            {(f) => (
              <select
                {...f}
                className="qe-input"
                value={when}
                onChange={(e) => {
                  const v = e.target.value;
                  const next: XmlElement =
                    v === 'always'
                      ? withAttr(withAttr(row.el, 'template-identifier', null), 'show-hide', null)
                      : withAttr(
                          withAttr(row.el, 'template-identifier', hide ?? 'SHOW_EXTRA'),
                          'show-hide',
                          v,
                        );
                  commit(replaceElement(model, row.id, next, order));
                }}
              >
                <option value="always">{editorT('editor.graphic.props.alwaysShown')}</option>
                <option value="show">{editorT('editor.graphic.props.shownWhen')}</option>
                <option value="hide">{editorT('editor.graphic.props.hiddenWhen')}</option>
              </select>
            )}
          </Row>
          {when === 'always' ? null : (
            <TextRow
              id="graphic.area.variable"
              label={editorT('editor.graphic.props.variable')}
              value={hide ?? ''}
              onChange={(v) => {
                commit(
                  replaceElement(
                    model,
                    row.id,
                    withAttr(row.el, 'template-identifier', v === '' ? 'SHOW_EXTRA' : v),
                    order,
                  ),
                  { step: false },
                );
              }}
            />
          )}
        </>
      )}
    </Slot>
  );
}

/** A model whose row `id` has another element (other attributes), same geometry. */
function replaceElement(
  model: graphic.GraphicModel,
  id: string,
  el: XmlElement,
  order: graphic.OrderMode,
): graphic.GraphicModel {
  const rows = model.rows.map((r) => (r.id === id ? { ...r, el } : r));
  return graphic.readModel(graphic.writeModel({ ...model, rows }, order), model.choice);
}

function PolyPoints({ area, set }: { area: Area; set: (a: Area, announce?: string) => void }) {
  return (
    <Row id="graphic.area.points" label={editorT('editor.graphic.props.points')}>
      {() => (
        <List label={editorT('editor.graphic.props.points')}>
          <table className="qe-props-items">
            <ItemsHead
              named={false}
              trailing
              columns={[editorT('editor.graphic.props.colX'), editorT('editor.graphic.props.colY')]}
            />
            <tbody>
              {area.points.map((p, i) => (
                <ListRow as="tr" key={i}>
                  <td>
                    <input
                      type="number"
                      min={0}
                      className="qe-input"
                      aria-label={editorT('editor.graphic.props.pointX', { n: i + 1 })}
                      data-control-id="graphic.area.points"
                      value={p.x}
                      onChange={(e) => {
                        const points = area.points.map((q, j) =>
                          j === i ? { ...q, x: int(e.target.value) } : q,
                        );
                        set({ ...area, points });
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min={0}
                      className="qe-input"
                      aria-label={editorT('editor.graphic.props.pointY', { n: i + 1 })}
                      data-control-id="graphic.area.points"
                      value={p.y}
                      onChange={(e) => {
                        const points = area.points.map((q, j) =>
                          j === i ? { ...q, y: int(e.target.value) } : q,
                        );
                        set({ ...area, points });
                      }}
                    />
                  </td>
                  <td>
                    <DeleteButton
                      name={editorT('props.list.delete.point', { n: i + 1 })}
                      label={editorT('props.list.delete.point', { n: i + 1 })}
                      deleted={editorT('props.list.deleted.point', { n: i + 1 })}
                      controlId="graphic.area.pointRemove"
                      disabled={area.points.length <= 3}
                      onDelete={() => {
                        set({ ...area, points: area.points.filter((_, j) => j !== i) });
                      }}
                    />
                  </td>
                </ListRow>
              ))}
            </tbody>
          </table>
          <AddButton
            label={editorT('props.list.add.point')}
            added={editorT('props.list.added.point')}
            controlId="graphic.area.pointAdd"
            onAdd={() => {
              const last = area.points[area.points.length - 1];
              const first = area.points[0];
              if (!last || !first) return false;
              const points = [
                ...area.points,
                { x: Math.round((last.x + first.x) / 2), y: Math.round((last.y + first.y) / 2) },
              ];
              set({ ...area, points });
              return true;
            }}
          />
        </List>
      )}
    </Row>
  );
}

/** This picture: description (never empty), size with the scaling of 2.8, Change picture. */
export function PictureSection({ g }: { g: GraphicProps }) {
  const { model, commit, order } = g;
  const { image } = model;
  const { xml: interactionXml } = g.ctx;
  const { editor, pos } = g.ctx.sel;
  const { store } = useShell();
  const docId = useShellState((st) => st.activeId);
  const [keep, setKeep] = useState(true);
  const [scale, setScale] = useState(true);
  const ratio = image.width / image.height;
  const resize = (width: number, height: number) => {
    if (width < 1 || height < 1) return;
    const out = graphic.resizePicture(model, width, height, scale, [], order);
    commit(out.model, {
      announce: scale
        ? editorT('editor.graphic.props.scaled', {
            width,
            height,
            circles: out.circlesToPoly
              ? editorT('editor.graphic.props.circlesToPoly', { count: out.circlesToPoly })
              : '',
          })
        : editorT('editor.graphic.props.notScaled', {
            outside: out.outside
              ? editorT('editor.graphic.props.outside', { count: out.outside })
              : '',
          }),
    });
  };
  return (
    <Slot id="general">
      <TextRow
        id="graphic.picture.alt"
        label={editorT('editor.graphic.props.description')}
        value={image.alt}
        hint={editorT('editor.graphic.props.descriptionNeeded')}
        onChange={(v) => {
          // A picture students answer on is never left without a description (ALT-01).
          if (v.trim() === '') {
            editor.announce(editorT('editor.graphic.props.descriptionNeeded'));
            return;
          }
          commit(graphic.readModel(graphic.withImage(model.xml, { alt: v }), model.choice), {
            step: false,
          });
        }}
      />
      <CommitTextRow
        id="graphic.picture.src"
        label={editorT('editor.graphic.props.source')}
        value={image.src}
        onChange={(v) => {
          commit(graphic.readModel(graphic.withImage(model.xml, { src: v }), model.choice), {
            step: false,
          });
        }}
      />
      <NumberRow
        id="graphic.picture.width"
        label={editorT('editor.graphic.props.width')}
        value={image.width}
        min={1}
        onChange={(w) => {
          resize(w, keep ? Math.max(1, Math.round(w / ratio)) : image.height);
        }}
      />
      <NumberRow
        id="graphic.picture.height"
        label={editorT('editor.graphic.props.height')}
        value={image.height}
        min={1}
        onChange={(h) => {
          resize(keep ? Math.max(1, Math.round(h * ratio)) : image.width, h);
        }}
      />
      <Row
        id="graphic.picture.keepProportions"
        label={editorT('editor.graphic.props.keepProportions')}
      >
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={keep}
            onChange={(e) => {
              setKeep(e.target.checked);
            }}
          />
        )}
      </Row>
      <Row id="graphic.picture.scaleAreas" label={editorT('editor.graphic.props.scaleAreas')}>
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={scale}
            onChange={(e) => {
              setScale(e.target.checked);
            }}
          />
        )}
      </Row>
      {/* A button names itself: no row label above it as well (user test #15). */}
      <button
        type="button"
        className="qe-btn"
        data-control-id="graphic.picture.change"
        onClick={() => {
          store.getState().update(docId, (d) => {
            d.page.dialog = {
              kind: 'graphicImage',
              interaction: interactionXml.name,
              mode: 'change',
              pos,
              src: image.src,
              alt: image.alt,
              width: image.width,
              height: image.height,
            };
          });
        }}
      >
        {editorT('editor.graphic.props.changePicture')}
      </button>
    </Slot>
  );
}

const LOOK = [
  ['graphic.look.selectionsDark', 'qti-selections-dark', 'editor.graphic.props.selectionsDark'],
  ['graphic.look.selectionsLight', 'qti-selections-light', 'editor.graphic.props.selectionsLight'],
  [
    'graphic.look.unselectedHidden',
    'qti-unselected-hidden',
    'editor.graphic.props.unselectedHidden',
  ],
] as const;

const classesOf = (xml: XmlElement): string[] =>
  (xml.attributes['class'] ?? '').split(/\s+/).filter(Boolean);

/** Look (selection classes), Author label and the messages: what the interaction element itself carries. */
export function LookSection({ g }: { g: GraphicProps }) {
  const { ctx } = g;
  const { xml, apply } = ctx;
  const tokens = classesOf(xml);
  return (
    <Slot id="look">
      {LOOK.map(([id, token, label]) => (
        <Row key={id} id={id} label={editorT(label)}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={tokens.includes(token)}
              onChange={(e) => {
                const next = e.target.checked
                  ? [...tokens, token]
                  : tokens.filter((x) => x !== token);
                apply({
                  xml: withAttr(xml, 'class', next.length ? next.join(' ') : null),
                  step: true,
                });
              }}
            />
          )}
        </Row>
      ))}
    </Slot>
  );
}

/** Answer variable and more: the answer name (read only), the author label and the messages. */
export function MoreSection({ g, messages = true }: { g: GraphicProps; messages?: boolean }) {
  const { xml, apply } = g.ctx;
  return (
    <Slot id="more">
      <AnswerName value={xml.attributes['response-identifier'] ?? ''} />
      <TextRow
        id="graphic.authorLabel"
        label={editorT('editor.graphic.props.authorLabel')}
        value={xml.attributes['label'] ?? ''}
        onChange={(v) => {
          apply({ xml: withAttr(xml, 'label', v === '' ? null : v) });
        }}
      />
      {messages ? (
        <>
          <TextRow
            id="graphic.messageFew"
            label={editorT('editor.graphic.props.messageFew')}
            value={xml.attributes['data-min-selections-message'] ?? ''}
            onChange={(v) => {
              apply({ xml: withAttr(xml, 'data-min-selections-message', v === '' ? null : v) });
            }}
          />
          <TextRow
            id="graphic.messageMany"
            label={editorT('editor.graphic.props.messageMany')}
            value={xml.attributes['data-max-selections-message'] ?? ''}
            onChange={(v) => {
              apply({ xml: withAttr(xml, 'data-max-selections-message', v === '' ? null : v) });
            }}
          />
        </>
      ) : null}
    </Slot>
  );
}

/** Accessibility › Reading order, with the count of described areas (AUTH-09). */
export function ReadingOrderSection({
  g,
  offerCustom = false,
}: {
  g: GraphicProps;
  offerCustom?: boolean;
}) {
  const { model, order, ctx } = g;
  const described = model.rows.length - graphic.unnamed(model).length;
  return (
    <PropertySection title={editorT('editor.graphic.props.readingOrder')} count={1}>
      <p className="qe-hint" role="status">
        {editorT('editor.graphic.props.described', { n: described, count: model.rows.length })}
      </p>
      <Row
        id="graphic.readingOrder"
        label={editorT('editor.graphic.props.readingOrder')}
        extra={{ hint: editorT('editor.graphic.props.orderHelp') }}
      >
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={order}
            onChange={(e) => {
              const next = e.target.value as graphic.OrderMode;
              const written = graphic.readModel(graphic.writeModel(model, next), model.choice);
              ctx.apply({ xml: written.xml, state: { order: next }, step: true });
            }}
          >
            <option value="listed">{editorT('editor.graphic.props.orderListed')}</option>
            <option value="position">{editorT('editor.graphic.props.orderPosition')}</option>
            {offerCustom || order === 'custom' ? (
              <option value="custom">{editorT('editor.graphic.props.orderOwn')}</option>
            ) : null}
          </select>
        )}
      </Row>
      {order === 'custom' ? <OwnOrderList g={g} /> : null}
    </PropertySection>
  );
}

/** Own order: the areas as they are written, with an up button per line (WCAG 2.5.7: no dragging). */
export function OwnOrderList({ g }: { g: GraphicProps }) {
  const { model, ctx } = g;
  const written = graphic.readModel(ctx.xml, model.choice).rows;
  const ids = written.map((r) => r.id);
  const moveUp = (i: number) => {
    const next = [...ids];
    const moved = next.splice(i, 1)[0];
    if (moved === undefined) return;
    next.splice(i - 1, 0, moved);
    const xml = graphic.writeModel({ ...model, customOrder: next }, 'custom');
    ctx.apply({
      xml,
      state: { order: 'custom', customOrder: next },
      step: true,
      announce: editorT('editor.graphic.props.ownMoved', { n: i, total: next.length }),
    });
    // The list is drawn again; the button of the moved area gets the focus back.
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(
          `[data-own-order-row="${CSS.escape(moved)}"] button:not(:disabled)`,
        )
        ?.focus();
    });
  };
  return (
    <ol className="qe-own-order" aria-label={editorT('editor.graphic.props.ownOrderList')}>
      {written.map((row, i) => {
        const name = row.name.trim() || editorT('editor.graphic.row.placeholderName', { n: i + 1 });
        return (
          <li key={row.id} data-own-order-row={row.id} className="qe-own-order-row">
            <span>{name}</span>
            <button
              type="button"
              className="qe-btn"
              data-control-id="graphic.readingOrder.up"
              disabled={i === 0}
              aria-label={editorT('editor.graphic.props.ownUp', { name })}
              onClick={() => {
                moveUp(i);
              }}
            >
              ↑
            </button>
          </li>
        );
      })}
    </ol>
  );
}
