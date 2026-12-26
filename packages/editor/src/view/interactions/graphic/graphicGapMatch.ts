import { inlineKey } from '../inlineKey';
import {
  createElement,
  QTI_ASI_NAMESPACE,
  type QtiChild,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import type { Translate } from '../../types';
import { quoted } from '../../quoted';
import { splitPair } from '../grid';
import { h, setAttr, setText, setValue, setReadOnly } from '../dom';
import type {
  Binding,
  EditChange,
  InteractionKind,
  MenuEntry,
  RenderContext,
  TryItSpec,
} from '../kind';
import { elementsOf, isPlainText, mapChildren, textOf, withAttr, withChildren } from '../model';
import { attachMenu, registerKind } from '../registry';
import {
  altInSentence,
  type GraphicModel,
  newPlaceholder,
  pictureElement,
  readModel,
  writeModel,
} from './areas';
import { areaMenu, pictureArgs, pictureDialog } from './hotspot';
import { type GraphicSpec, type PanelApi, renderGraphic } from './panel';
import { tryPicture } from './tryPicture';

/**
 * Graphic gap match, "Drag pictures onto a picture" (grafisch.md 3, 4.2, 4.4 and 7.6). Two lists:
 * the pieces students drag (`qti-gap-img` with a picture, `qti-gap-text` with a label, each with
 * `match-max`) and the drop areas (`qti-associable-hotspot`, the rows of the shared panel). The key
 * is a set of directed pairs "piece area". `max-associations` is always written: the sum of the
 * `match-max` of the areas, or 0 when one of them is 0 (ADR 0027 point 2, ADR 0026 correction), and
 * it follows them while the author did not set it. `match-max` follows the key (MINMAX-03).
 */

const GGM = 'qti-graphic-gap-match-interaction' as const;
const AREA = 'qti-associable-hotspot' as const;
const PIECE_NAMES: ReadonlySet<string> = new Set(['qti-gap-img', 'qti-gap-text']);

const idOf = (el: XmlElement): string => el.attributes['identifier'] ?? '';
const num = (v: string | undefined, fallback: number): number => {
  const n = Number.parseInt(v ?? '', 10);
  return Number.isNaN(n) ? fallback : n;
};

// ---- pieces ---------------------------------------------------------------------------------------

export interface Piece {
  id: string;
  form: 'img' | 'text';
  el: XmlElement;
  /** The label of a text piece; for a picture its description. */
  text: string;
  src: string;
  /** A picture without a description (ALT-01). */
  undescribed: boolean;
}

const isPiece = (c: XmlNode): c is XmlElement => c.kind === 'element' && PIECE_NAMES.has(c.name);

const imgOf = (el: XmlElement): XmlElement | undefined =>
  elementsOf(el, 'img')[0] ?? elementsOf(el, 'object')[0];

export function piecesOf(xml: XmlElement): Piece[] {
  return xml.children.filter(isPiece).map((el): Piece => {
    if (el.name === 'qti-gap-text') {
      return { id: idOf(el), form: 'text', el, text: textOf(el), src: '', undescribed: false };
    }
    const img = imgOf(el);
    const alt = img?.name === 'object' ? textOf(img).trim() : (img?.attributes['alt'] ?? '');
    return {
      id: idOf(el),
      form: 'img',
      el,
      text: alt,
      src: (img?.name === 'object' ? img.attributes['data'] : img?.attributes['src']) ?? '',
      undescribed: alt.trim() === '',
    };
  });
}

/** `P1`, `P2`, ...: not used by a piece or an area, not the response identifier. */
export function freePieceId(xml: XmlElement): string {
  const used = new Set([
    ...piecesOf(xml).map((p) => p.id),
    ...elementsOf(xml, AREA).map(idOf),
    xml.attributes['response-identifier'] ?? '',
    'SCORE',
    'MAXSCORE',
  ]);
  for (let n = 1; ; n += 1) {
    const id = `P${String(n)}`;
    if (!used.has(id)) return id;
  }
}

const raw = (
  name: string,
  attributes: Record<string, string>,
  children: XmlNode[] = [],
): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: QTI_ASI_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});

function pieceElement(
  id: string,
  spec: { form: 'text'; text: string } | { form: 'img'; src: string; alt?: string },
): XmlElement {
  if (spec.form === 'text') {
    return withChildren(
      createElement('qti-gap-text', { identifier: id, 'match-max': '1' }, []),
      spec.text === '' ? [] : [{ kind: 'text', value: spec.text }],
    );
  }
  const alt = spec.alt ?? '';
  const img = raw('img', {
    src: spec.src,
    alt,
    ...(alt === '' ? { 'data-qte-needs-description': 'true' } : {}),
  });
  return createElement('qti-gap-img', { identifier: id, 'match-max': '1' }, [
    img,
  ] as unknown as QtiChild<'qti-gap-img'>[]);
}

/** The XML with the pieces mapped (`null` drops one); everything else stays where it was. */
function mapPieces(
  xml: XmlElement,
  fn: (el: XmlElement, index: number) => XmlElement | null,
): XmlElement {
  let n = 0;
  const children: XmlNode[] = [];
  for (const c of xml.children) {
    if (isPiece(c)) {
      const out = fn(c, n);
      n += 1;
      if (out) children.push(out);
    } else children.push(c);
  }
  return withChildren(xml, children);
}

