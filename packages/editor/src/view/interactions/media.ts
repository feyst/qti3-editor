import {
  createElement,
  type XmlElement,
  type XmlNode,
  parseXsBoolean,
} from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { h, setAttr, setText, setValue, syncList } from './dom';
import { frameIn, paintFrame, ctxOf, type Frame } from './ixCommon';
import type { Binding, EditChange, InteractionKind, RenderContext, TryItSpec } from './kind';
import { elementsOf, withAttr, withChildren } from './model';
import { scoringOf } from './scoringModel';
import {
  defineSentence,
  makeInput,
  makeSelect,
  renderSentence,
  sentenceField,
  setOptions,
} from './sentence';

/**
 * Media, "Audio or video" (`qti-media-interaction`, overige.md 2.2, 7.2). The answer is how often
 * the media was played (integer, single). Rows: the text tracks and the files. The sentence
 * holds how often it can be played, whether it starts by itself and what happens at the end.
 */

const q = (name: string, attrs: Record<string, string> = {}, kids: XmlNode[] = []): XmlElement =>
  createElement(name as 'qti-prompt', attrs as never, kids as never);

export const PLAYER_ATTRS = [
  'data-qti-media-player-controls',
  'data-qti-media-player-pause-count',
  'data-qti-media-player-pause-delay',
  'data-qti-media-player-pause-duration',
] as const;
export type PlayerAttr = (typeof PLAYER_ATTRS)[number];

const SENTENCE_UNLIMITED = defineSentence(
  'editor.ix.media.sentence.unlimited',
  ['howOften', 'minPlays', 'start', 'atEnd'],
  ['answerName'],
);
const SENTENCE_LIMITED = defineSentence(
  'editor.ix.media.sentence.limited',
  ['howOften', 'maxPlays', 'minPlays', 'start', 'atEnd'],
  ['answerName'],
);

export type ShownAs = 'audio' | 'video' | 'object';

/** The `audio`, `video` or `object` of the interaction. */
export function mediaOf(xml: XmlElement): XmlElement | undefined {
  return xml.children.find(
    (c): c is XmlElement => c.kind === 'element' && ['audio', 'video', 'object'].includes(c.name),
  );
}
export const shownAs = (xml: XmlElement): ShownAs => (mediaOf(xml)?.name ?? 'video') as ShownAs;
export const sourcesOf = (xml: XmlElement): XmlElement[] => {
  const m = mediaOf(xml);
  return m ? elementsOf(m, 'source') : [];
};
export const tracksOf = (xml: XmlElement): XmlElement[] => {
  const m = mediaOf(xml);
  return m ? elementsOf(m, 'track') : [];
};

const int = (v: string | undefined): number => Number.parseInt(v ?? '', 10) || 0;
export const maxPlays = (xml: XmlElement): number => int(xml.attributes['max-plays']);
export const minPlays = (xml: XmlElement): number => int(xml.attributes['min-plays']);
export const autostart = (xml: XmlElement): boolean =>
  parseXsBoolean(xml.attributes['autostart']) === true;
export const loops = (xml: XmlElement): boolean => parseXsBoolean(xml.attributes['loop']) === true;

const MIME: Record<string, string> = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  ogv: 'video/ogg',
  mp3: 'audio/mpeg',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  wav: 'audio/wav',
  m4a: 'audio/mp4',
};
export const mimeFor = (src: string): string =>
  MIME[src.split('.').pop()?.toLowerCase() ?? ''] ?? '';

export const fileName = (src: string): string => src.split('/').pop() || src;

const setMedia = (xml: XmlElement, fn: (m: XmlElement) => XmlElement): XmlElement => {
  let done = false;
  return withChildren(
    xml,
    xml.children.map((c) => {
      if (!done && c.kind === 'element' && ['audio', 'video', 'object'].includes(c.name)) {
        done = true;
        return fn(c);
      }
      return c;
    }),
  );
};

/** A fresh media interaction around one file; `src` is the path in the package. */
export function createMedia(
  responseIdentifier: string,
  options: { src?: string; as?: 'audio' | 'video' } = {},
): { xml: XmlElement; key: string[] } {
  const src = options.src ?? '';
  const as = options.as ?? (mimeFor(src).startsWith('audio') ? 'audio' : 'video');
  const type = mimeFor(src);
  const media = q(as, { controls: 'controls' }, [
    q('source', { src, ...(type ? { type } : {}) }),
  ] as XmlNode[]);
  return {
    xml: q(
      'qti-media-interaction',
      { 'response-identifier': responseIdentifier, autostart: 'false' },
      [q('qti-prompt'), media] as XmlNode[],
    ),
    key: [],
  };
}

