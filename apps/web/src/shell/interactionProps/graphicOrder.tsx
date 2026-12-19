import { graphic, withAttr } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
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
  OwnOrderList,
  PictureSection,
  useChosenName,
  useGraphic,
} from './graphicShared';

const CHOICE = 'qti-hotspot-choice' as const;

/** Properties of Graphic order (grafisch.md 4.3, 5, 7.4): How students order, the area, the picture, Look. */
export function GraphicOrderProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const g = useGraphic(ctx, CHOICE, 'position', { keyOrder: true });
  const { xml, apply } = ctx;
  const count = g.model.rows.length;
  const max = graphic.maxOf(xml);
  const some = xml.attributes['max-choices'] !== undefined;
  const min = Math.max(1, Number.parseInt(xml.attributes['min-choices'] ?? '1', 10) || 1);

  /** Writes the range (or none) and the key that follows it: the first `max-choices` rows. */
  const setRange = (from: number | null, to: number | null) => {
    let next = withAttr(xml, 'min-choices', from === null ? null : String(from));
    next = withAttr(next, 'max-choices', to === null ? null : String(to));
    const model = graphic.readModel(next, CHOICE, { key: ctx.key });
    apply({
      xml: next,
      key: graphic.keyOfRows(model),
      step: true,
    });
  };
  return (
    <>
      <Slot id="answer">
        <Row
          id="graphic.order.which"
          label={editorT('editor.graphic.order.props.students')}
          extra={some ? { hint: editorT('editor.graphic.order.props.help', { count: max }) } : {}}
        >
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={some ? 'some' : 'all'}
              onChange={(e) => {
                if (e.target.value === 'all') setRange(null, null);
                else {
                  // The example of the spec: from 2 to 3 of 4.
                  const from = Math.min(2, count);
                  setRange(from, Math.min(count, Math.max(from, count - 1)));
                }
              }}
            >
              <option value="all">{editorT('editor.graphic.order.props.all')}</option>
              <option value="some">{editorT('editor.graphic.order.props.some')}</option>
            </select>
          )}
        </Row>
        {some ? (
          <>
            <Row id="graphic.order.min" label={editorT('editor.graphic.order.props.from')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={1}
                  max={count}
                  className="qe-input"
                  value={min}
                  onChange={(e) => {
                    // ORDER-01: 1 ≤ min ≤ max ≤ number of areas; min above max raises max.
                    const from = Math.min(
                      count,
                      Math.max(1, Number.parseInt(e.target.value || '1', 10)),
                    );
                    setRange(from, Math.max(from, max));
                  }}
                />
              )}
            </Row>
            <Row id="graphic.order.max" label={editorT('editor.graphic.order.props.to')}>
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={1}
                  max={count}
                  className="qe-input"
                  value={max}
                  onChange={(e) => {
                    const to = Math.min(
                      count,
                      Math.max(1, Number.parseInt(e.target.value || '1', 10)),
                    );
                    setRange(Math.min(min, to), to);
                  }}
                />
              )}
            </Row>
          </>
        ) : null}
      </Slot>
      <AreaSection g={g} />
      <PictureSection g={g} />
      <LookSection g={g} />
      <MoreSection g={g} messages={false} />
    </>
  );
}

/** Accessibility tab of Graphic order: Reading order, Mix the order, Keep it (grafisch.md 5). */
export function GraphicOrderAccessibility({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const g = useGraphic(ctx, CHOICE, 'position', { keyOrder: true });
  const { model, order } = g;
  const { xml, key, apply, state } = ctx;
  const described = model.rows.length - graphic.unnamed(model).length;
  const kept = xml.attributes[graphic.KEEP_ORDER] === 'true';
  const away = graphic.givesAwayOrder(model, key, state);
  const set = (next: graphic.OrderMode) => {
    if (next === 'custom') {
      const own = graphic.writtenIds(model, state);
      const written = graphic.readModel(
        graphic.writeModel({ ...model, customOrder: own }, 'custom'),
        CHOICE,
      );
      apply({ xml: written.xml, state: { order: 'custom', customOrder: own }, step: true });
      return;
    }
    const written = graphic.readModel(graphic.writeModel(model, next), CHOICE);
    apply({ xml: written.xml, state: { order: next }, step: true });
  };
  return (
    <PropertySection title={editorT('editor.graphic.props.readingOrder')} count={1}>
      <p className="qe-hint" role="status">
        {editorT('editor.graphic.props.described', { n: described, total: model.rows.length })}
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
              set(e.target.value as graphic.OrderMode);
            }}
          >
            <option value="listed">{editorT('editor.graphic.props.orderListed')}</option>
            <option value="position">{editorT('editor.graphic.props.orderPosition')}</option>
            <option value="custom">{editorT('editor.graphic.props.orderOwn')}</option>
          </select>
        )}
      </Row>
      {order === 'custom' ? <OwnOrderList g={g} /> : null}
      {away ? (
        <>
          <p className="qe-hint" role="note">
            {editorT('editor.graphic.order.props.giveawayHelp')}
          </p>
          <button
            type="button"
            className="qe-btn"
            data-control-id="graphic.order.mix"
            onClick={() => {
              const mixed = graphic.mixOrder(model);
              apply({
                xml: mixed.xml,
                state: mixed.state,
                step: true,
                announce: editorT('editor.graphic.order.mixed'),
              });
            }}
          >
            {editorT('editor.graphic.order.props.mix')}
          </button>
          <button
            type="button"
            className="qe-btn"
            data-control-id="graphic.order.keep"
            onClick={() => {
              apply({
                xml: graphic.setKeepOrder(xml, true),
                step: true,
                announce: editorT('editor.graphic.order.kept'),
              });
            }}
          >
            {editorT('editor.graphic.order.props.keep')}
          </button>
        </>
      ) : null}
      {kept ? (
        <>
          <p className="qe-hint" role="note">
            {editorT('editor.graphic.order.props.keptHelp')}
          </p>
          <button
            type="button"
            className="qe-btn"
            data-control-id="graphic.order.warnAgain"
            onClick={() => {
              apply({
                xml: graphic.setKeepOrder(xml, false),
                step: true,
                announce: editorT('editor.graphic.order.warnAgain'),
              });
            }}
          >
            {editorT('editor.graphic.order.props.warnAgain')}
          </button>
        </>
      ) : null}
    </PropertySection>
  );
}

/** Graphic order in the fixed sections; reading order stays on the tab Accessibility. */
export const graphicOrderSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(GraphicOrderProperties, { ctx }, ['general', 'answer', 'part', 'look', 'more'], {
    usePartTitle: () => useChosenName(ctx, CHOICE, 'position', { keyOrder: true }),
  });