/** A new piece after the last one (or after the picture). */
export function addPiece(
  xml: XmlElement,
  spec: { form: 'text'; text?: string } | { form: 'img'; src: string; alt?: string },
): { xml: XmlElement; id: string } {
  const id = freePieceId(xml);
  const el = pieceElement(
    id,
    spec.form === 'text'
      ? { form: 'text', text: spec.text ?? '' }
      : { form: 'img', src: spec.src, alt: spec.alt ?? '' },
  );
  const children = [...xml.children];
  let at = -1;
  children.forEach((c, i) => {
    if (isPiece(c)) at = i;
  });
  if (at < 0)
    at = children.findIndex(
      (c) => c.kind === 'element' && (c.name === 'img' || c.name === 'picture'),
    );
  children.splice(at + 1, 0, el);
  return { xml: withChildren(xml, children), id };
}

/** The last piece cannot go. Pairs of the removed piece go from the key. */
export function removePiece(
  xml: XmlElement,
  key: readonly string[],
  id: string,
): EditChange | null {
  if (piecesOf(xml).length <= 1) return null;
  const next = mapPieces(xml, (el) => (idOf(el) === id ? null : el));
  return { xml: next, key: normalizeKey(next, key), step: true };
}

export function movePiece(xml: XmlElement, id: string, direction: -1 | 1): XmlElement | null {
  const pieces = piecesOf(xml);
  const from = pieces.findIndex((p) => p.id === id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= pieces.length) return null;
  const order = pieces.map((p) => p.el);
  const moved = order.splice(from, 1)[0];
  if (!moved) return null;
  order.splice(to, 0, moved);
  return mapPieces(xml, (_el, i) => order[i] ?? null);
}

/** A copy of a piece right after it, with a new identifier and no pairs. */
export function duplicatePiece(
  xml: XmlElement,
  id: string,
): { xml: XmlElement; id: string } | null {
  const piece = piecesOf(xml).find((p) => p.id === id);
  if (!piece) return null;
  const copyId = freePieceId(xml);
  const copy = withAttr(piece.el, 'identifier', copyId);
  let placed = false;
  const children: XmlNode[] = [];
  for (const c of xml.children) {
    children.push(c);
    if (!placed && c === piece.el) {
      children.push(copy);
      placed = true;
    }
  }
  return placed ? { xml: withChildren(xml, children), id: copyId } : null;
}

/** Text of a label piece, or the description of a picture piece (empty: undescribed, ALT-01). */
export function setPieceText(xml: XmlElement, id: string, value: string): XmlElement {
  return mapPieces(xml, (el) => {
    if (idOf(el) !== id) return el;
    if (el.name === 'qti-gap-text') {
      return isPlainText(el) ? withChildren(el, value === '' ? [] : [{ kind: 'text', value }]) : el;
    }
    return withChildren(
      el,
      el.children.map((c) => {
        if (c.kind !== 'element' || c.name !== 'img') return c;
        return withAttr(
          withAttr(c, 'alt', value),
          'data-qte-needs-description',
          value.trim() === '' ? 'true' : null,
        );
      }),
    );
  });
}

export function setPieceSrc(xml: XmlElement, id: string, value: string): XmlElement {
  return mapPieces(xml, (el) =>
    idOf(el) === id && el.name === 'qti-gap-img'
      ? withChildren(
          el,
          el.children.map((c) =>
            c.kind === 'element' && c.name === 'img' ? withAttr(c, 'src', value) : c,
          ),
        )
      : el,
  );
}

/** The file and description of a picture piece, or `null` for a label (and for a piece without a picture). */
export function piecePictureOf(xml: XmlElement, id: string): { src: string; alt: string } | null {
  const piece = piecesOf(xml).find((p) => p.id === id);
  const img = piece?.form === 'img' ? elementsOf(piece.el, 'img')[0] : undefined;
  return img ? { src: img.attributes['src'] ?? '', alt: img.attributes['alt'] ?? '' } : null;
}

/** A picture piece with another file and description; its identifier, its pairs and its other attributes stay. */
export function setPiecePicture(
  xml: XmlElement,
  id: string,
  picture: { src: string; alt: string },
): XmlElement {
  return mapPieces(xml, (el) =>
    idOf(el) === id && el.name === 'qti-gap-img'
      ? withChildren(
          el,
          el.children.map((c) =>
            c.kind === 'element' && c.name === 'img'
              ? withAttr(
                  withAttr(withAttr(c, 'src', picture.src), 'alt', picture.alt),
                  'data-qte-needs-description',
                  picture.alt.trim() === '' ? 'true' : null,
                )
              : c,
          ),
        )
      : el,
  );
}

export function setPieceAttr(
  xml: XmlElement,
  id: string,
  name: string,
  value: string | null,
): XmlElement {
  return mapPieces(xml, (el) => (idOf(el) === id ? withAttr(el, name, value) : el));
}

export function setAreaAttr(
  xml: XmlElement,
  id: string,
  name: string,
  value: string | null,
): XmlElement {
  return mapChildren(xml, (c) => (idOf(c) === id ? withAttr(c, name, value) : c), AREA);
}

// ---- the key and max-associations --------------------------------------------------------------

