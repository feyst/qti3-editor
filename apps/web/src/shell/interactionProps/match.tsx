import { ItemsHead } from './ItemsHead';
import { pairs, withAttr } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { XmlAttributes } from '../attributes/SharedAttributes';
import { editorT } from '../editorTexts';
import type { ControlId } from '../controls';
import { MessageRows, Row, TextRow } from '../propsParts';
import { Slot, slotted } from '../panel/slots';
import type { PanelSections } from '../panel/sections';
import type { InteractionPropsContext } from '.';
import { AnswerName } from './AnswerName';
import { parseXsBoolean } from '@qti3-editor/qti-model';

const num = (v: string | undefined, fallback: number) => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isNaN(n) ? fallback : n;
};

/** The xml with the nth list (`qti-simple-match-set`) replaced. */
const withSet = (xml: XmlElement, n: number, next: XmlElement): XmlElement => {
  let seen = -1;
  return {
    ...xml,
    children: xml.children.map((c) => {
      if (c.kind !== 'element' || c.name !== pairs.SET) return c;
      seen += 1;
      return seen === n ? next : c;
    }),
  };
};

/** Attributes of the left or the right list of Match (a `qti-simple-match-set` has no page object of its own). */
function ListAttributes({ ctx }: { ctx: InteractionPropsContext }) {
  const [which, setWhich] = useState(0);
  const sets = pairs.setsOf(ctx.xml);
  const set = sets[which] ?? sets[0];
  if (!set) return null;
  return (
    <XmlAttributes
      key={which}
      element={set}
      apply={(next) => {
        ctx.apply({ xml: withSet(ctx.xml, sets[which] ? which : 0, next), step: true });
      }}
    >
      <Row id={'page.attr.scope' as ControlId} label={editorT('page.attr.scope')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={which}
            onChange={(e) => {
              setWhich(Number(e.target.value));
            }}
          >
            <option value={0}>{editorT('page.props.pairs.listLeft')}</option>
            <option value={1}>{editorT('page.props.pairs.listRight')}</option>
          </select>
        )}
      </Row>
    </XmlAttributes>
  );
}

/**
 * Properties of Match and Associate (interacties.md 2.3, 2.4): Pairs students may make, Each
 * left/right item, Shuffle, Look, This item. The operations are the ones the page uses.
 */