// ---- changes ------------------------------------------------------------------------------------

/** Sets or clears (empty value) an attribute of the interaction. */
export const setMediaAttr = (xml: XmlElement, name: string, value: string): XmlElement =>
  withAttr(xml, name, value === '' ? null : value);

/** `max-plays` and `min-plays` move together: 0 means no limit and is not written (MINMAX-04). */
export function setPlays(
  xml: XmlElement,
  which: 'min' | 'max',
  n: number,
): { xml: XmlElement; ok: boolean } {
  const min = which === 'min' ? n : minPlays(xml);
  const max = which === 'max' ? n : maxPlays(xml);
  if (n < 0 || !Number.isInteger(n)) return { xml, ok: false };
  if (max > 0 && min > max) return { xml, ok: false };
  const text = (v: number) => (v > 0 ? String(v) : '');
  return {
    xml: setMediaAttr(setMediaAttr(xml, 'min-plays', text(min)), 'max-plays', text(max)),
    ok: true,
  };
}

/** Attribute of the audio, video or object element itself. */
export const setMediaElementAttr = (xml: XmlElement, name: string, value: string): XmlElement =>
  setMedia(xml, (m) => withAttr(m, name, value === '' ? null : value));

// ---- the file itself: loop, src, and the parameters of an object (ADR 0049 §1, §5) -----------------

/** `loop` on the `audio` or `video` itself (not the question's `loop`): true or `loop`. */
export const loopsFile = (xml: XmlElement): boolean => {
  const v = mediaOf(xml)?.attributes['loop'];
  return v === 'loop' || v === 'true';
};
/** The file loops but the question does not start it again: the loop only works while it plays. */
export const loopMismatch = (xml: XmlElement): boolean => loopsFile(xml) && !loops(xml);
export const setLoopFile = (xml: XmlElement, on: boolean): XmlElement =>
  setMedia(xml, (m) => withAttr(m, 'loop', on ? 'loop' : null));

/** The `param`s of an `object` element (`ParamDType`: name, value and valuetype are required). */
export const paramsOfObject = (object: XmlElement): XmlElement[] => elementsOf(object, 'param');
export const PARAM_VALUETYPES = ['DATA', 'REF'] as const;

export type ParamPatch = Partial<Record<'name' | 'value' | 'valuetype' | 'type', string>>;

/** A new setting goes after the last one, so that the params stay in front of the content. */
export function addParamTo(object: XmlElement): XmlElement {
  const at = object.children.reduce(
    (a, c, i) => (c.kind === 'element' && c.name === 'param' ? i + 1 : a),
    0,
  );
  const kids = [...object.children];
  kids.splice(at, 0, q('param', { name: '', value: '', valuetype: 'DATA' }));
  return withChildren(object, kids);
}

/** Sets name, value, valuetype or type of the `index`th param; an empty `type` is taken away. */
export function setParamOn(object: XmlElement, index: number, patch: ParamPatch): XmlElement {
  let n = 0;
  return withChildren(
    object,
    object.children.map((c) => {
      if (c.kind !== 'element' || c.name !== 'param') return c;
      const at = n;
      n += 1;
      if (at !== index) return c;
      let next = c;
      for (const [k, v] of Object.entries(patch))
        next = withAttr(next, k, k === 'type' && v === '' ? null : v);
      return next;
    }),
  );
}

export function removeParamFrom(object: XmlElement, index: number): XmlElement {
  let n = 0;
  return withChildren(
    object,
    object.children.filter((c) => {
      if (c.kind !== 'element' || c.name !== 'param') return true;
      const at = n;
      n += 1;
      return at !== index;
    }),
  );
}

/** Replaces the `object` that shows a media question's file. */
export const setMediaObject = (xml: XmlElement, next: XmlElement): XmlElement =>
  setMedia(xml, () => next);

/** The `param`s of the `object` that shows a media question's file. */
export const paramsOf = (xml: XmlElement): XmlElement[] => {
  const m = mediaOf(xml);
  return m?.name === 'object' ? paramsOfObject(m) : [];
};
const onObject = (xml: XmlElement, fn: (o: XmlElement) => XmlElement): XmlElement =>
  setMedia(xml, (m) => (m.name === 'object' ? fn(m) : m));
