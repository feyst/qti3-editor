import { createElement, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { h, setAttr, setText, syncList } from './dom';
import {
  ctxOf,
  frameIn,
  paintFrame,
  pointsInput,
  scoreNameOf,
  scoringSelect,
  type Frame,
} from './ixCommon';
import type { Binding, InteractionKind, RenderContext, TryItSpec } from './kind';
import { withAttr } from './model';
import { scoringOf } from './scoringModel';
import { defineSentence, renderSentence } from './sentence';

/**
 * Upload, "File upload" (`qti-upload-interaction`, overige.md 2.4, 7.4). One file (base-type file,
 * single). The rows are the file types students may hand in (`type`, a list of MIME types); no
 * rows means any file.
 */

const q = (name: string, attrs: Record<string, string> = {}, kids: XmlNode[] = []): XmlElement =>
  createElement(name as 'qti-prompt', attrs as never, kids as never);

const ANY = defineSentence('editor.ix.upload.sentence.any', ['scoring']);
const ANY_POINTS = defineSentence(
  'editor.ix.upload.sentence.any.points',
  ['scoring', 'points'],
  ['scoreName'],
);
const LISTED = defineSentence('editor.ix.upload.sentence.listed', ['scoring']);
const LISTED_POINTS = defineSentence(
  'editor.ix.upload.sentence.listed.points',
  ['scoring', 'points'],
  ['scoreName'],
);

/** The seven usual types of the menu: MIME type and the i18n key part of its name. */
export const COMMON_TYPES: readonly { mime: string; name: string }[] = [
  { mime: 'application/pdf', name: 'pdf' },
  { mime: 'image/png', name: 'png' },
  { mime: 'image/jpeg', name: 'jpeg' },
  { mime: 'text/plain', name: 'text' },
  { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', name: 'word' },
  { mime: 'application/zip', name: 'zip' },
  { mime: 'video/mp4', name: 'mp4' },
];

/** The `type` of the interaction as a list. */
export const typesOf = (xml: XmlElement): string[] =>
  (xml.attributes['type'] ?? '').split(/\s+/).filter(Boolean);

/** Shape of a MIME type: `type/subtype` (RFC 6838 characters). */
export const isMimeType = (value: string): boolean =>
  /^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+*-]*$/i.test(value.trim());

/** Writes the list; an empty list removes `type` (any file). */
export const setTypes = (xml: XmlElement, types: readonly string[]): XmlElement =>
  withAttr(xml, 'type', types.length > 0 ? types.join(' ') : null);

export function addType(xml: XmlElement, mime: string): { xml: XmlElement; ok: boolean } {
  const value = mime.trim();
  if (!isMimeType(value)) return { xml, ok: false };
  if (typesOf(xml).includes(value)) return { xml, ok: true };
  return { xml: setTypes(xml, [...typesOf(xml), value]), ok: true };
}

export const removeType = (xml: XmlElement, mime: string): XmlElement =>
  setTypes(
    xml,
    typesOf(xml).filter((x) => x !== mime),
  );

export function createUpload(responseIdentifier: string): { xml: XmlElement; key: string[] } {
  return {
    xml: q('qti-upload-interaction', { 'response-identifier': responseIdentifier }, [
      q('qti-prompt'),
    ]),
    key: [],
  };
}

const declare = (): Binding => ({ baseType: 'file', cardinality: 'single' });

const typeName = (t: Translate, mime: string): string => {
  const common = COMMON_TYPES.find((c) => c.mime === mime);
  return common ? `${t(`editor.ix.upload.type.${common.name}`)} (${mime})` : mime;
};

function facts(t: Translate, xml: XmlElement, state: Readonly<Record<string, unknown>>): string {
  const types = typesOf(xml);
  return t('editor.ix.upload.factList', {
    types: types.length > 0 ? types.join(', ') : t('editor.ix.upload.anyType'),
    scoring: t(`editor.ix.scoring.is.${scoringOf(xml, state)}`),
  });
}

interface Parts {
  rows: HTMLElement;
  select: HTMLSelectElement;
  other: HTMLElement;
  otherInput: HTMLInputElement;
  otherAdd: HTMLButtonElement;
  hint: HTMLElement;
}
const parts = new WeakMap<HTMLElement, Parts>();

function build(frame: Frame): Parts {
  const box = h('div', 'qe-ix-upload', { 'aria-hidden': 'true' });
  const fake = h('span', 'qe-ix-upload-button');
  box.append(fake);
  const section = h('div', 'qe-ix-section', { role: 'group' });
  const title = h('div', 'qe-ix-section-title', { id: `${frame.root.id || 'qe'}-types` });
  section.setAttribute('aria-labelledby', title.id);
  const rows = h('div', 'qe-ix-rows');
  const select = h('select', 'qe-ix-select', { 'data-ix': 'add-type' });
  const other = h('div', 'qe-ix-row qe-ix-other-type');
  other.hidden = true;
  const otherInput = h('input', 'qe-ix-text', { type: 'text', 'data-ix': 'other-type' });
  const otherAdd = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'other-add' });
  other.append(otherInput, otherAdd);
  const hint = h('p', 'qe-ix-hint');
  section.append(title, rows, select, other, hint);
  frame.body.append(box, section);

  const ctx = () => ctxOf(frame.root);
  const commitOther = () => {
    const c = ctx();
    if (!c) return;
    const next = addType(c.xml, otherInput.value);
    if (!next.ok) {
      otherInput.setAttribute('aria-invalid', 'true');
      c.announce(c.t('editor.ix.upload.notMime'));
      otherInput.focus();
      return;
    }
    otherInput.removeAttribute('aria-invalid');
    const added = otherInput.value.trim();
    otherInput.value = '';
    other.hidden = true;
    select.value = '';
    c.edit({
      xml: next.xml,
      step: true,
      announce: c.t('editor.ix.upload.addedType', { type: added }),
      focus: `[data-ix='add-type']`,
    });
  };
  select.addEventListener('change', () => {
    const c = ctx();
    if (!c || select.value === '') return;
    if (select.value === '__other') {
      other.hidden = false;
      otherInput.focus();
      return;
    }
    const value = select.value;
    select.value = '';
    c.edit({
      xml: addType(c.xml, value).xml,
      step: true,
      announce: c.t('editor.ix.upload.addedType', { type: typeName(c.t, value) }),
      focus: `[data-ix='add-type']`,
    });
  });
  otherAdd.addEventListener('click', commitOther);
  otherInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      commitOther();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      other.hidden = true;
      select.value = '';
      select.focus();
    }
  });
  rows.addEventListener('click', (e) => {
    const c = ctx();
    const btn =
      e.target instanceof HTMLElement ? e.target.closest<HTMLButtonElement>('button') : null;
    if (!c || !btn) return;
    const mime = btn.closest<HTMLElement>('.qe-ix-row')?.dataset['id'];
    if (mime === undefined) return;
    c.edit({
      xml: removeType(c.xml, mime),
      step: true,
      announce: c.t('editor.ix.upload.typeRemoved', { type: mime }),
      focus: `[data-ix='add-type']`,
    });
  });
  return { rows, select, other, otherInput, otherAdd, hint };
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const { t, xml, state } = ctx;
  const frame = frameIn(host);
  const p = parts.get(frame.root) ?? build(frame);
  parts.set(frame.root, p);
  paintFrame(frame, ctx, facts(t, xml, state));
  setText(
    frame.root.querySelector('.qe-ix-upload-button') as HTMLElement,
    t('editor.ix.upload.button'),
  );
  setText(
    frame.root.querySelector('.qe-ix-section-title') as HTMLElement,
    t('editor.ix.upload.typesTitle'),
  );
  const types = typesOf(xml);
  syncList(
    p.rows,
    types,
    (m) => m,
    () => {
      const row = h('div', 'qe-ix-row');
      row.append(h('span', 'qe-ix-text'), h('button', 'qe-ix-remove', { type: 'button' }));
      return row;
    },
    (row, mime) => {
      const label = row.querySelector<HTMLElement>('.qe-ix-text');
      const btn = row.querySelector<HTMLButtonElement>('button');
      if (!label || !btn) return;
      setText(label, typeName(t, mime));
      setText(btn, '×');
      setAttr(btn, 'aria-label', t('editor.ix.upload.deleteType', { type: typeName(t, mime) }));
    },
  );
  setAttr(p.select, 'aria-label', t('editor.ix.upload.addType'));
  const options = [
    { value: '', label: t('editor.ix.upload.addType') },
    ...COMMON_TYPES.filter((c) => !types.includes(c.mime)).map((c) => ({
      value: c.mime,
      label: typeName(t, c.mime),
    })),
    { value: '__other', label: t('editor.ix.upload.otherType') },
  ];
  const wanted = p.select.value;
  p.select.replaceChildren(
    ...options.map((o) => {
      const opt = document.createElement('option');
      opt.value = o.value;
      opt.textContent = o.label;
      return opt;
    }),
  );
  p.select.value = options.some((o) => o.value === wanted) ? wanted : '';
  setAttr(p.otherInput, 'aria-label', t('editor.ix.upload.otherTypeLabel'));
  setAttr(p.otherInput, 'placeholder', 'application/x-example');
  setText(p.otherAdd, t('editor.ix.upload.otherAdd'));
  setText(p.hint, types.length === 0 ? t('editor.ix.upload.anyHint') : '');
  p.hint.hidden = types.length > 0;

  const mode = scoringOf(xml, state);
  const scored = mode === 'human' || mode === 'externalMachine';
  const fields: Record<string, HTMLElement | { text: string; label: string }> = {
    scoring: scoringSelect(frame, ctx, 'qti-upload-interaction'),
  };
  if (scored) {
    fields['points'] = pointsInput(frame, ctx);
    fields['scoreName'] = {
      text: scoreNameOf(ctx.item, xml.attributes['response-identifier'] ?? ''),
      label: t('editor.ix.scoring.storedIn'),
    };
  }
  renderSentence(frame.sentence, {
    t,
    key: types.length > 0 ? (scored ? LISTED_POINTS : LISTED) : scored ? ANY_POINTS : ANY,
    groupLabel: t('editor.ix.sentence.group'),
    parts: fields,
  });
}

