import { graphic } from '@qti3-editor/editor';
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

const CHOICE = 'qti-associable-hotspot' as const;

const int = (value: string, min = 0): number => {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? Math.max(min, n) : min;
};

/** Properties of Graphic associate (grafisch.md 4.3, 7.5): pairs, the correct pairs, this area in pairs. */
export function GraphicAssociateProperties({ ctx }: { ctx: InteractionPropsContext }) {
  useTranslation();
  const g = useGraphic(ctx, CHOICE, 'listed');
  const { xml, key, state, apply } = ctx;
  const { model, row } = g;
  const max = graphic.maxAssociations(xml);
  const min = int(xml.attributes['min-associations'] ?? '0');
  const follows = graphic.maxSource(model, state) === 'auto';
  const ids = model.rows.map((r) => r.id);
  const nameOf = (id: string) => {
    const r = model.rows.find((x) => x.id === id);
    return (
      r?.name.trim() || editorT('editor.graphic.row.placeholderName', { n: ids.indexOf(id) + 1 })
    );
  };
  const setRow = (name: string, value: string | null) => {
    if (!row) return;
    const next = graphic.setRowAttr(model, row.id, name, value, g.order);
    // Another `match-max` than 1 stops the maximum from following the areas.
    apply({
      xml: next.xml,
      step: true,
      ...(name === 'match-max' && value !== '1' ? { state: { maxSource: 'author' } } : {}),
    });
  };
  const groupOf = (r: graphic.AreaRow | null) =>
    (r?.el.attributes['match-group'] ?? '').split(/\s+/).filter(Boolean);
  return (
    <>
      <Slot id="answer">
        <Row
          id="graphic.associate.maxAssociations"
          label={editorT('editor.graphic.associate.props.atMost')}
          extra={{
            hint: follows
              ? editorT('editor.graphic.associate.props.followHelp', { count: max })
              : editorT('editor.graphic.associate.props.setHelp'),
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
                apply(graphic.setMaxAssociations(xml, key, int(e.target.value)));
              }}
            />
          )}
        </Row>
        {follows ? null : (
          <button
            type="button"
            className="qe-btn"
            data-control-id="graphic.associate.follow"
            onClick={() => {
              apply(graphic.followAreas(model, key));
            }}
          >
            {editorT('editor.graphic.associate.props.follow')}
          </button>
        )}
        <Row
          id="graphic.associate.minAssociations"
          label={editorT('editor.graphic.associate.props.atLeast')}
        >
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              className="qe-input"
              value={min}
              onChange={(e) => {
                apply({ xml: graphic.setMinAssociations(xml, int(e.target.value)), step: true });
              }}
            />
          )}
        </Row>
      </Slot>
      <Slot id="correct">
        <Row
          id="graphic.associate.correct"
          label={editorT('editor.graphic.associate.props.correctHelp')}
        >
          {() =>
            key.length === 0 ? (
              <p className="qe-empty">{editorT('editor.graphic.associate.props.noPairs')}</p>
            ) : (
              <ul className="qe-checklist">
                {key.map((value) => {
                  const pair = graphic.splitPair(value);
                  if (!pair) return null;
                  return (
                    <li key={value}>
                      <label className="qe-check">
                        <input
                          type="checkbox"
                          className="qe-checkbox"
                          data-control-id="graphic.associate.correct"
                          checked
                          onChange={() => {
                            const out = graphic.togglePair(model, key, pair[0], pair[1], g.order);
                            apply({ xml: out.xml, key: out.key, step: true });
                          }}
                        />
                        <span>
                          {editorT('editor.graphic.pair.added', {
                            a: nameOf(pair[0]),
                            b: nameOf(pair[1]),
                            count: key.length,
                          })}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )
          }
        </Row>
      </Slot>
      <AreaSection g={g} />
      <Slot id="part">
        {row ? (
          <>
            <Row
              id="graphic.associate.matchMax"
              label={editorT('editor.graphic.associate.props.useAtMost')}
            >
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={0}
                  className="qe-input"
                  value={int(row.el.attributes['match-max'] ?? '1')}
                  onChange={(e) => {
                    setRow('match-max', String(int(e.target.value)));
                  }}
                />
              )}
            </Row>
            <Row
              id="graphic.associate.matchMin"
              label={editorT('editor.graphic.associate.props.useAtLeast')}
            >
              {(f) => (
                <input
                  {...f}
                  type="number"
                  min={0}
                  className="qe-input"
                  value={int(row.el.attributes['match-min'] ?? '0')}
                  onChange={(e) => {
                    const v = int(e.target.value);
                    setRow('match-min', v > 0 ? String(v) : null);
                  }}
                />
              )}
            </Row>
            <Row
              id="graphic.associate.matchGroup"
              label={editorT('editor.graphic.associate.props.onlyWith')}
              extra={{ hint: editorT('editor.graphic.associate.props.onlyWithHelp') }}
            >
              {() => (
                <ul className="qe-checklist">
                  {model.rows
                    .filter((r) => r.id !== row.id)
                    .map((r) => (
                      <li key={r.id}>
                        <label className="qe-check">
                          <input
                            type="checkbox"
                            className="qe-checkbox"
                            data-control-id="graphic.associate.matchGroup"
                            checked={groupOf(row).includes(r.id)}
                            onChange={(e) => {
                              const set = new Set(groupOf(row));
                              if (e.target.checked) set.add(r.id);
                              else set.delete(r.id);
                              // Nothing ticked: every partner is allowed, the attribute goes.
                              setRow('match-group', set.size > 0 ? [...set].join(' ') : null);
                            }}
                          />
                          <span>{nameOf(r.id)}</span>
                        </label>
                      </li>
                    ))}
                </ul>
              )}
            </Row>
          </>
        ) : (
          <p className="qe-empty">{editorT('editor.graphic.associate.props.chooseArea')}</p>
        )}
      </Slot>
      <PictureSection g={g} />
      <LookSection g={g} />
      <MoreSection g={g} />
    </>
  );
}

/** Accessibility tab of Graphic associate: Reading order and the count of described areas. */
export function GraphicAssociateAccessibility({ ctx }: { ctx: InteractionPropsContext }) {
  const g = useGraphic(ctx, CHOICE, 'listed');
  return <ReadingOrderSection g={g} />;
}

/** Graphic associate in the fixed sections. */
export const graphicAssociateSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(
    GraphicAssociateProperties,
    { ctx },
    ['general', 'answer', 'correct', 'part', 'look', 'more'],
    { usePartTitle: () => useChosenName(ctx, CHOICE, 'listed') },
  );