export const addParam = (xml: XmlElement): XmlElement => onObject(xml, addParamTo);
export const setParam = (xml: XmlElement, index: number, patch: ParamPatch): XmlElement =>
  onObject(xml, (o) => setParamOn(o, index, patch));
export const removeParam = (xml: XmlElement, index: number): XmlElement =>
  onObject(xml, (o) => removeParamFrom(o, index));

export function setSource(
  xml: XmlElement,
  index: number,
  patch: Record<string, string>,
): XmlElement {
  return setMedia(xml, (m) => {
    let n = 0;
    return withChildren(
      m,
      m.children.map((c) => {
        if (c.kind !== 'element' || c.name !== 'source') return c;
        const at = n;
        n += 1;
        if (at !== index) return c;
        let next = c;
        for (const [k, v] of Object.entries(patch)) next = withAttr(next, k, v === '' ? null : v);
        return next;
      }),
    );
  });
}

export function addSource(xml: XmlElement): XmlElement {
  return setMedia(xml, (m) => {
    const at = m.children.reduce(
      (a, c, i) => (c.kind === 'element' && c.name === 'source' ? i + 1 : a),
      0,
    );
    const kids = [...m.children];
    kids.splice(at, 0, q('source', { src: '' }));
    return withChildren(m, kids);
  });
}

/** The last file cannot go. */
export function removeSource(xml: XmlElement, index: number): XmlElement {
  if (sourcesOf(xml).length <= 1) return xml;
  return setMedia(xml, (m) => {
    let n = 0;
    return withChildren(
      m,
      m.children.filter((c) => {
        if (c.kind !== 'element' || c.name !== 'source') return true;
        const at = n;
        n += 1;
        return at !== index;
      }),
    );
  });
}

export function addTrack(xml: XmlElement): XmlElement {
  return setMedia(xml, (m) =>
    withChildren(m, [...m.children, q('track', { kind: 'subtitles', src: '', label: '' })]),
  );
}

export function removeTrack(xml: XmlElement, index: number): XmlElement {
  return setMedia(xml, (m) => {
    let n = 0;
    return withChildren(
      m,
      m.children.filter((c) => {
        if (c.kind !== 'element' || c.name !== 'track') return true;
        const at = n;
        n += 1;
        return at !== index;
      }),
    );
  });
}

/** Patches one track; an empty `label` is removed. */
export function setTrack(
  xml: XmlElement,
  index: number,
  patch: Record<string, string>,
): XmlElement {
  return setMedia(xml, (m) => {
    let n = 0;
    return withChildren(
      m,
      m.children.map((c) => {
        if (c.kind !== 'element' || c.name !== 'track') return c;
        const at = n;
        n += 1;
        if (at !== index) return c;
        let next = c;
        for (const [k, v] of Object.entries(patch)) next = withAttr(next, k, v === '' ? null : v);
        return next;
      }),
    );
  });
}

/** Shown by default: one default per kind of track. */
export function setTrackDefault(xml: XmlElement, index: number, on: boolean): XmlElement {
  const tracks = tracksOf(xml);
  const kind = tracks[index]?.attributes['kind'] ?? 'subtitles';
  let out = xml;
  tracks.forEach((t, i) => {
    if (i === index) out = setTrack(out, i, { default: on ? 'default' : '' });
    else if (
      on &&
      (t.attributes['kind'] ?? 'subtitles') === kind &&
      t.attributes['default'] !== undefined
    )
      out = setTrack(out, i, { default: '' });
  });
  return out;
}