/** Pairs that still refer to a piece and an area, in the order of the lists, without doubles. */
export function normalizeKey(xml: XmlElement, key: readonly string[]): string[] {
  const pieces = piecesOf(xml).map((p) => p.id);
  const areas = elementsOf(xml, AREA).map(idOf);
  const out: string[] = [];
  for (const value of key) {
    const pair = splitPair(value);
    if (!pair || !pieces.includes(pair[0]) || !areas.includes(pair[1])) continue;
    const v = `${pair[0]} ${pair[1]}`;
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

export const pairOf = (v: string): [string, string] | null => splitPair(v);

/** `max-associations` as written; the spec default is 1, 0 is any number. */
export const maxAssociations = (xml: XmlElement): number =>
  num(xml.attributes['max-associations'], 1);

/** What `max-associations` follows: the sum of the `match-max` of the areas; one 0 makes it 0. */
export function derivedMax(xml: XmlElement): number {
  const areas = elementsOf(xml, AREA);
  const maxes = areas.map((a) => num(a.attributes['match-max'], 1));
  if (maxes.includes(0)) return 0;
  return Math.max(
    1,
    maxes.reduce((a, b) => a + b, 0),
  );
}

/** `auto` while the maximum is what it would be by itself; `author` once the author set it. */
export function maxSource(
  xml: XmlElement,
  state: Readonly<Record<string, unknown>>,
): 'auto' | 'author' {
  if (state['maxSource'] === 'auto' || state['maxSource'] === 'author') return state['maxSource'];
  // ADR 0026 section 3: a file without the attribute counts the areas.
  if (xml.attributes['max-associations'] === undefined) return 'auto';
  return maxAssociations(xml) === derivedMax(xml) ? 'auto' : 'author';
}

/** `max-associations` follows the areas while `auto`; it is always written (ADR 0026). */
export function finishXml(
  next: XmlElement,
  before: XmlElement,
  state: Readonly<Record<string, unknown>>,
): XmlElement {
  const follow = maxSource(before, state) === 'auto';
  if (follow) return withAttr(next, 'max-associations', String(derivedMax(next)));
  return next.attributes['max-associations'] === undefined
    ? withAttr(next, 'max-associations', String(maxAssociations(next)))
    : next;
}

export interface PairResult {
  change: EditChange;
  on: boolean;
  /** Pieces or areas whose `match-max` went up so the pair fits (MINMAX-03). */
  raised: { id: string; count: number }[];
  /** More pairs than `max-associations` allows (a warning, never a refusal). */
  overMax: number | null;
}

/** Toggles the pair `piece area`. `match-max` goes up with the key; `max-associations` follows. */
export function togglePair(
  xml: XmlElement,
  key: readonly string[],
  state: Readonly<Record<string, unknown>>,
  pieceId: string,
  areaId: string,
): PairResult {
  const wanted = normalizeKey(xml, [`${pieceId} ${areaId}`])[0];
  const has = wanted !== undefined && key.includes(wanted);
  const nextKey = !wanted ? [...key] : has ? key.filter((k) => k !== wanted) : [...key, wanted];
  let next = xml;
  const raised: PairResult['raised'] = [];
  if (!has && wanted) {
    const bump = (id: string, count: number, set: (id: string, v: string) => XmlElement) => {
      const el = [...elementsOf(next, AREA), ...piecesOf(next).map((p) => p.el)].find(
        (c) => idOf(c) === id,
      );
      const max = num(el?.attributes['match-max'], 1);
      if (max > 0 && count > max) {
        next = set(id, String(count));
        raised.push({ id, count });
      }
    };
    const pieceCount = nextKey.filter((v) => splitPair(v)?.[0] === pieceId).length;
    const areaCount = nextKey.filter((v) => splitPair(v)?.[1] === areaId).length;
    bump(pieceId, pieceCount, (id, v) => setPieceAttr(next, id, 'match-max', v));
    bump(areaId, areaCount, (id, v) => setAreaAttr(next, id, 'match-max', v));
  }
  const pairs = normalizeKey(next, nextKey);
  const finished = finishXml(next, xml, state);
  const max = maxAssociations(finished);
  return {
    change: { xml: finished, key: pairs, step: true },
    on: !has,
    raised,
    overMax: max !== 0 && pairs.length > max ? max : null,
  };
}

/** "Each picture can be used / Each drop area takes": `match-max` of every piece or every area. */
export function setAllMatchMax(
  xml: XmlElement,
  state: Readonly<Record<string, unknown>>,
  which: 'pieces' | 'areas',
  value: number,
): XmlElement {
  const next =
    which === 'pieces'
      ? mapPieces(xml, (el) => withAttr(el, 'match-max', String(value)))
      : mapChildren(xml, (c) => withAttr(c, 'match-max', String(value)), AREA);
  return finishXml(next, xml, state);
}

/** The author sets the maximum number of pairs: the page stops following the areas. */
export function setMaxAssociations(
  xml: XmlElement,
  key: readonly string[],
  value: number,
): EditChange {
  return {
    xml: withAttr(xml, 'max-associations', String(value)),
    key: [...key],
    state: { maxSource: 'author' },
    step: true,
  };
}

/** "Let it follow the areas again". */
export function followAreas(xml: XmlElement, key: readonly string[]): EditChange {
  return {
    xml: withAttr(xml, 'max-associations', String(derivedMax(xml))),
    key: [...key],
    state: { maxSource: 'auto' },
    step: true,
  };
}

export function setMinAssociations(xml: XmlElement, value: number): XmlElement {
  return withAttr(xml, 'min-associations', value > 0 ? String(value) : null);
}

// ---- creating -------------------------------------------------------------------------------------

/**
 * A new graphic gap match: prompt, picture, the pieces (the pictures ticked in the insert dialog,
 * each still without a description (ALT-01), else one label "Label") and one drop area that is not
 * drawn yet (the placeholder).
 */
export function createGraphicGapMatch(
  responseIdentifier: string,
  args: Record<string, unknown> = {},
): { xml: XmlElement; key: string[] } {
  const sources = Array.isArray(args['pieces'])
    ? (args['pieces'] as unknown[]).filter(
        (s): s is string => typeof s === 'string' && s.trim() !== '',
      )
    : [];
  let xml: XmlElement = createElement(GGM, { 'response-identifier': responseIdentifier }, [
    createElement('qti-prompt', {}, []),
    pictureElement(pictureArgs(args)),
  ] as unknown as QtiChild<typeof GGM>[]);
  if (sources.length === 0) xml = addPiece(xml, { form: 'text', text: 'Label' }).xml;
  for (const src of sources) xml = addPiece(xml, { form: 'img', src: src.trim() }).xml;
  // The placeholder area follows the pieces (XSD order: pieces, then areas).
  const model = readModel(xml, AREA);
  const area = newPlaceholder(model);
  const written = writeModel({ ...model, rows: [area] }, 'listed');
  const ordered = withChildren(written, [
    ...written.children.filter((c) => !(c.kind === 'element' && c.name === AREA)),
    ...written.children.filter((c) => c.kind === 'element' && c.name === AREA),
  ]);
  return { xml: withAttr(ordered, 'max-associations', String(derivedMax(ordered))), key: [] };
}

function declare(): Binding {
  return { baseType: 'directedPair', cardinality: 'multiple' };
}

// ---- names for messages (E2) -------------------------------------------------------------------

export function pieceName(t: Translate, xml: XmlElement, id: string): string {
  const pieces = piecesOf(xml);
  const index = pieces.findIndex((p) => p.id === id);
  const piece = pieces[index];
  if (piece?.text.trim()) return quoted(t, piece.text.trim());
  return t(
    piece?.form === 'img'
      ? 'editor.graphic.gap.placeholderPicture'
      : 'editor.graphic.gap.placeholderLabel',
    { n: index + 1 },
  );
}

export function areaName(t: Translate, model: GraphicModel, id: string): string {
  const index = model.rows.findIndex((r) => r.id === id);
  const row = model.rows[index];
  return row?.name.trim()
    ? quoted(t, row.name.trim())
    : t('editor.graphic.row.placeholderName', { n: index + 1 });
}

// ---- the panel spec ----------------------------------------------------------------------------

const spec: GraphicSpec = {
  id: 'graphic-gap-match',
  choice: AREA,
  canvasKind: 'areas',
  defaultOrder: 'listed',
  noWholePicture: true,
  canvasExtra: (api) => {
    const pieces = piecesOf(api.ctx.xml);
    return {
      pieces: api.ctx.key.flatMap((v, i) => {
        const pair = splitPair(v);
        const piece = pair ? pieces.find((p) => p.id === pair[0]) : undefined;
        return pair && piece
          ? [
              {
                id: `${pair[0]}-${pair[1]}-${String(i)}`,
                areaId: pair[1],
                label: piece.text.trim() || piece.id,
              },
            ]
          : [];
      }),
    };
  },
  keyAfter: (after, key) => normalizeKey(after.xml, key),
  xmlAfter: (after, before, state) => finishXml(after.xml, before.xml, state),
  section: (host, api) => {
    renderSection(host, api);
  },
  summary(t, model, key) {
    const picture = model.image.alt.trim()
      ? t('editor.graphic.pictureOf', { alt: altInSentence(model.image.alt) })
      : t('editor.graphic.pictureNoAlt');
    return t('editor.graphic.graphic-gap-match.summary', {
      picture,
      areas: model.rows.length,
      pieces: piecesOf(model.xml).length,
      correct: key.length,
    });
  },
};

// ---- the section: pieces and the grid of pairs ------------------------------------------------------

const apis = new WeakMap<HTMLElement, PanelApi>();
const cursor = new WeakMap<HTMLElement, { piece: string; area: string }>();
const structure = new WeakMap<HTMLElement, string>();

const pieceInput = (id: string) => `.qe-gg-piece[data-id="${CSS.escape(id)}"] [data-gg="text"]`;
const cellSelector = (piece: string, area: string) =>
  `[data-gg-cell][data-piece="${CSS.escape(piece)}"][data-area="${CSS.escape(area)}"]`;

function buildSection(host: HTMLElement, api: PanelApi): HTMLElement {
  const root = h('div', 'qe-gg');
  const head = h('h3', 'qe-gg-head', { id: `${api.ctx.uid}-pieces` });
  const list = h('ol', 'qe-gg-pieces', { 'aria-labelledby': `${api.ctx.uid}-pieces` });
  const adders = h('div', 'qe-gg-add');
  const addText = h('button', 'qe-gg-add-text', { type: 'button', 'data-gg': 'add-text' });
  const newSrc = h('input', 'qe-gg-new-src', { type: 'text', 'data-gg': 'new-src' });
  const addImg = h('button', 'qe-gg-add-img', { type: 'button', 'data-gg': 'add-img' });
  // "Choose file…" like Insert > Picture: the same dialog, with the file and its description (ux-jury P1-1).
  const choose = h('button', 'qe-gg-choose', {
    type: 'button',
    'data-gg': 'choose',
    'data-control-id': 'graphic.gap.chooseFile',
  });
  adders.append(addText, choose, newSrc, addImg);
  const gridHost = h('div', 'qe-gg-gridhost');
  root.append(head, list, adders, gridHost);
  host.replaceChildren(root);
  apis.set(root, api);

  const live = () => apis.get(root);
  const rows = () => Array.from(list.querySelectorAll<HTMLInputElement>('[data-gg="text"]'));

  const addPieceNow = (
    a: PanelApi,
    spec: Parameters<typeof addPiece>[1],
    announceKey: string,
  ): void => {
    const made = addPiece(a.ctx.xml, spec);
    const n = piecesOf(made.xml).length;
    a.ctx.edit({
      xml: made.xml,
      key: [...a.ctx.key],
      step: true,
      focus: pieceInput(made.id),
      announce: a.ctx.t(announceKey, { n }),
    });
  };

  addText.addEventListener('click', () => {
    const a = live();
    if (a) addPieceNow(a, { form: 'text', text: '' }, 'editor.graphic.gap.pieceAddedLabel');
  });
  addImg.addEventListener('click', () => {
    const a = live();
    if (!a) return;
    const src = newSrc.value.trim();
    if (src === '') {
      a.say(a.ctx.t('editor.graphic.gap.needsSource'));
      newSrc.focus();
      return;
    }
    newSrc.value = '';
    addPieceNow(a, { form: 'img', src }, 'editor.graphic.gap.pieceAddedPicture');
  });
  choose.addEventListener('click', () => {
    live()?.ctx.pickPicture?.('');
  });
  newSrc.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addImg.click();
    }
  });

  list.addEventListener('input', (e) => {
    const input = e.target;
    const a = live();
    const id = (input as HTMLElement).closest<HTMLElement>('.qe-gg-piece')?.dataset['id'];
    if (!a || !(input instanceof HTMLInputElement) || !id) return;
    a.ctx.edit({ xml: setPieceText(a.ctx.xml, id, input.value) });
  });
  list.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const change = target.closest<HTMLElement>('[data-gg="change"]');
    const a = live();
    if (change && a) {
      const pieceId = change.closest<HTMLElement>('.qe-gg-piece')?.dataset['id'];
      if (pieceId) a.ctx.pickPicture?.(pieceId);
      return;
    }
    const button = target.closest<HTMLElement>('[data-gg="remove"]');
    const id = button?.closest<HTMLElement>('.qe-gg-piece')?.dataset['id'];
    if (!button || !id || !a) return;
    removeNow(a, id);
  });
  const removeNow = (a: PanelApi, id: string) => {
    const name = pieceName(a.ctx.t, a.ctx.xml, id);
    const change = removePiece(a.ctx.xml, a.ctx.key, id);
    if (!change) {
      a.say(a.ctx.t('editor.graphic.gap.lastPiece'));
      return;
    }
    const inputs = rows();
    const at = inputs.findIndex((i) => i.closest('.qe-gg-piece')?.getAttribute('data-id') === id);
    const near = inputs[at - 1] ?? inputs[at + 1];
    const nearId = near?.closest<HTMLElement>('.qe-gg-piece')?.dataset['id'];
    a.ctx.edit({
      ...change,
      ...(nearId ? { focus: pieceInput(nearId) } : {}),
      announce: a.ctx.t('editor.graphic.gap.pieceRemoved', {
        name,
        count: piecesOf(change.xml ?? a.ctx.xml).length,
      }),
    });
  };

  root.addEventListener('keydown', (e) => {
    const a = live();
    const target = e.target;
    if (!a || !(target instanceof HTMLElement)) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      a.ctx.selectObject();
      return;
    }
    const pieceRow = target.closest<HTMLElement>('.qe-gg-piece');
    const id = pieceRow?.dataset['id'];
    if (id && e.key === 'F10' && e.shiftKey) {
      e.preventDefault();
      a.ctx.openMenu(target);
      return;
    }
    if (id && target instanceof HTMLInputElement && target.dataset['gg'] === 'text') {
      const inputs = rows();
      const at = inputs.indexOf(target);
      if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const moved = movePiece(a.ctx.xml, id, e.key === 'ArrowUp' ? -1 : 1);
        if (!moved) {
          a.say(
            a.ctx.t(
              e.key === 'ArrowUp' ? 'editor.page.cmd.alreadyTop' : 'editor.page.cmd.alreadyBottom',
            ),
          );
          return;
        }
        const index = piecesOf(moved).findIndex((p) => p.id === id) + 1;
        a.ctx.edit({
          xml: moved,
          key: [...a.ctx.key],
          step: true,
          focus: pieceInput(id),
          announce: a.ctx.t('editor.graphic.gap.pieceMoved', {
            name: pieceName(a.ctx.t, a.ctx.xml, id),
            i: index,
            n: piecesOf(moved).length,
          }),
        });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const next = inputs[at + 1];
        if (next) next.focus();
        else addPieceNow(a, { form: 'text', text: '' }, 'editor.graphic.gap.pieceAddedLabel');
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const to = inputs[at + (e.key === 'ArrowDown' ? 1 : -1)];
        if (to) {
          e.preventDefault();
          to.focus();
        }
      } else if (e.key === 'Backspace' && target.value === '') {
        const piece = piecesOf(a.ctx.xml).find((p) => p.id === id);
        if (piece?.form === 'text' && piecesOf(a.ctx.xml).length > 1) {
          e.preventDefault();
          removeNow(a, id);
        }
      }
      return;
    }
    if (target instanceof HTMLInputElement && target.dataset['ggCell'] !== undefined) {
      gridKey(a, root, target, e);
    }
  });

  gridHost.addEventListener('change', (e) => {
    const box = e.target;
    const a = live();
    if (!a || !(box instanceof HTMLInputElement) || box.dataset['ggCell'] === undefined) return;
    const piece = box.dataset['piece'] ?? '';
    const area = box.dataset['area'] ?? '';
    const result = togglePair(a.ctx.xml, a.ctx.key, a.ctx.state, piece, area);
    const { t } = a.ctx;
    const model = readModel(a.ctx.xml, AREA);
    const said = t(result.on ? 'editor.graphic.gap.pairAdded' : 'editor.graphic.gap.pairRemoved', {
      piece: pieceName(t, a.ctx.xml, piece),
      area: areaName(t, model, area),
      n: result.change.key?.length ?? 0,
    });
    const extra = result.raised
      .map((r) =>
        t('editor.graphic.gap.matchMaxRaised', {
          name: piecesOf(a.ctx.xml).some((p) => p.id === r.id)
            ? pieceName(t, a.ctx.xml, r.id)
            : areaName(t, model, r.id),
          count: r.count,
        }),
      )
      .join(' ');
    const over =
      result.overMax !== null ? t('editor.graphic.gap.overMax', { max: result.overMax }) : '';
    a.ctx.edit({
      ...result.change,
      focus: cellSelector(piece, area),
      announce: [said, extra, over].filter(Boolean).join(' '),
    });
  });
  return root;
}