export function PairsProperties({
  ctx,
  kind,
}: {
  ctx: InteractionPropsContext;
  kind: 'match' | 'associate';
}) {
  useTranslation();
  const { xml, key, state, apply } = ctx;
  const match = kind === 'match';
  const id = (name: string) => `${kind}.${name}` as ControlId;
  const max = pairs.maxAssociations(xml);
  const min = num(xml.attributes['min-associations'], 0);
  const author = pairs.maxSource(xml, state) === 'author';
  const left = pairs.itemsOf(xml, 0);
  const right = match ? pairs.itemsOf(xml, 1) : [];
  const setIs = (set: number, value: string) =>
    pairs.itemsOf(xml, set).every((c) => (c.attributes['match-max'] ?? '1') === value);
  return (
    <>
      <Slot id="answer">
        <Row id={id('maxAssociations')} label={editorT('page.props.pairs.atMost')}>
          {(f) => (
            <input
              {...f}
              type="number"
              min={0}
              className="qe-input"
              value={max}
              onChange={(e) => {
                apply(pairs.setMaxAssociations(xml, key, Math.max(0, num(e.target.value, 0))));
              }}
            />
          )}
        </Row>
        <Row
          id={id('minAssociations')}
          label={editorT('page.props.pairs.atLeast')}
          {...(!author
            ? { extra: { hint: editorT('page.props.pairs.follows', { count: max }) } }
            : {})}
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
                  xml: pairs.setMinAssociations(xml, Math.max(0, num(e.target.value, 0))),
                  step: true,
                });
              }}
            />
          )}
        </Row>
        {author ? (
          <button
            type="button"
            className="qe-btn"
            data-follow-items
            onClick={() => {
              apply(pairs.followItems(xml, key));
            }}
          >
            {editorT('page.props.pairs.followAgain')}
          </button>
        ) : null}
        {match ? (
          <>
            <Row id="match.leftMax" label={editorT('page.props.pairs.leftMax')}>
              {(f) => (
                <select
                  {...f}
                  className="qe-input"
                  value={setIs(0, '1') ? '1' : '0'}
                  onChange={(e) => {
                    apply({
                      xml: pairs.setSetMatchMax(xml, 0, Number(e.target.value)),
                      step: true,
                    });
                  }}
                >
                  <option value="1">{editorT('page.props.pairs.leftOne')}</option>
                  <option value="0">{editorT('page.props.pairs.leftMany')}</option>
                </select>
              )}
            </Row>
            <Row id="match.rightMax" label={editorT('page.props.pairs.rightMax')}>
              {(f) => (
                <select
                  {...f}
                  className="qe-input"
                  value={setIs(1, '1') ? '1' : '0'}
                  onChange={(e) => {
                    apply({
                      xml: pairs.setSetMatchMax(xml, 1, Number(e.target.value)),
                      step: true,
                    });
                  }}
                >
                  <option value="0">{editorT('page.props.pairs.rightMany')}</option>
                  <option value="1">{editorT('page.props.pairs.rightOne')}</option>
                </select>
              )}
            </Row>
          </>
        ) : (
          <Row id="associate.eachMax" label={editorT('page.props.pairs.eachItem')}>
            {(f) => (
              <select
                {...f}
                className="qe-input"
                value={setIs(0, '1') ? '1' : '0'}
                onChange={(e) => {
                  apply({ xml: pairs.setSetMatchMax(xml, 0, Number(e.target.value)), step: true });
                }}
              >
                <option value="1">{editorT('page.props.pairs.itemOne')}</option>
                <option value="0">{editorT('page.props.pairs.itemMany')}</option>
              </select>
            )}
          </Row>
        )}
        <Row id={id('shuffle')} label={editorT('page.props.pairs.shuffle')}>
          {(f) => (
            <input
              {...f}
              type="checkbox"
              className="qe-checkbox"
              checked={parseXsBoolean(xml.attributes['shuffle']) === true}
              onChange={(e) => {
                apply({ xml: pairs.setShuffle(xml, e.target.checked), step: true });
              }}
            />
          )}
        </Row>
      </Slot>
      {match ? (
        <Slot id="look">
          <Row id="match.tabular" label={editorT('page.props.pairs.tabular')}>
            {(f) => (
              <input
                {...f}
                type="checkbox"
                className="qe-checkbox"
                checked={pairs.isTabular(xml)}
                onChange={(e) => {
                  apply({ xml: pairs.setTabular(xml, e.target.checked), step: true });
                }}
              />
            )}
          </Row>
          <TextRow
            id="match.firstHeader"
            label={editorT('page.props.pairs.firstHeader')}
            value={xml.attributes['data-first-column-header'] ?? ''}
            onChange={(v) => {
              apply({ xml: withAttr(xml, 'data-first-column-header', v === '' ? null : v) });
            }}
          />
        </Slot>
      ) : null}
      <Slot id="answer">
        <table className="qe-props-items">
          <ItemsHead
            columns={[
              editorT('page.props.pairs.colMax'),
              editorT('page.props.pairs.colMin'),
              editorT('page.props.pairs.colGroup'),
              editorT('page.props.pairs.colFixed'),
            ]}
          />
          <tbody>
            {[...left, ...right].map((c) => {
              const itemId = c.attributes['identifier'] ?? '';
              const name = pairs.plainName(editorT, xml, itemId);
              const field = (
                attr: 'match-max' | 'match-min' | 'match-group',
                control: 'itemMax' | 'itemMin' | 'itemGroup',
                label: string,
                fallback: string,
              ) => (
                <td>
                  <input
                    type={attr === 'match-group' ? 'text' : 'number'}
                    min={0}
                    className="qe-input"
                    data-control-id={id(control)}
                    aria-label={`${label}, ${name}`}
                    value={c.attributes[attr] ?? fallback}
                    onChange={(e) => {
                      const v = e.target.value;
                      const empty = v === '' || (attr === 'match-min' && v === '0');
                      apply({
                        xml: pairs.setItemAttr(xml, itemId, attr, empty ? null : v),
                        step: true,
                      });
                    }}
                  />
                </td>
              );
              return (
                <tr key={itemId}>
                  <th scope="row">{name}</th>
                  {field('match-max', 'itemMax', editorT('page.props.pairs.itemMax'), '1')}
                  {field('match-min', 'itemMin', editorT('page.props.pairs.itemMin'), '0')}
                  {field('match-group', 'itemGroup', editorT('page.props.pairs.itemGroup'), '')}
                  <td>
                    <input
                      type="checkbox"
                      className="qe-checkbox"
                      data-control-id={id('itemFixed')}
                      aria-label={`${editorT('page.props.pairs.itemFixed')}, ${name}`}
                      checked={parseXsBoolean(c.attributes['fixed']) === true}
                      onChange={(e) => {
                        apply({
                          xml: pairs.setItemAttr(
                            xml,
                            itemId,
                            'fixed',
                            e.target.checked ? 'true' : null,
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
      <Slot id="more">{match ? <ListAttributes ctx={ctx} /> : null}</Slot>
      <Slot id="more">
        <AnswerName value={xml.attributes['response-identifier'] ?? ''} />
        {match ? (
          <MessageRows
            few="match.messageFew"
            many="match.messageMany"
            values={{
              few: xml.attributes['data-min-selections-message'] ?? '',
              many: xml.attributes['data-max-selections-message'] ?? '',
            }}
            labels={{
              few: editorT('page.props.pairs.messageFew'),
              many: editorT('page.props.pairs.messageMany'),
            }}
            onChange={(name, v) => {
              apply({ xml: withAttr(xml, name, v === '' ? null : v) });
            }}
          />
        ) : null}
      </Slot>
    </>
  );
}

export const MatchProperties = ({ ctx }: { ctx: InteractionPropsContext }) => (
  <PairsProperties ctx={ctx} kind="match" />
);

/** Match and associate in the fixed sections; the items and their limits are How students answer. */
export const matchSections = (ctx: InteractionPropsContext): PanelSections =>
  slotted(MatchProperties, { ctx }, ['answer', 'look', 'more']);