/** Audio, video or object. Text tracks and extra files do not exist on an object (announced). */
export function setShownAs(xml: XmlElement, as: ShownAs): { xml: XmlElement; lost: boolean } {
  const m = mediaOf(xml);
  if (!m || m.name === as) return { xml, lost: false };
  const first = sourcesOf(xml)[0];
  if (as === 'object') {
    const lost = sourcesOf(xml).length > 1 || tracksOf(xml).length > 0;
    const data = first?.attributes['src'] ?? '';
    const type = first?.attributes['type'] ?? mimeFor(data);
    return {
      xml: setMedia(xml, () => q('object', { data, type: type || 'application/octet-stream' })),
      lost,
    };
  }
  if (m.name === 'object') {
    const data = m.attributes['data'] ?? '';
    const type = m.attributes['type'] ?? mimeFor(data);
    return {
      xml: setMedia(xml, () =>
        q(as, { controls: 'controls' }, [q('source', { src: data, ...(type ? { type } : {}) })]),
      ),
      lost: false,
    };
  }
  // audio <-> video: same children, an audio has no size.
  let next = setMedia(xml, (el) => ({ ...el, name: as }));
  if (as === 'audio') {
    next = setMediaElementAttr(setMediaElementAttr(next, 'width', ''), 'height', '');
  }
  return { xml: next, lost: false };
}

// ---- the player attributes (VOCAB-01) -------------------------------------------------------------

const CONTROLS = new Set(['none', 'default', 'play', 'rewind', 'captions', 'audioDescription']);

/** Why a value of a `data-qti-media-player-*` attribute is outside the vocabulary; `null` when fine. */
export function playerWarning(name: PlayerAttr, value: string): 'controls' | 'number' | null {
  const v = value.trim();
  if (v === '') return null;
  if (name === 'data-qti-media-player-controls') {
    const tokens = v.split(/\s+/);
    const ok =
      tokens.every((x) => CONTROLS.has(x)) &&
      (tokens.length === 1 || !tokens.some((x) => x === 'none' || x === 'default'));
    return ok ? null : 'controls';
  }
  const n = Number(v);
  if (!Number.isFinite(n)) return 'number';
  if (name === 'data-qti-media-player-pause-count')
    return Number.isInteger(n) && n > 0 ? null : 'number';
  if (name === 'data-qti-media-player-pause-delay') return n >= 0 ? null : 'number';
  return n > 0 ? null : 'number';
}

/** Writes a player attribute: whole numbers as typed, empty removes it, controls as a list. */
export function setPlayerAttr(xml: XmlElement, name: PlayerAttr, value: string): XmlElement {
  return setMediaAttr(xml, name, value.trim().replaceAll(/\s+/g, ' '));
}

// ---- the kind -----------------------------------------------------------------------------------

function declare(): Binding {
  return { baseType: 'integer', cardinality: 'single' };
}

const playsText = (t: Translate, xml: XmlElement): string => {
  const max = maxPlays(xml);
  return max > 0 ? t('editor.ix.media.playsAtMost', { count: max }) : t('editor.ix.media.playsAny');
};

function facts(t: Translate, xml: XmlElement, state: Readonly<Record<string, unknown>>): string {
  return t('editor.ix.media.factList', {
    shown: t(`editor.ix.media.shown.${shownAs(xml)}`),
    files: Math.max(1, sourcesOf(xml).length),
    tracks: tracksOf(xml).length,
    plays: playsText(t, xml),
    scoring: t(`editor.ix.scoring.is.${scoringOf(xml, state)}`),
  });
}

interface Parts {
  tracks: HTMLElement;
  files: HTMLElement;
  preview: HTMLElement;
  addTrack: HTMLButtonElement;
  addFile: HTMLButtonElement;
}
const parts = new WeakMap<HTMLElement, Parts>();

function section(
  cls: string,
  id: string,
): { box: HTMLElement; list: HTMLElement; heading: HTMLElement } {
  const box = h('div', `qe-ix-section ${cls}`, { role: 'group' });
  const heading = h('div', 'qe-ix-section-title', { id });
  const list = h('div', 'qe-ix-rows');
  box.append(heading, list);
  return { box, list, heading };
}