/** Arrows move between cells (one tab stop); Enter toggles like Space; Esc is handled by the section. */
function gridKey(a: PanelApi, root: HTMLElement, box: HTMLInputElement, e: KeyboardEvent): void {
  const pieces = piecesOf(a.ctx.xml).map((p) => p.id);
  const areas = readModel(a.ctx.xml, AREA).rows.map((r) => r.id);
  let r = pieces.indexOf(box.dataset['piece'] ?? '');
  let c = areas.indexOf(box.dataset['area'] ?? '');
  if (e.key === 'Enter') {
    e.preventDefault();
    box.click();
    return;
  }
  const arrows: Record<string, [number, number]> = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  };
  const move = arrows[inlineKey(e)];
  if (!move) return;
  e.preventDefault();
  const nr = r + move[0];
  const nc = c + move[1];
  if (nr < 0 || nc < 0 || nr >= pieces.length || nc >= areas.length) {
    a.say(
      a.ctx.t(
        nr < 0
          ? 'editor.graphic.gap.firstRow'
          : nc < 0
            ? 'editor.graphic.gap.firstColumn'
            : nr >= pieces.length
              ? 'editor.graphic.gap.lastRow'
              : 'editor.graphic.gap.lastColumn',
      ),
    );
    return;
  }
  r = nr;
  c = nc;
  const piece = pieces[r] ?? '';
  const area = areas[c] ?? '';
  cursor.set(root, { piece, area });
  for (const cell of Array.from(root.querySelectorAll<HTMLInputElement>('[data-gg-cell]')))
    cell.tabIndex = cell.dataset['piece'] === piece && cell.dataset['area'] === area ? 0 : -1;
  root.querySelector<HTMLElement>(cellSelector(piece, area))?.focus();
}

