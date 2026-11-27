import {
  createElement,
  type QtiChild,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import type { Conversion, Converted, Source } from '../convert';
import { withAttr } from '../model';
import { type AreaRow, type ChoiceName, type GraphicModel, readModel, writeOrder } from './areas';
import { interior, serializeCoords } from './geometry';
import { pointText, POINT } from './points';
import { splitModel } from './selectPoint';

/**
 * Change question type between the graphic kinds (grafisch.md 4.5, ADR 0023 point 4). The areas
 * stay as they are in every change that keeps them; what changes is the key, the limits and the
 * element that carries the area (`qti-hotspot-choice` / `qti-associable-hotspot`). Pure: the
 * document side is `convertObject` in `../convert`.
 *
 * Not possible, with a reason: to or from graphic gap match and position object, and from select
 * point to anything (its areas are scoring areas, not choices).
 */

// ---- 3b graphic ----

const FAMILY = [
  'hotspot',
  'graphic-order',
  'graphic-associate',
  'graphic-gap-match',
  'select-point',
  'position-object',
] as const;

export const isGraphicKind = (id: string): boolean => (FAMILY as readonly string[]).includes(id);

const ELEMENT: Record<string, string> = {
  hotspot: 'qti-hotspot-interaction',
  'graphic-order': 'qti-graphic-order-interaction',
  'graphic-associate': 'qti-graphic-associate-interaction',
  'select-point': 'qti-select-point-interaction',
};

const CHOICE: Record<string, ChoiceName> = {
  hotspot: 'qti-hotspot-choice',
  'graphic-order': 'qti-hotspot-choice',
  'graphic-associate': 'qti-associable-hotspot',
};

const MATCH_ATTRS = ['match-max', 'match-min', 'match-group'] as const;

const rid = (xml: XmlElement): string => xml.attributes['response-identifier'] ?? 'RESPONSE';

const fail = (reasonKey: string): Conversion => ({ ok: false, reasonKey });

/** The reason a graphic change is not possible, or `null` when it may be. */
export function graphicRefusal(from: string, to: string): string | null {
  if (!isGraphicKind(from) && !isGraphicKind(to)) return null;
  if (isGraphicKind(from) && !isGraphicKind(to)) return 'editor.convert.no.graphic-other';
  if (!isGraphicKind(from) && isGraphicKind(to)) return 'editor.convert.no.graphic-other';
  if (from === 'graphic-gap-match' || to === 'graphic-gap-match')
    return 'editor.convert.no.graphic-gap-match';
  if (from === 'position-object' || to === 'position-object')
    return 'editor.convert.no.graphic-position';
  if (from === 'select-point') return 'editor.convert.no.graphic-select-point';
  return null;
}

/** The areas of an interaction with the choice element it uses, in the order they are written. */
const modelOf = (from: Source, id: string): GraphicModel =>
  readModel(from.xml, CHOICE[id] ?? 'qti-hotspot-choice');

/** An area element of another kind: same area, the attributes the new element owns. */
function asChoice(row: AreaRow, choice: ChoiceName, rowId: string): XmlElement {
  const attributes: Record<string, string> = {};
  for (const [k, v] of Object.entries(row.el.attributes)) {
    if (v === undefined) continue;
    if ((MATCH_ATTRS as readonly string[]).includes(k)) continue;
    attributes[k] = v;
  }
  attributes['identifier'] = rowId;
  if (choice === 'qti-associable-hotspot') attributes['match-max'] = '1';
  return { ...row.el, name: choice, attributes };
}

/** The children of the source with its area elements replaced by `rows` (the picture stays). */
function withRows(
  source: XmlElement,
  oldChoice: ChoiceName,
  rows: readonly XmlElement[],
): XmlNode[] {
  const out: XmlNode[] = [];
  let placed = false;
  for (const c of source.children) {
    if (c.kind === 'element' && c.name === oldChoice) {
      if (!placed) {
        out.push(...rows);
        placed = true;
      }
      continue;
    }
    out.push(c);
  }
  if (!placed) out.push(...rows);
  return out;
}

/** Carries the areas over: the new interaction element with the old prompt, picture and areas. */
function carry(from: Source, fromId: string, toId: string, attributes: Record<string, string>) {
  const model = modelOf(from, fromId);
  const choice = CHOICE[toId] ?? 'qti-hotspot-choice';
  const rows = model.rows.map((r) => asChoice(r, choice, r.id));
  const xml = createElement(
    ELEMENT[toId] as 'qti-hotspot-interaction',
    { 'response-identifier': rid(from.xml), ...attributes },
    withRows(
      from.xml,
      CHOICE[fromId] ?? 'qti-hotspot-choice',
      rows,
    ) as QtiChild<'qti-hotspot-interaction'>[],
  );
  return { model, xml, choice };
}

const FIRST_ROW = '.qe-gx-row [data-gx]';

const converted = (
  rule: string,
  xml: XmlElement,
  key: string[],
  state: Record<string, unknown>,
  keyNote: string,
): Converted => ({
  ok: true,
  xml,
  key,
  state,
  rule,
  shape: 'block',
  focus: FIRST_ROW,
  keyNote,
  dropped: 0,
});

/** The rows in key order become the key: the rows of the sheet are the correct order. */
function toOrder(from: Source, fromId: string, rule: string): Converted {
  const { model, choice } = carry(from, fromId, 'graphic-order', {});
  // The XML is written in the reading order (by position); the key is the order of the rows.
  const ordered = writeOrder(model.rows, 'position').map((r) => asChoice(r, choice, r.id));
  const xml = createElement(
    ELEMENT['graphic-order'] as 'qti-graphic-order-interaction',
    { 'response-identifier': rid(from.xml) },
    withRows(
      from.xml,
      CHOICE[fromId] ?? 'qti-hotspot-choice',
      ordered,
    ) as QtiChild<'qti-graphic-order-interaction'>[],
  );
  const key = model.rows.map((r) => r.id);
  return converted(
    rule,
    xml,
    key,
    { order: 'position', checkOrder: true },
    'editor.convert.keyNote.currentOrder',
  );
}

function toAssociate(from: Source, fromId: string, rule: string): Converted {
  const { model, xml } = carry(from, fromId, 'graphic-associate', {});
  const n = model.rows.length;
  const withMax = withAttr(xml, 'max-associations', String(Math.max(1, Math.floor(n / 2))));
  return converted(
    rule,
    withMax,
    [],
    { maxSource: 'auto', order: 'listed' },
    'editor.convert.keyNote.none',
  );
}

function toHotspot(from: Source, fromId: string, rule: string): Converted {
  const { xml } = carry(from, fromId, 'hotspot', { 'max-choices': '1' });
  return converted(rule, xml, [], { order: 'listed' }, 'editor.convert.keyNote.none');
}

/** The correct areas become scoring areas, each with `interior()` as its correct point. */
function hotspotToSelectPoint(from: Source): Converted {
  const model = modelOf(from, 'hotspot');
  const correct = new Set(from.key);
  const entries: XmlElement[] = [];
  for (const r of model.rows) {
    if (!correct.has(r.id) || !r.placed || r.area.shape === 'default') continue;
    const point = interior(r.area);
    entries.push({
      kind: 'element',
      name: 'qti-hotspot-choice',
      prefix: null,
      ns: r.el.ns,
      namespaces: {},
      attributes: {
        identifier: r.id,
        shape: r.area.shape,
        coords: serializeCoords({ ...r.area, unit: 'px' }, model.image.width, model.image.height),
        [POINT]: pointText(point),
      },
      children: [],
    });
  }
  const max = from.xml.attributes['max-choices'] ?? '1';
  const min = from.xml.attributes['min-choices'];
  const attributes = {
    'response-identifier': rid(from.xml),
    'max-choices': max,
    ...(min ? { 'min-choices': min } : {}),
  };
  const kept = from.xml.children.filter(
    (c) =>
      c.kind === 'element' &&
      (c.name === 'qti-prompt' || c.name === 'img' || c.name === 'picture' || c.name === 'object'),
  );
  const base = createElement(
    ELEMENT['select-point'] as 'qti-select-point-interaction',
    attributes,
    kept as QtiChild<'qti-select-point-interaction'>[],
  );
  const virtual = readModel(
    { ...base, children: [...base.children, ...entries] },
    'qti-hotspot-choice',
  );
  const split = splitModel(virtual);
  const row = {
    ...converted(
      'hotspot-select-point',
      split.xml,
      split.key,
      split.state,
      'editor.convert.keyNote.points',
    ),
  };
  return row;
}

const RULES: Record<string, (from: Source) => Conversion> = {
  'hotspot>graphic-order': (f) => toOrder(f, 'hotspot', 'hotspot-graphic-order'),
  'hotspot>graphic-associate': (f) => toAssociate(f, 'hotspot', 'hotspot-graphic-associate'),
  'hotspot>select-point': hotspotToSelectPoint,
  'graphic-order>hotspot': (f) => toHotspot(f, 'graphic-order', 'graphic-order-hotspot'),
  'graphic-order>graphic-associate': (f) =>
    toAssociate(f, 'graphic-order', 'graphic-order-graphic-associate'),
  'graphic-associate>hotspot': (f) =>
    toHotspot(f, 'graphic-associate', 'graphic-associate-hotspot'),
  'graphic-associate>graphic-order': (f) =>
    toOrder(f, 'graphic-associate', 'graphic-associate-graphic-order'),
};

/** The conversion between two graphic kinds, `null` when this module does not handle the pair. */
export function graphicConversion(fromId: string, to: string, from: Source): Conversion | null {
  if (!isGraphicKind(fromId) && !isGraphicKind(to)) return null;
  const refusal = graphicRefusal(fromId, to);
  if (refusal) return fail(refusal);
  const rule = RULES[`${fromId}>${to}`];
  return rule ? rule(from) : fail('editor.convert.no.generic');
}