function build(frame: Frame): Parts {
  const preview = h('div', 'qe-ix-media-preview', { 'aria-hidden': 'true' });
  const tracksS = section('qe-ix-tracks', `${frame.root.id || 'qe'}-tracks`);
  const filesS = section('qe-ix-files', `${frame.root.id || 'qe'}-files`);
  const addTrackBtn = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'add-track' });
  const addFileBtn = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'add-file' });
  tracksS.box.append(addTrackBtn);
  filesS.box.append(addFileBtn);
  frame.body.append(preview, tracksS.box, filesS.box);
  const ctx = () => ctxOf(frame.root);
  addTrackBtn.addEventListener('click', () => {
    const c = ctx();
    if (!c) return;
    c.edit({
      xml: addTrack(c.xml),
      step: true,
      announce: c.t('editor.ix.media.trackAdded'),
      focus: `.qe-ix-tracks .qe-ix-row:last-child [data-ix='track-name']`,
    });
  });
  addFileBtn.addEventListener('click', () => {
    const c = ctx();
    if (!c) return;
    c.edit({
      xml: addSource(c.xml),
      step: true,
      announce: c.t('editor.ix.media.fileAdded'),
      focus: `.qe-ix-files .qe-ix-row:last-child [data-ix='file-src']`,
    });
  });
  const rowEvents = (list: HTMLElement) => {
    list.addEventListener('input', (e) => {
      const c = ctx();
      const input = e.target;
      if (!c || !(input instanceof HTMLInputElement)) return;
      const index = Number(input.closest<HTMLElement>('.qe-ix-row')?.dataset['index']);
      const field = input.dataset['ix'];
      if (field === 'track-name') c.edit({ xml: setTrack(c.xml, index, { label: input.value }) });
      else if (field === 'file-src') {
        const type = mimeFor(input.value);
        c.edit({ xml: setSource(c.xml, index, { src: input.value, ...(type ? { type } : {}) }) });
      }
    });
    list.addEventListener('click', (e) => {
      const c = ctx();
      const btn =
        e.target instanceof HTMLElement ? e.target.closest<HTMLButtonElement>('button') : null;
      if (!c || !btn) return;
      const index = Number(btn.closest<HTMLElement>('.qe-ix-row')?.dataset['index']);
      const action = btn.dataset['ix'];
      if (action === 'track-default') {
        const on = btn.getAttribute('aria-pressed') !== 'true';
        c.edit({
          xml: setTrackDefault(c.xml, index, on),
          step: true,
          announce: c.t(on ? 'editor.ix.media.trackDefaultOn' : 'editor.ix.media.trackDefaultOff'),
        });
      } else if (action === 'track-remove')
        c.edit({
          xml: removeTrack(c.xml, index),
          step: true,
          announce: c.t('editor.ix.media.trackRemoved'),
          focus: `.qe-ix-add[data-ix='add-track']`,
        });
      else if (action === 'file-remove')
        c.edit({
          xml: removeSource(c.xml, index),
          step: true,
          announce: c.t('editor.ix.media.fileRemoved'),
          focus: `.qe-ix-add[data-ix='add-file']`,
        });
    });
    list.addEventListener('keydown', (e) => {
      const c = ctx();
      if (!c || e.key !== 'Enter' || !(e.ctrlKey || e.metaKey)) return;
      const btn =
        e.target instanceof HTMLElement ? e.target.closest<HTMLElement>('.qe-ix-row') : null;
      if (!btn || !btn.closest('.qe-ix-tracks')) return;
      e.preventDefault();
      btn.querySelector<HTMLButtonElement>("[data-ix='track-default']")?.click();
    });
  };
  rowEvents(tracksS.list);
  rowEvents(filesS.list);
  return {
    tracks: tracksS.list,
    files: filesS.list,
    preview,
    addTrack: addTrackBtn,
    addFile: addFileBtn,
  };
}