function renderSection(host: HTMLElement, api: PanelApi): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-gg') ?? buildSection(host, api);
  apis.set(root, api);
  const { t } = api.ctx;
  const pieces = piecesOf(api.ctx.xml);
  const model = api.model;
  const head = root.querySelector<HTMLElement>('.qe-gg-head');
  const list = root.querySelector<HTMLElement>('.qe-gg-pieces');
  const addText = root.querySelector<HTMLElement>('[data-gg="add-text"]');
  const newSrc = root.querySelector<HTMLInputElement>('[data-gg="new-src"]');
  const addImg = root.querySelector<HTMLElement>('[data-gg="add-img"]');
  const choose = root.querySelector<HTMLElement>('[data-gg="choose"]');
  const gridHost = root.querySelector<HTMLElement>('.qe-gg-gridhost');
  if (!head || !list || !addText || !newSrc || !addImg || !choose || !gridHost) return;

  setText(head, t('editor.graphic.gap.piecesHead'));
  setText(addText, t('editor.graphic.gap.addLabel'));
  setText(addImg, t('editor.graphic.gap.addPicture'));
  setText(choose, t('editor.graphic.dialog.chooseFile'));
  setAttr(newSrc, 'aria-label', t('editor.graphic.gap.newSource'));
  setAttr(newSrc, 'placeholder', t('editor.graphic.gap.newSource'));

  // The pieces: reuse the rows (R1), the input keeps the caret.
  const existing = new Map<string, HTMLElement>();
  for (const child of Array.from(list.children))
    if (child instanceof HTMLElement && child.dataset['id'] !== undefined)
      existing.set(child.dataset['id'], child);
  const wanted: HTMLElement[] = [];
  pieces.forEach((piece, i) => {
    let li = existing.get(piece.id);
    if (li) existing.delete(piece.id);
    else {
      li = h('li', 'qe-gg-piece', { 'data-id': piece.id });
      li.append(
        h('span', 'qe-gg-num', { 'aria-hidden': 'true' }),
        h('span', 'qe-gg-kind', { 'aria-hidden': 'true' }),
        h('input', 'qe-gg-text', { type: 'text', 'data-gg': 'text' }),
        h('button', 'qe-gg-change', {
          type: 'button',
          'data-gg': 'change',
          'data-control-id': 'graphic.gap.pieceChange',
        }),
        h('button', 'qe-gg-remove', { type: 'button', 'data-gg': 'remove' }),
      );
    }
    const num = li.querySelector<HTMLElement>('.qe-gg-num');
    const kind = li.querySelector<HTMLElement>('.qe-gg-kind');
    const input = li.querySelector<HTMLInputElement>('[data-gg="text"]');
    const remove = li.querySelector<HTMLElement>('[data-gg="remove"]');
    const change = li.querySelector<HTMLElement>('[data-gg="change"]');
    if (num && kind && input && remove && change) {
      const label = pieceName(t, api.ctx.xml, piece.id);
      setText(num, String(i + 1));
      setText(
        kind,
        t(piece.form === 'img' ? 'editor.graphic.gap.kindPicture' : 'editor.graphic.gap.kindLabel'),
      );
      setValue(input, piece.text);
      setReadOnly(input, piece.form === 'text' && !isPlainText(piece.el), t);
      setAttr(
        input,
        'aria-label',
        t(
          piece.form === 'img'
            ? 'editor.graphic.gap.pictureLabel'
            : 'editor.graphic.gap.labelLabel',
          {
            n: i + 1,
          },
        ),
      );
      setAttr(
        input,
        'placeholder',
        t(
          piece.form === 'img'
            ? 'editor.graphic.gap.describePicture'
            : 'editor.graphic.gap.labelPlaceholder',
        ),
      );
      input.classList.toggle('qe-gg-undescribed', piece.form === 'img' && piece.undescribed);
      li.classList.toggle('qe-gg-needs-description', piece.form === 'img' && piece.undescribed);
      change.hidden = piece.form !== 'img';
      setText(change, t('editor.graphic.gap.changePicture'));
      setAttr(change, 'aria-label', t('editor.graphic.gap.changePictureOf', { name: label }));
      setAttr(remove, 'aria-label', t('editor.graphic.gap.removePiece', { name: label }));
      setText(remove, t('editor.graphic.gap.remove'));
      if (pieces.length <= 1) {
        setAttr(remove, 'aria-disabled', 'true');
        setAttr(remove, 'title', t('editor.graphic.gap.lastPiece'));
      } else {
        remove.removeAttribute('aria-disabled');
        remove.removeAttribute('title');
      }
    }
    wanted.push(li);
  });
  for (const li of existing.values()) li.remove();
  wanted.forEach((li, i) => {
    if (list.children[i] !== li) list.insertBefore(li, list.children[i] ?? null);
  });

  // The grid of correct pairs: a native table with native checkboxes (3a E3, no role=grid).
  const signature = JSON.stringify([
    pieces.map((p) => [p.id, p.text]),
    model.rows.map((r) => [r.id, r.name]),
  ]);
  const checked = new Set(api.ctx.key);
  let table = gridHost.querySelector<HTMLTableElement>('table');
  if (!table || structure.get(gridHost) !== signature) {
    const focused = gridHost.contains(document.activeElement)
      ? (document.activeElement as HTMLElement | null)
      : null;
    const keep = focused?.matches('[data-gg-cell]')
      ? { piece: focused.dataset['piece'] ?? '', area: focused.dataset['area'] ?? '' }
      : null;
    structure.set(gridHost, signature);
    table = h('table', 'qe-gg-grid');
    const caption = h('caption', 'qe-gg-caption');
    caption.textContent = t('editor.graphic.gap.gridCaption');
    const thead = h('thead', '');
    const hr = h('tr', '');
    const corner = h('th', 'qe-gg-corner', { scope: 'col' });
    corner.textContent = t('editor.graphic.gap.gridCorner');
    hr.append(corner);
    model.rows.forEach((row) => {
      const th = h('th', 'qe-gg-col', { scope: 'col' });
      th.textContent = row.name.trim() || areaName(t, model, row.id).replace(/[“”]/g, '');
      hr.append(th);
    });
    thead.append(hr);
    const tbody = h('tbody', '');
    const start = cursor.get(root) ?? { piece: pieces[0]?.id ?? '', area: model.rows[0]?.id ?? '' };
    pieces.forEach((piece) => {
      const tr = h('tr', '');
      const th = h('th', 'qe-gg-row', { scope: 'row' });
      th.textContent =
        piece.text.trim() || pieceName(t, api.ctx.xml, piece.id).replace(/[“”]/g, '');
      tr.append(th);
      model.rows.forEach((row) => {
        const td = h('td', '');
        const box = h('input', 'qe-gg-cell', {
          type: 'checkbox',
          'data-gg-cell': '',
          'data-piece': piece.id,
          'data-area': row.id,
        });
        box.tabIndex = start.piece === piece.id && start.area === row.id ? 0 : -1;
        td.append(box);
        tr.append(td);
      });
      tbody.append(tr);
    });
    table.append(caption, thead, tbody);
    gridHost.replaceChildren(table);
    if (keep) root.querySelector<HTMLElement>(cellSelector(keep.piece, keep.area))?.focus();
  }
  for (const box of Array.from(table.querySelectorAll<HTMLInputElement>('[data-gg-cell]'))) {
    const piece = box.dataset['piece'] ?? '';
    const area = box.dataset['area'] ?? '';
    const on = checked.has(`${piece} ${area}`);
    if (box.checked !== on) box.checked = on;
    setAttr(
      box,
      'aria-label',
      t('editor.graphic.gap.cellLabel', {
        piece: pieceName(t, api.ctx.xml, piece),
        area: areaName(t, model, area),
      }),
    );
  }
  gridHost.hidden = false;
}