const SAMPLES = [
  { name: 'essay.pdf', mime: 'application/pdf' },
  { name: 'photo.png', mime: 'image/png' },
  { name: 'notes.txt', mime: 'text/plain' },
];

const tryIt: TryItSpec = {
  manual: true,
  build(host, ctx) {
    const { t, xml } = ctx;
    const types = typesOf(xml);
    const set = h('fieldset', 'qe-try-set');
    const legend = h('legend', 'qe-try-legend');
    setText(legend, t('editor.ix.upload.try.legend'));
    set.append(legend);
    const said = h('p', 'qe-try-count', { 'aria-live': 'polite' });
    for (const s of SAMPLES) {
      const label = h('label', 'qe-try-row');
      const input = h('input', 'qe-try-input', { type: 'radio', name: ctx.uid, value: s.name });
      const span = h('span', '');
      span.textContent = s.name;
      label.append(input, span);
      input.addEventListener('change', () => {
        const ok = types.length === 0 || types.includes(s.mime);
        setText(
          said,
          ok
            ? t('editor.ix.upload.try.accepted', { name: s.name })
            : t('editor.ix.upload.try.rejected', { name: s.name, types: types.join(', ') }),
        );
      });
      set.append(label);
    }
    host.append(set, said);
    return { given: () => [], fill: () => undefined };
  },
};

export const uploadKind: InteractionKind = {
  element: 'qti-upload-interaction',
  id: 'upload',
  inline: false,
  create: (rid) => createUpload(rid),
  declare,
  summary: (t, xml, _key, state) => facts(t, xml, state ?? {}),
  render,
  tryIt,
  firstControl: '.qe-ix-prompt',
};