function rowFor(kind: 'track' | 'file'): HTMLElement {
  const row = h('div', 'qe-ix-row');
  const input = h('input', 'qe-ix-text', {
    type: 'text',
    'data-ix': kind === 'track' ? 'track-name' : 'file-src',
  });
  row.append(input);
  if (kind === 'track') {
    row.append(
      h('button', 'qe-ix-mark', {
        type: 'button',
        'data-ix': 'track-default',
        'aria-pressed': 'false',
      }),
    );
  }
  row.append(h('button', 'qe-ix-remove', { type: 'button', 'data-ix': `${kind}-remove` }));
  return row;
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const { t, xml, state } = ctx;
  const frame = frameIn(host);
  const p = parts.get(frame.root) ?? build(frame);
  parts.set(frame.root, p);
  paintFrame(frame, ctx, facts(t, xml, state));

  const m = mediaOf(xml);
  const files = sourcesOf(xml);
  const src =
    m?.name === 'object' ? (m.attributes['data'] ?? '') : (files[0]?.attributes['src'] ?? '');
  setText(
    p.preview,
    `${t(`editor.ix.media.shown.${shownAs(xml)}`)} · ${src ? fileName(src) : t('editor.ix.media.noFile')}`,
  );

  const trackHead = frame.root.querySelector<HTMLElement>('.qe-ix-tracks .qe-ix-section-title');
  const fileHead = frame.root.querySelector<HTMLElement>('.qe-ix-files .qe-ix-section-title');
  if (trackHead) {
    setText(trackHead, t('editor.ix.media.tracksTitle'));
    setAttr(p.tracks.parentElement as HTMLElement, 'aria-labelledby', trackHead.id);
  }
  if (fileHead) {
    setText(fileHead, t('editor.ix.media.filesTitle'));
    setAttr(p.files.parentElement as HTMLElement, 'aria-labelledby', fileHead.id);
  }
  const isObject = m?.name === 'object';
  (p.tracks.parentElement as HTMLElement).hidden = isObject;
  setText(p.addTrack, t('editor.ix.media.addTrack'));
  setText(p.addFile, t('editor.ix.media.addFile'));
  p.addFile.hidden = isObject;

  const tracks = tracksOf(xml);
  syncList(
    p.tracks,
    tracks.map((tr, index) => ({ tr, index })),
    ({ index }) => String(index),
    () => rowFor('track'),
    (row, { tr, index }) => {
      row.dataset['index'] = String(index);
      const name = tr.attributes['label'] ?? '';
      const input = row.querySelector<HTMLInputElement>('input');
      const mark = row.querySelector<HTMLButtonElement>("[data-ix='track-default']");
      const remove = row.querySelector<HTMLButtonElement>("[data-ix='track-remove']");
      if (!input || !mark || !remove) return;
      setValue(input, name);
      const label = name || t('editor.ix.media.trackN', { n: index + 1 });
      setAttr(input, 'aria-label', t('editor.ix.media.trackName', { n: index + 1 }));
      setAttr(input, 'placeholder', t('editor.ix.media.trackPlaceholder'));
      const isDefault = tr.attributes['default'] !== undefined;
      setAttr(mark, 'aria-pressed', String(isDefault));
      setText(mark, t('editor.ix.media.shownByDefault'));
      setAttr(mark, 'aria-label', t('editor.ix.media.shownByDefaultLabel', { name: label }));
      setText(remove, '×');
      setAttr(remove, 'aria-label', t('editor.ix.media.removeTrack', { name: label }));
    },
  );
  syncList(
    p.files,
    (m?.name === 'object' ? [m] : files).map((f, index) => ({ f, index })),
    ({ index }) => String(index),
    () => rowFor('file'),
    (row, { f, index }) => {
      row.dataset['index'] = String(index);
      const input = row.querySelector<HTMLInputElement>('input');
      const remove = row.querySelector<HTMLButtonElement>("[data-ix='file-remove']");
      if (!input || !remove) return;
      setValue(input, f.attributes['src'] ?? f.attributes['data'] ?? '');
      setAttr(input, 'aria-label', t('editor.ix.media.fileName', { n: index + 1 }));
      setText(remove, '×');
      setAttr(remove, 'aria-label', t('editor.ix.media.removeFile', { n: index + 1 }));
      remove.disabled = isObject || files.length <= 1;
    },
  );

  drawSentence(frame, ctx);
}