// ---- Try it: pick a piece, then an area --------------------------------------------------------------

const tryIt: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    const model = readModel(xml, AREA);
    const pieces = piecesOf(xml);
    const given: string[] = [];
    let chosen: string | null = null;
    const root = h('div', 'qe-try-gg');
    const pieceGroup = h('div', 'qe-try-set', {
      role: 'group',
      'aria-label': t('editor.graphic.gap.try.pieces'),
    });
    // What went where is on the picture; the line says it to a screen reader only.
    const status = h('p', 'qe-try-gg-pairs qe-sr');
    const nameOfPiece = (p: Piece) =>
      p.text.trim() || t('editor.graphic.gap.placeholderPicture', { n: pieces.indexOf(p) + 1 });
    const nameOfArea = (id: string) => areaName(t, model, id).replace(/[“”]/g, '');
    const redraw = () => {
      for (const b of Array.from(pieceGroup.querySelectorAll('button')))
        b.setAttribute('aria-pressed', b.dataset['id'] === chosen ? 'true' : 'false');
      status.textContent = given
        .map((v) => {
          const pair = splitPair(v);
          const piece = pair ? pieces.find((p) => p.id === pair[0]) : undefined;
          return pair && piece
            ? t('editor.arrowPair', { from: nameOfPiece(piece), to: nameOfArea(pair[1]) })
            : '';
        })
        .filter(Boolean)
        .join('; ');
      for (const a of picture.areas) {
        const here = given
          .map((v) => splitPair(v))
          .filter((pair) => pair?.[1] === a.id)
          .map((pair) => pieces.find((p) => p.id === pair?.[0]))
          .filter((p): p is Piece => p !== undefined);
        picture.mark(a.id, here.length ? here.map(nameOfPiece).join(', ') : null);
      }
    };
    for (const piece of pieces) {
      const b = h('button', 'qe-try-area', {
        type: 'button',
        'data-id': piece.id,
        'aria-pressed': 'false',
      });
      b.textContent = nameOfPiece(piece);
      b.addEventListener('click', () => {
        chosen = chosen === piece.id ? null : piece.id;
        redraw();
      });
      pieceGroup.append(b);
    }
    const picture = tryPicture(
      t,
      model.image,
      model.rows,
      `${t('editor.graphic.try.label', { alt: altInSentence(model.image.alt) })} ${t('editor.graphic.gap.try.areas')}`,
      (id) => {
        if (!chosen) return;
        const v = `${chosen} ${id}`;
        const at = given.indexOf(v);
        if (at >= 0) given.splice(at, 1);
        else given.push(v);
        chosen = null;
        redraw();
      },
    );
    root.append(pieceGroup, picture.root, status);
    host.append(root);
    return {
      given: () => [...given],
      fill: () => {
        given.splice(0, given.length, ...ctx.key);
        chosen = null;
        redraw();
      },
    };
  },
};

