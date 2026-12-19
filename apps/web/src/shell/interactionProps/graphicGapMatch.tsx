import { ItemsHead } from './ItemsHead';
import { graphic, withAttr } from '@qti3-editor/editor';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, TextRow } from '../propsParts';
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

const G = graphic.graphicGapMatch;

const num = (value: string): number => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
};

/** "once / any number" of a set of `match-max`, or `mixed` when the items differ. */
function allOf(values: readonly number[]): 'one' | 'any' | 'mixed' {
  if (values.length > 0 && values.every((v) => v === 1)) return 'one';
  if (values.length > 0 && values.every((v) => v === 0)) return 'any';
  return 'mixed';
}

const POSITIONS = [
  'qti-choices-top',
  'qti-choices-bottom',
  'qti-choices-left',
  'qti-choices-right',
];

/** Properties of Graphic gap match (grafisch.md 4.2, 4.3, 7.6, kaart.md). */
export function GraphicGapMatchProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const g = useGraphic(ctx, 'qti-associable-hotspot', 'listed', { noWhole: true });
  const { xml, key, state, apply } = ctx;
  const pieces = G.piecesOf(xml);
  const areas = g.model.rows;
  const max = G.maxAssociations(xml);
  const min = Number.parseInt(xml.attributes['min-associations'] ?? '0', 10) || 0;
  const source = G.maxSource(xml, state);
  const pieceMax = pieces.map((p) => Number.parseInt(p.el.attributes['match-max'] ?? '1', 10) || 0);
  const areaMax = areas.map((a) => Number.parseInt(a.el.attributes['match-max'] ?? '1', 10) || 0);
  const undescribed = pieces.filter((p) => p.form === 'img' && p.undescribed).length;
  const classes = (xml.attributes['class'] ?? '').split(/\s+/).filter(Boolean);
  const position = POSITIONS.find((p) => classes.includes(p)) ?? '';
  const where = (next: string) => {
    const rest = classes.filter((c) => !POSITIONS.includes(c));
    const all = next === '' ? rest : [...rest, next];
    apply({ xml: withAttr(xml, 'class', all.length > 0 ? all.join(' ') : null), step: true });
  };
  const toggle = (pieceId: string, areaId: string) => {
    const result = G.togglePair(xml, key, state, pieceId, areaId);
    apply({ ...result.change, step: true });
  };
  return (
    <>
      <Slot id="answer">
        <Row
          id="graphic.gap.maxAssociations"
          label={editorT('editor.graphic.gap.props.maxAssociations')}
          extra={{
            hint:
              source === 'author'
                ? editorT('editor.graphic.gap.props.maxAuthor')
                : max === 0
                  ? editorT('editor.graphic.gap.props.maxFree')
                  : editorT('editor.graphic.gap.props.maxHelp', { count: max }),
          }}
        >
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              className="qe-input"
              value={max}
              onChange={(e) => {
                apply(G.setMaxAssociations(xml, key, num(e.target.value)));
              }}
            />
          )}
        </Row>
        {source === 'author' ? (
          <Row id="graphic.gap.followAreas" label={editorT('editor.graphic.gap.props.follow')}>
            {(f) => (
              <button
                {...f}
                type="button"
                className="qe-btn"
                onClick={() => {
                  apply(G.followAreas(xml, key));
                }}
              >
                {editorT('editor.graphic.gap.props.follow')}
              </button>
            )}
          </Row>
        ) : null}
        <Row
          id="graphic.gap.minAssociations"
          label={editorT('editor.graphic.gap.props.minAssociations')}
        >
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              className="qe-input"
              value={min}
              onChange={(e) => {
                apply({ xml: G.setMinAssociations(xml, num(e.target.value)), step: true });
              }}
            />
          )}
        </Row>
        <Row id="graphic.gap.eachPicture" label={editorT('editor.graphic.gap.props.eachPicture')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={allOf(pieceMax)}
              onChange={(e) => {
                if (e.target.value === 'mixed') return;
                apply({
                  xml: G.setAllMatchMax(xml, state, 'pieces', e.target.value === 'any' ? 0 : 1),
                  step: true,
                });
              }}
            >
              <option value="one">{editorT('editor.graphic.gap.props.once')}</option>
              <option value="any">{editorT('editor.graphic.gap.props.any')}</option>
              <option value="mixed" disabled>
                {editorT('editor.graphic.gap.props.mixed')}
              </option>
            </select>
          )}
        </Row>
        <Row id="graphic.gap.eachArea" label={editorT('editor.graphic.gap.props.eachArea')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={allOf(areaMax)}
              onChange={(e) => {
                if (e.target.value === 'mixed') return;
                apply({
                  xml: G.setAllMatchMax(xml, state, 'areas', e.target.value === 'any' ? 0 : 1),
                  step: true,
                });
              }}
            >
              <option value="one">{editorT('editor.graphic.gap.props.takesOne')}</option>
              <option value="any">{editorT('editor.graphic.gap.props.takesAny')}</option>
              <option value="mixed" disabled>
                {editorT('editor.graphic.gap.props.mixed')}
              </option>
            </select>
          )}
        </Row>
      </Slot>
      <Slot id="correct">
        <Row id="graphic.gap.correct" label={editorT('editor.graphic.gap.props.correctHelp')}>
          {() => (
            <ul className="qe-checklist">
              {pieces.flatMap((piece) =>
                areas
                  .filter((a) => a.placed)
                  .map((area) => (
                    <li key={`${piece.id}-${area.id}`}>
                      <label className="qe-check">
                        <input
                          type="checkbox"
                          className="qe-checkbox"
                          data-control-id="graphic.gap.correct"
                          checked={key.includes(`${piece.id} ${area.id}`)}
                          onChange={() => {
                            toggle(piece.id, area.id);
                          }}
                        />
                        <span>
                          {editorT('editor.graphic.gap.cellLabel', {
                            piece: G.pieceName(editorT, xml, piece.id),
                            area: G.areaName(editorT, g.model, area.id),
                          })}
                        </span>
                      </label>
                    </li>
                  )),
              )}
            </ul>
          )}
        </Row>
      </Slot>
      <Slot id="answer">
        {undescribed > 0 ? (
          <p className="qe-hint" role="note">
            {editorT('editor.graphic.gap.props.undescribed', { count: undescribed })}
          </p>
        ) : null}
        <table className="qe-props-items">
          <ItemsHead
            columns={[
              editorT('editor.graphic.gap.props.pieceMax'),
              editorT('editor.graphic.gap.props.pieceMin'),
              ...(pieces.some((p) => p.form === 'img')
                ? [editorT('editor.graphic.gap.props.spoken')]
                : []),
              editorT('editor.graphic.gap.props.top'),
              editorT('editor.graphic.gap.props.left'),
              editorT('editor.graphic.gap.props.group'),
              editorT('editor.graphic.gap.props.showWhen'),
              ...(pieces.some((p) => p.el.attributes['template-identifier'] !== undefined)
                ? [editorT('editor.graphic.props.variable')]
                : []),
            ]}
          />
          <tbody>
            {pieces.map((piece) => {
              const name = G.pieceName(editorT, xml, piece.id);
              const attr = (
                n: string,
                control:
                  | 'pieceMax'
                  | 'pieceMin'
                  | 'pieceSpoken'
                  | 'pieceTop'
                  | 'pieceLeft'
                  | 'pieceGroup'
                  | 'pieceVariable',
                label: string,
                kind: 'number' | 'text',
                fallback = '',
              ) => (
                <td>
                  <input
                    type={kind}
                    min={0}
                    className="qe-input"
                    data-control-id={`graphic.gap.${control}`}
                    aria-label={`${label}, ${name}`}
                    value={piece.el.attributes[n] ?? fallback}
                    onChange={(e) => {
                      const v = e.target.value;
                      const empty =
                        (v === '' && n !== 'match-max') || (n === 'match-min' && v === '0');
                      const next = G.setPieceAttr(xml, piece.id, n, empty ? null : v);
                      apply({
                        xml: n === 'match-max' ? G.finishXml(next, xml, state) : next,
                        step: true,
                      });
                    }}
                  />
                </td>
              );
              return (
                <tr key={piece.id}>
                  <th scope="row">{name}</th>
                  {attr(
                    'match-max',
                    'pieceMax',
                    editorT('editor.graphic.gap.props.pieceMax'),
                    'number',
                    '1',
                  )}
                  {attr(
                    'match-min',
                    'pieceMin',
                    editorT('editor.graphic.gap.props.pieceMin'),
                    'number',
                    '0',
                  )}
                  {piece.form === 'img'
                    ? attr(
                        'object-label',
                        'pieceSpoken',
                        editorT('editor.graphic.gap.props.spoken'),
                        'text',
                      )
                    : null}
                  {attr('top', 'pieceTop', editorT('editor.graphic.gap.props.top'), 'number')}
                  {attr('left', 'pieceLeft', editorT('editor.graphic.gap.props.left'), 'number')}
                  {attr(
                    'match-group',
                    'pieceGroup',
                    editorT('editor.graphic.gap.props.group'),
                    'text',
                  )}
                  <td>
                    <select
                      className="qe-input"
                      data-control-id="graphic.gap.pieceShowWhen"
                      aria-label={`${editorT('editor.graphic.gap.props.showWhen')}, ${name}`}
                      value={
                        piece.el.attributes['template-identifier'] === undefined
                          ? 'always'
                          : piece.el.attributes['show-hide'] === 'hide'
                            ? 'hide'
                            : 'show'
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        const variable = piece.el.attributes['template-identifier'] ?? 'SHOW_EXTRA';
                        const withId = G.setPieceAttr(
                          xml,
                          piece.id,
                          'template-identifier',
                          v === 'always' ? null : variable,
                        );
                        apply({
                          xml: G.setPieceAttr(
                            withId,
                            piece.id,
                            'show-hide',
                            v === 'always' ? null : v,
                          ),
                          step: true,
                        });
                      }}
                    >
                      <option value="always">{editorT('editor.graphic.props.alwaysShown')}</option>
                      <option value="show">{editorT('editor.graphic.props.shownWhen')}</option>
                      <option value="hide">{editorT('editor.graphic.props.hiddenWhen')}</option>
                    </select>
                  </td>
                  {piece.el.attributes['template-identifier'] === undefined
                    ? null
                    : attr(
                        'template-identifier',
                        'pieceVariable',
                        editorT('editor.graphic.props.variable'),
                        'text',
                      )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </Slot>
      <Slot id="answer">
        <table className="qe-props-items">
          <ItemsHead
            columns={[editorT('page.props.pairs.colMax'), editorT('page.props.pairs.colGroup')]}
          />
          <tbody>
            {areas.map((area, i) => {
              const name = G.areaName(editorT, g.model, area.id);
              return (
                <tr key={area.id}>
                  <th scope="row">{name}</th>
                  <td>
                    <input
                      type="number"
                      min={0}
                      className="qe-input"
                      data-control-id="graphic.gap.areaMax"
                      aria-label={`${editorT('editor.graphic.gap.props.areaMax')}, ${name}`}
                      value={areaMax[i] ?? 1}
                      onChange={(e) => {
                        const next = G.setAreaAttr(
                          xml,
                          area.id,
                          'match-max',
                          String(num(e.target.value)),
                        );
                        apply({ xml: G.finishXml(next, xml, state), step: true });
                      }}
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      className="qe-input"
                      data-control-id="graphic.gap.areaGroup"
                      aria-label={`${editorT('editor.graphic.gap.props.areaGroup')}, ${name}`}
                      value={area.el.attributes['match-group'] ?? ''}
                      onChange={(e) => {
                        apply({
                          xml: G.setAreaAttr(
                            xml,
                            area.id,
                            'match-group',
                            e.target.value === '' ? null : e.target.value,
                          ),
                          step: true,
                        });
                      }}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Slot>
      <AreaSection g={g} />
      <ThisDropArea g={g} xml={xml} state={state} apply={apply} />
      <PictureSection g={g} />
      <Slot id="look">
        <Row id="graphic.gap.position" label={editorT('editor.graphic.gap.props.position')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={position}
              onChange={(e) => {
                where(e.target.value);
              }}
            >
              <option value="">{editorT('editor.graphic.gap.props.positionDefault')}</option>
              <option value="qti-choices-top">
                {editorT('editor.graphic.gap.props.posAbove')}
              </option>
              <option value="qti-choices-bottom">
                {editorT('editor.graphic.gap.props.posBelow')}
              </option>
              <option value="qti-choices-left">
                {editorT('editor.graphic.gap.props.posLeft')}
              </option>
              <option value="qti-choices-right">
                {editorT('editor.graphic.gap.props.posRight')}
              </option>
            </select>
          )}
        </Row>
        <TextRow
          id="graphic.gap.boxWidth"
          label={editorT('editor.graphic.gap.props.boxWidth')}
          value={xml.attributes['data-choices-container-width'] ?? ''}
          onChange={(v) => {
            apply({ xml: withAttr(xml, 'data-choices-container-width', v === '' ? null : v) });
          }}
        />
      </Slot>
      <LookSection g={g} />
      <MoreSection g={g} />
    </>
  );
}

/** The match-max and match-group of the chosen drop area, next to its shape (grafisch.md 4.3). */
function ThisDropArea({
  g,
  xml,
  state,
  apply,
}: {
  g: ReturnType<typeof useGraphic>;
  xml: InteractionPropsContext['xml'];
  state: InteractionPropsContext['state'];
  apply: InteractionPropsContext['apply'];
}) {
  const row = g.row;
  if (!row) return null;
  const name = G.areaName(editorT, g.model, row.id);
  return (
    <Slot id="part">
      <Row id="graphic.gap.thisAreaMax" label={editorT('editor.graphic.gap.props.areaMax')}>
        {(f) => (
          <input
            {...f}
            type="number"
            min={0}
            className="qe-input"
            aria-label={`${editorT('editor.graphic.gap.props.areaMax')}, ${name}`}
            value={Number.parseInt(row.el.attributes['match-max'] ?? '1', 10) || 0}
            onChange={(e) => {
              const next = G.setAreaAttr(xml, row.id, 'match-max', String(num(e.target.value)));
              apply({ xml: G.finishXml(next, xml, state), step: true });
            }}
          />
        )}
      </Row>
      <TextRow
        id="graphic.gap.thisAreaGroup"
        label={editorT('editor.graphic.gap.props.areaGroup')}
        value={row.el.attributes['match-group'] ?? ''}
        onChange={(v) => {
          apply({
            xml: G.setAreaAttr(xml, row.id, 'match-group', v === '' ? null : v),
            step: true,
          });
        }}
      />
    </Slot>
  );
}

/** Accessibility tab of Graphic gap match: reading order and the count of described areas. */
export function GraphicGapMatchAccessibility({ ctx }: { ctx: InteractionPropsContext }) {
  const g = useGraphic(ctx, 'qti-associable-hotspot', 'listed', { noWhole: true });
  return <ReadingOrderSection g={g} />;
}

/** Graphic gap match in the fixed sections; pieces and drop areas are How students answer. */
export const graphicGapMatchSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(
    GraphicGapMatchProperties,
    { ctx },
    ['general', 'answer', 'correct', 'part', 'look', 'more'],
    {
      usePartTitle: () => useChosenName(ctx, 'qti-associable-hotspot', 'listed', { noWhole: true }),
    },
  );
