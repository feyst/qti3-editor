import { createElement, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { h, setText } from './dom';
import {
  frameIn,
  paintFrame,
  pointsInput,
  scoreNameOf,
  scoringSelect,
  type Frame,
} from './ixCommon';
import type { Binding, InteractionKind, RenderContext, TryItSpec } from './kind';
import { elementsOf, textOf, withChildren, withText } from './model';
import { scoringOf } from './scoringModel';
import { defineSentence, renderSentence } from './sentence';
import { resolveMediaSrc } from '../mediaSrc';

/**
 * Drawing, "Drawing on a picture" (`qti-drawing-interaction`, overige.md 2.3, 7.3). The student
 * draws with the tools of the player and hands in a picture (a file). No rows; the picture is the
 * background (`img`, `picture` or `object`) and it must be described (ALT-01).
 */

const q = (name: string, attrs: Record<string, string> = {}, kids: XmlNode[] = []): XmlElement =>
  createElement(name as 'qti-prompt', attrs as never, kids as never);

const PLAIN = defineSentence('editor.ix.drawing.sentence', ['scoring']);
const POINTS = defineSentence(
  'editor.ix.drawing.sentence.points',
  ['scoring', 'points'],
  ['scoreName'],
);

export type StoredAs = 'img' | 'picture' | 'object';

export const backgroundOf = (xml: XmlElement): XmlElement | undefined =>
  xml.children.find(
    (c): c is XmlElement => c.kind === 'element' && ['img', 'picture', 'object'].includes(c.name),
  );

export const storedAs = (xml: XmlElement): StoredAs =>
  (backgroundOf(xml)?.name ?? 'img') as StoredAs;

/** The `img` that carries src and alt (the background itself, or inside a `picture`). */
const imgOf = (bg: XmlElement | undefined): XmlElement | undefined =>
  bg?.name === 'img' ? bg : bg?.name === 'picture' ? elementsOf(bg, 'img')[0] : undefined;

export interface Picture {
  src: string;
  description: string;
  width: string;
  height: string;
  type: string;
}

export function pictureOf(xml: XmlElement): Picture {
  const bg = backgroundOf(xml);
  if (bg?.name === 'object')
    return {
      src: bg.attributes['data'] ?? '',
      description: textOf(bg).trim(),
      width: bg.attributes['width'] ?? '',
      height: bg.attributes['height'] ?? '',
      type: bg.attributes['type'] ?? '',
    };
  const img = imgOf(bg);
  const source = bg?.name === 'picture' ? elementsOf(bg, 'source')[0] : undefined;
  return {
    src: img?.attributes['src'] ?? '',
    description: img?.attributes['alt'] ?? '',
    width: img?.attributes['width'] ?? '',
    height: img?.attributes['height'] ?? '',
    type: source?.attributes['type'] ?? '',
  };
}

/** Builds the background of the given form from a picture (the description always comes along). */
function backgroundFor(as: StoredAs, p: Picture): XmlElement {
  const size = {
    ...(p.width ? { width: p.width } : {}),
    ...(p.height ? { height: p.height } : {}),
  };
  if (as === 'object')
    return withText(
      q('object', { data: p.src, type: p.type || imageType(p.src), ...size }),
      p.description,
    );
  const img = q('img', { src: p.src, alt: p.description, ...size });
  if (as === 'img') return img;
  return q('picture', {}, [
    q('source', { srcset: p.src, ...(p.type ? { type: p.type } : {}) }),
    img,
  ]);
}

function setBackground(xml: XmlElement, bg: XmlElement): XmlElement {
  const first = backgroundOf(xml);
  if (!first) return withChildren(xml, [...xml.children, bg]);
  return withChildren(
    xml,
    xml.children.map((c) => (c === first ? bg : c)),
  );
}

/** Changes the picture; an empty description is refused (ALT-01, no "decorative" here). */
export function setPicture(
  xml: XmlElement,
  patch: Partial<Picture>,
): { xml: XmlElement; ok: boolean } {
  const now = pictureOf(xml);
  const next = { ...now, ...patch };
  if (next.description.trim() === '') return { xml, ok: false };
  return { xml: setBackground(xml, backgroundFor(storedAs(xml), next)), ok: true };
}

export function setStoredAs(xml: XmlElement, as: StoredAs): XmlElement {
  if (storedAs(xml) === as) return xml;
  return setBackground(xml, backgroundFor(as, pictureOf(xml)));
}

/** A fresh drawing interaction around a picture with its description. */
export function createDrawing(
  responseIdentifier: string,
  options: { src?: string; alt?: string } = {},
): { xml: XmlElement; key: string[] } {
  return {
    xml: q('qti-drawing-interaction', { 'response-identifier': responseIdentifier }, [
      q('qti-prompt'),
      q('img', { src: options.src ?? '', alt: options.alt ?? '' }),
    ]),
    key: [],
  };
}

const IMAGE_MIME: Record<string, string> = {
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
};
/** `type` of an `object` is required (XSD): guessed from the extension. */
const imageType = (src: string): string =>
  IMAGE_MIME[src.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';

const declare = (): Binding => ({ baseType: 'file', cardinality: 'single' });

function facts(t: Translate, xml: XmlElement, state: Readonly<Record<string, unknown>>): string {
  const p = pictureOf(xml);
  return t('editor.ix.drawing.factList', {
    picture: p.description || t('editor.ix.drawing.undescribed'),
    scoring: t(`editor.ix.scoring.is.${scoringOf(xml, state)}`),
  });
}

interface Parts {
  box: HTMLElement;
  img: HTMLImageElement;
  alt: HTMLElement;
  note: HTMLElement;
}
const parts = new WeakMap<HTMLElement, Parts>();

function build(frame: Frame): Parts {
  const box = h('div', 'qe-ix-drawing', { 'aria-hidden': 'true' });
  const img = h('img', 'qe-ix-drawing-img', { alt: '' });
  const alt = h('p', 'qe-ix-drawing-alt');
  box.append(img, alt);
  const note = h('p', 'qe-ix-hint');
  frame.body.append(box, note);
  return { box, img, alt, note };
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const { t, xml, state } = ctx;
  const frame = frameIn(host);
  const p = parts.get(frame.root) ?? build(frame);
  parts.set(frame.root, p);
  paintFrame(frame, ctx, facts(t, xml, state));
  const pic = pictureOf(xml);
  const src = resolveMediaSrc(pic.src);
  if (src !== '' && p.img.getAttribute('src') !== src) p.img.setAttribute('src', src);
  if (pic.src === '') p.img.removeAttribute('src');
  setText(p.alt, pic.description || t('editor.ix.drawing.undescribed'));
  setText(p.note, t('editor.ix.drawing.noNonVisual'));

  const mode = scoringOf(xml, state);
  const scored = mode === 'human' || mode === 'externalMachine';
  const parts2: Record<string, HTMLElement | { text: string; label: string }> = {
    scoring: scoringSelect(frame, ctx, 'qti-drawing-interaction'),
  };
  if (scored) {
    parts2['points'] = pointsInput(frame, ctx);
    parts2['scoreName'] = {
      text: scoreNameOf(ctx.item, xml.attributes['response-identifier'] ?? ''),
      label: t('editor.ix.scoring.storedIn'),
    };
  }
  renderSentence(frame.sentence, {
    t,
    key: scored ? POINTS : PLAIN,
    groupLabel: t('editor.ix.sentence.group'),
    parts: parts2,
  });
}

const tryIt: TryItSpec = {
  manual: true,
  build(host, ctx) {
    const { t } = ctx;
    const canvas = h('canvas', 'qe-try-canvas', {
      width: '320',
      height: '180',
      role: 'img',
      'aria-label': t('editor.ix.drawing.try.canvas'),
    });
    const hand = h('button', 'qe-try-handin', { type: 'button', 'data-try': 'handin' });
    const said = h('p', 'qe-try-count', { 'aria-live': 'polite' });
    setText(hand, t('editor.ix.drawing.try.handIn'));
    let drawn = false;
    let down = false;
    const context = canvas.getContext('2d');
    const at = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top] as const;
    };
    canvas.addEventListener('pointerdown', (e) => {
      down = true;
      drawn = true;
      const [x, y] = at(e);
      context?.beginPath();
      context?.moveTo(x, y);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!down) return;
      const [x, y] = at(e);
      context?.lineTo(x, y);
      context?.stroke();
    });
    const up = () => {
      down = false;
    };
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointerleave', up);
    hand.addEventListener('click', () => {
      setText(said, drawn ? t('editor.ix.drawing.try.handedIn') : t('editor.ix.drawing.try.empty'));
    });
    host.append(canvas, hand, said);
    return { given: () => [], fill: () => undefined };
  },
};

export const drawingKind: InteractionKind = {
  element: 'qti-drawing-interaction',
  id: 'drawing',
  inline: false,
  create: (rid, args) =>
    createDrawing(rid, {
      ...(typeof args?.['src'] === 'string' ? { src: args['src'] } : {}),
      ...(typeof args?.['alt'] === 'string' ? { alt: args['alt'] } : {}),
    }),
  dialog: (args) =>
    typeof args['src'] === 'string' &&
    args['src'] !== '' &&
    typeof args['alt'] === 'string' &&
    args['alt'].trim() !== ''
      ? null
      : { kind: 'interactionFile', which: 'drawing' },
  declare,
  summary: (t, xml, _key, state) => facts(t, xml, state ?? {}),
  render,
  tryIt,
  firstControl: '.qe-ix-prompt',
};