export const graphicGapMatchKind: InteractionKind = {
  element: GGM,
  id: 'graphic-gap-match',
  inline: false,
  ownEvents: true,
  create: createGraphicGapMatch,
  dialog: (args) => pictureDialog('graphic-gap-match', args),
  declare,
  summary: (t, xml, key) => spec.summary(t, readModel(xml, AREA), key, {}),
  render: (host: HTMLElement, ctx: RenderContext) => {
    renderGraphic(spec, host, ctx);
  },
  tryIt,
  firstControl: '.qe-gx-prompt',
};

export { spec as graphicGapMatchSpec };

/** The menu of a piece (Shift+F10 on its row): move, duplicate, remove. */
function pieceMenu(ctx: RenderContext, anchor: Element): MenuEntry[] {
  const id = anchor.closest<HTMLElement>('.qe-gg-piece')?.dataset['id'] ?? '';
  const pieces = piecesOf(ctx.xml);
  const index = pieces.findIndex((p) => p.id === id);
  if (index < 0) return [];
  const up = movePiece(ctx.xml, id, -1);
  const down = movePiece(ctx.xml, id, 1);
  const copy = duplicatePiece(ctx.xml, id);
  const removed = removePiece(ctx.xml, ctx.key, id);
  const focus = pieceInput(id);
  const move = (xml: XmlElement | null, to: number): void => {
    if (!xml) return;
    ctx.edit({
      xml,
      key: [...ctx.key],
      step: true,
      focus,
      announce: ctx.t('editor.graphic.gap.pieceMoved', {
        name: pieceName(ctx.t, ctx.xml, id),
        i: to + 1,
        n: pieces.length,
      }),
    });
  };
  return [
    {
      id: 'pieceUp',
      labelKey: 'editor.menu.moveUp',
      run: () => {
        move(up, index - 1);
      },
      ...(up ? {} : { disabled: true, reasonKey: 'editor.menu.reason.top' }),
    },
    {
      id: 'pieceDown',
      labelKey: 'editor.menu.moveDown',
      run: () => {
        move(down, index + 1);
      },
      ...(down ? {} : { disabled: true, reasonKey: 'editor.menu.reason.bottom' }),
    },
    {
      id: 'pieceDuplicate',
      labelKey: 'editor.graphic.menu.duplicate',
      run: () => {
        if (copy)
          ctx.edit({
            xml: copy.xml,
            key: [...ctx.key],
            step: true,
            focus: pieceInput(copy.id),
            announce: ctx.t('editor.graphic.gap.pieceAddedLabel'),
          });
      },
      ...(copy ? {} : { disabled: true, reasonKey: 'editor.graphic.menu.noDuplicate' }),
    },
    {
      id: 'pieceRemove',
      labelKey: 'editor.graphic.gap.menu.removePiece',
      run: () => {
        if (removed)
          ctx.edit({
            ...removed,
            announce: ctx.t('editor.graphic.gap.pieceRemoved', {
              name: pieceName(ctx.t, ctx.xml, id),
              count: pieces.length - 1,
            }),
          });
      },
      ...(removed ? {} : { disabled: true, reasonKey: 'editor.graphic.gap.lastPiece' }),
    },
  ];
}

const areaRowMenu = areaMenu(AREA, false);
attachMenu('graphic-gap-match', (ctx, anchor) =>
  anchor?.closest('.qe-gg-piece') ? pieceMenu(ctx, anchor) : areaRowMenu(ctx, anchor),
);
registerKind(graphicGapMatchKind);