function drawSentence(frame: Frame, ctx: RenderContext): void {
  const { t, xml } = ctx;
  const host = frame.sentence;
  const live = () => ctxOf(frame.root);
  const apply = (fn: (c: RenderContext) => EditChange | null) => {
    const c = live();
    const change = c ? fn(c) : null;
    if (c && change) c.edit(change);
  };
  const howOften = sentenceField(host, 'howOften', () =>
    makeSelect('howOften', (value) => {
      apply((c) => {
        const next =
          value === 'any'
            ? setPlays(c.xml, 'max', 0)
            : setPlays(c.xml, 'max', Math.max(1, minPlays(c.xml), 2));
        return { xml: next.xml, step: true };
      });
    }),
  );
  setAttr(howOften, 'aria-label', t('editor.ix.media.field.howOften'));
  setOptions(
    howOften,
    [
      { value: 'any', label: t('editor.ix.media.howOften.any') },
      { value: 'atMost', label: t('editor.ix.media.howOften.atMost') },
    ],
    maxPlays(xml) > 0 ? 'atMost' : 'any',
  );
  const plays = (which: 'min' | 'max') =>
    sentenceField(host, `${which}Plays`, () =>
      makeInput({
        name: `${which}Plays`,
        kind: 'number',
        min: '0',
        commit(value) {
          const c = live();
          const n = Number(value);
          if (!c || value.trim() === '' || !Number.isInteger(n)) return false;
          const next = setPlays(c.xml, which, n);
          if (!next.ok) {
            c.announce(c.t('editor.ix.media.playsRefused'));
            return false;
          }
          c.edit({ xml: next.xml });
          return true;
        },
      }),
    );
  const minI = plays('min');
  setAttr(minI, 'aria-label', t('editor.ix.media.field.minPlays'));
  setValue(minI, String(minPlays(xml)));
  const start = sentenceField(host, 'start', () =>
    makeSelect('start', (value) => {
      apply((c) => ({
        xml: setMediaAttr(c.xml, 'autostart', value === 'auto' ? 'true' : 'false'),
        step: true,
      }));
    }),
  );
  setAttr(start, 'aria-label', t('editor.ix.media.field.start'));
  setOptions(
    start,
    [
      { value: 'press', label: t('editor.ix.media.start.press') },
      { value: 'auto', label: t('editor.ix.media.start.auto') },
    ],
    autostart(xml) ? 'auto' : 'press',
  );
  const atEnd = sentenceField(host, 'atEnd', () =>
    makeSelect('atEnd', (value) => {
      apply((c) => ({
        xml: setMediaAttr(c.xml, 'loop', value === 'again' ? 'true' : ''),
        step: true,
      }));
    }),
  );
  setAttr(atEnd, 'aria-label', t('editor.ix.media.field.atEnd'));
  setOptions(
    atEnd,
    [
      { value: 'stops', label: t('editor.ix.media.atEnd.stops') },
      { value: 'again', label: t('editor.ix.media.atEnd.again') },
    ],
    loops(xml) ? 'again' : 'stops',
  );
  const limited = maxPlays(xml) > 0;
  const partsMap: Record<string, HTMLElement | { text: string; label: string }> = {
    howOften,
    ...(limited
      ? (() => {
          const maxI = plays('max');
          setAttr(maxI, 'aria-label', t('editor.ix.media.field.maxPlays'));
          setValue(maxI, String(maxPlays(xml)));
          return { maxPlays: maxI };
        })()
      : {}),
    minPlays: minI,
    start,
    atEnd,
    answerName: {
      text: xml.attributes['response-identifier'] ?? '',
      label: t('editor.ix.media.field.answerName'),
    },
  };
  renderSentence(host, {
    t,
    key: limited ? SENTENCE_LIMITED : SENTENCE_UNLIMITED,
    groupLabel: t('editor.ix.sentence.group'),
    parts: partsMap,
  });
}

// ---- Try it -------------------------------------------------------------------------------------

const tryIt: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    const max = maxPlays(xml);
    const wrap = h('div', 'qe-try-media');
    const status = h('p', 'qe-try-count', { 'aria-live': 'polite' });
    const play = h('button', 'qe-try-play', { type: 'button', 'data-try': 'play' });
    let plays = 0;
    const paint = () => {
      setText(play, t('editor.ix.media.try.play'));
      play.disabled = max > 0 && plays >= max;
      setText(status, t('editor.ix.media.try.played', { count: plays }));
    };
    play.addEventListener('click', () => {
      if (max > 0 && plays >= max) return;
      plays += 1;
      paint();
    });
    wrap.append(play, status);
    host.append(wrap);
    paint();
    return {
      given: () => [String(plays)],
      fill: () => {
        plays = max > 0 ? Math.min(max, Math.max(1, minPlays(xml))) : Math.max(1, minPlays(xml));
        paint();
      },
    };
  },
};

export const mediaKind: InteractionKind = {
  element: 'qti-media-interaction',
  id: 'media',
  inline: false,
  create: (rid, args) =>
    createMedia(rid, {
      ...(typeof args?.['src'] === 'string' ? { src: args['src'] } : {}),
      ...(args?.['as'] === 'audio' || args?.['as'] === 'video' ? { as: args['as'] } : {}),
    }),
  dialog: (args) =>
    typeof args['src'] === 'string' && args['src'] !== ''
      ? null
      : { kind: 'interactionFile', which: 'media' },
  declare,
  summary: (t, xml, _key, state) => facts(t, xml, state ?? {}),
  render,
  tryIt,
  firstControl: '.qe-ix-prompt',
};
