import type { XmlElement } from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { setPrompt } from './choice';
import { h, setAttr, setText, setValue, syncList, setReadOnly } from './dom';
import type { Binding, InteractionKind, RenderContext, TryCtx } from './kind';
import { elementsOf, isPlainText, textOf } from './model';
import { fileStatus, packageContext, type FileStatus } from './pciEnv';
import { inertMarkup } from './pciInert';
import {
  addSetting,
  createPci,
  guessSetting,
  markupOf,
  pciInfo,
  PCI,
  promptText,
  removeSetting,
  renameSetting,
  setModule,
  settingNameProblem,
  settingsOf,
  setSetting,
} from './pciModel';
import { defineSentence, makeSelect, renderSentence, sentenceField, setOptions } from './sentence';

/**
 * Portable custom interaction, "Custom question (PCI)" (overige.md 2.6, 6, 7.6; ADR 0032 point
 * 4). An honest atom: the editor cannot draw the question, the module does. The page shows a
 * card (type, modules and the state of their files, the result of the check on opening), the
 * markup the module starts from as an inert picture, the settings as rows, and the sentence.
 *
 * Editor state of the object: `baseType` and `cardinality` of the answer (read from the
 * declaration when the item opens; chosen by the author for a new question), `was` (the settings
 * as opened, for "was ..." / "new") and `openCheck` (the result of the check on opening).
 */

const SENTENCE_MODULE = defineSentence(
  'editor.ix.pci.sentence.module',
  ['module'],
  ['typeName', 'answerShape', 'answerName'],
);
const SENTENCE_MODULES = defineSentence(
  'editor.ix.pci.sentence.modules',
  [],
  ['typeName', 'moduleCount', 'moduleNames', 'answerShape', 'answerName'],
);

const BASE_TYPES = [
  'string',
  'identifier',
  'integer',
  'float',
  'boolean',
  'point',
  'pair',
  'directedPair',
  'file',
  'uri',
  'duration',
  'intOrIdentifier',
];

const str = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The base type and cardinality of the answer the module hands back. */
export function answerOf(state: Readonly<Record<string, unknown>>): {
  baseType: string;
  cardinality: string;
} {
  return {
    baseType: str(state['baseType']) || 'string',
    cardinality: str(state['cardinality']) || 'single',
  };
}

/** `urn:fdc:example.com:202308:pci:likertScale` is shown as "likert scale". */
export function typeName(type: string, unknown: string): string {
  const last = type.split(/[:/]/).filter(Boolean).pop() ?? '';
  const words = last
    .replaceAll(/[_.-]+/g, ' ')
    .replaceAll(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .trim();
  return words === '' ? unknown : words;
}

export const answerShape = (t: Translate, state: Readonly<Record<string, unknown>>): string => {
  const { baseType, cardinality } = answerOf(state);
  if (cardinality === 'record') return t('editor.ix.pci.shape.record');
  const key = `editor.ix.pci.holds.${cardinality}.${baseType}`;
  const holds = t(key);
  // A base type the list does not have (it comes from the file) is filled in as it stands.
  return holds === key ? t(`editor.ix.pci.shape.${cardinality}`, { type: baseType }) : holds;
};

export function statusLabel(t: Translate, status: FileStatus): string {
  return t(`editor.ix.pci.status.${status}`);
}

function declare(
  _xml: XmlElement,
  _key: readonly string[],
  state?: Readonly<Record<string, unknown>>,
): Binding {
  const { baseType, cardinality } = answerOf(state ?? {});
  return { baseType, cardinality: cardinality as Binding['cardinality'] };
}

function summary(t: Translate, xml: XmlElement, key: readonly string[]): string {
  const info = pciInfo(xml);
  return t('editor.ix.pci.summary', {
    type: typeName(info.type, t('editor.ix.pci.unknownType')),
    count: settingsOf(xml).length,
    scoring: t(key.length > 0 ? 'editor.ix.pci.scoring.auto' : 'editor.ix.pci.scoring.none'),
  });
}

// ---- drawing ------------------------------------------------------------------------------------

interface Parts {
  root: HTMLElement;
  prompt: HTMLInputElement;
  name: HTMLElement;
  type: HTMLElement;
  mods: HTMLElement;
  cannot: HTMLElement;
  check: HTMLElement;
  caption: HTMLElement;
  markup: HTMLElement;
  rows: HTMLElement;
  rowsHeading: HTMLElement;
  add: HTMLButtonElement;
  sentence: HTMLElement;
  foot: HTMLElement;
}

const live = new WeakMap<HTMLElement, RenderContext>();
const parts = new WeakMap<HTMLElement, Parts>();

function build(host: HTMLElement): Parts {
  const root = h('div', 'qe-ix qe-ix-pci');
  const prompt = h('input', 'qe-ix-prompt', { type: 'text', 'data-ix': 'prompt' });
  const card = h('div', 'qe-pci-card');
  const name = h('b', 'qe-pci-name');
  const type = h('span', 'qe-pci-type');
  const mods = h('ul', 'qe-pci-modules');
  const cannot = h('p', 'qe-pci-note');
  const check = h('p', 'qe-pci-check', { 'data-ix': 'check' });
  card.append(name, type, mods, cannot, check);
  const figure = h('div', 'qe-pci-preview');
  const caption = h('p', 'qe-pci-caption');
  const markup = h('div', 'qe-pci-markup-host');
  figure.append(caption, markup);
  const rowsHeading = h('p', 'qe-ix-heading', { id: '' });
  const rows = h('ul', 'qe-ix-rows qe-pci-rows', { 'data-ix': 'rows' });
  const add = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'add-setting' });
  const sentence = h('div', '');
  const foot = h('div', 'qe-ix-foot');
  foot.append(h('span', 'qe-ix-summary', { 'aria-hidden': 'true' }));
  root.append(prompt, card, figure, rowsHeading, rows, add, sentence, foot);
  host.replaceChildren(root);
  const made: Parts = {
    root,
    prompt,
    name,
    type,
    mods,
    cannot,
    check,
    caption,
    markup,
    rows,
    rowsHeading,
    add,
    sentence,
    foot,
  };
  parts.set(root, made);
  const ctx = () => live.get(root);

  prompt.addEventListener('input', () => {
    const c = ctx();
    if (c) c.edit({ xml: setPrompt(c.xml, prompt.value) });
  });
  add.addEventListener('click', () => {
    const c = ctx();
    if (!c) return;
    const next = addSetting(c.xml);
    c.edit({
      xml: next.xml,
      step: true,
      announce: c.t('editor.ix.pci.added'),
      focus: `[data-id="${next.name}"] [data-ix="name"]`,
    });
  });
  root.addEventListener('keydown', (e) => {
    const c = ctx();
    if (!c) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      c.selectObject();
    } else if (e.key === 'F10' && e.shiftKey && e.target instanceof HTMLElement) {
      e.preventDefault();
      c.openMenu(e.target);
    } else if (e.key === 'Enter' && e.target === prompt) {
      e.preventDefault();
      c.leaveAfter();
    }
  });
  return made;
}

function makeRow(): HTMLElement {
  const li = h('li', 'qe-ix-row qe-pci-row');
  const name = h('input', 'qe-pci-setting-name', {
    type: 'text',
    'data-ix': 'name',
    spellcheck: 'false',
  });
  const value = h('input', 'qe-pci-setting-value', { type: 'text', 'data-ix': 'value' });
  const hint = h('span', 'qe-pci-hint', { 'data-ix': 'hint' });
  const remove = h('button', 'qe-ix-remove', { type: 'button', 'data-ix': 'remove' });
  li.append(name, value, hint, remove);
  const ctxOf = (): RenderContext | undefined => {
    const root = li.closest<HTMLElement>('.qe-ix');
    return root ? live.get(root) : undefined;
  };
  const current = () => li.dataset['id'] ?? '';

  name.addEventListener('change', () => {
    const c = ctxOf();
    if (!c) return;
    const from = current();
    const to = name.value.trim();
    if (to === from) {
      name.removeAttribute('aria-invalid');
      return;
    }
    const others = settingsOf(c.xml)
      .map((s) => s.name)
      .filter((n) => n !== from);
    const problem = settingNameProblem(to, others);
    if (problem) {
      name.setAttribute('aria-invalid', 'true');
      c.announce(c.t(problem));
      return;
    }
    name.removeAttribute('aria-invalid');
    c.edit({
      xml: renameSetting(c.xml, from, to),
      step: true,
      announce: c.t('editor.ix.pci.renamed', { name: to }),
      focus: `[data-id="${to}"] [data-ix="value"]`,
    });
  });
  value.addEventListener('input', () => {
    const c = ctxOf();
    if (c) c.edit({ xml: setSetting(c.xml, current(), value.value) });
  });
  value.addEventListener('change', () => {
    const c = ctxOf();
    if (c) c.announce(c.t('editor.ix.pci.valueSet', { name: current(), value: value.value }));
  });
  remove.addEventListener('click', () => {
    const c = ctxOf();
    if (!c) return;
    const rows = settingsOf(c.xml);
    const at = rows.findIndex((s) => s.name === current());
    const next = rows[at + 1] ?? rows[at - 1];
    c.edit({
      xml: removeSetting(c.xml, current()),
      step: true,
      announce: c.t('editor.ix.pci.removed', { name: current(), count: rows.length - 1 }),
      focus: next ? `[data-id="${next.name}"] [data-ix="name"]` : '[data-ix="add-setting"]',
    });
  });
  li.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
    e.preventDefault();
    if (e.target === name) {
      e.target.dispatchEvent(new Event('change'));
      return;
    }
    const next = li.nextElementSibling?.querySelector<HTMLElement>('[data-ix="name"]');
    (next ?? li.closest('.qe-ix')?.querySelector<HTMLElement>('[data-ix="add-setting"]'))?.focus();
  });
  return li;
}

function renderModules(p: Parts, ctx: RenderContext): void {
  const { t, xml } = ctx;
  const info = pciInfo(xml);
  const items: { id: string; primary?: FileStatus; fallback?: FileStatus }[] = info.modules.map(
    (m) => ({
      id: m.id,
      primary: fileStatus(m.primary),
      ...(m.fallback ? { fallback: fileStatus(m.fallback) } : {}),
    }),
  );
  if (info.module !== '' && !info.modules.some((m) => m.id === info.module))
    items.unshift({ id: info.module });
  syncList(
    p.mods,
    items,
    (i) => i.id || '(unnamed)',
    () => h('li', 'qe-pci-module'),
    (li, item) => {
      li.replaceChildren();
      const code = h('code', '');
      code.textContent = item.id || '…';
      li.append(code);
      if (item.primary) {
        const status = h('span', `qe-pci-status qe-pci-status-${item.primary}`, {
          'data-status': item.primary,
        });
        status.textContent = statusLabel(t, item.primary);
        li.append(' · ', status);
      }
      if (item.fallback) {
        const fb = h('span', 'qe-pci-fallback');
        fb.textContent = `(${t('editor.ix.pci.fallbackStatus', { status: statusLabel(t, item.fallback) })})`;
        li.append(' ', fb);
      }
    },
  );
  if (items.length === 0) {
    const none = h('li', 'qe-pci-module qe-pci-none', { 'data-id': '#none' });
    none.textContent = t('editor.ix.pci.noModules');
    p.mods.replaceChildren(none);
  }
}

function renderRows(p: Parts, ctx: RenderContext): void {
  const { t, xml, state } = ctx;
  const was = state['was'] as Record<string, string> | undefined;
  const rows = settingsOf(xml);
  syncList(
    p.rows,
    rows,
    (s) => s.name,
    makeRow,
    (li, s) => {
      const name = li.querySelector<HTMLInputElement>('[data-ix="name"]');
      const value = li.querySelector<HTMLInputElement>('[data-ix="value"]');
      const hint = li.querySelector<HTMLElement>('[data-ix="hint"]');
      const remove = li.querySelector<HTMLElement>('[data-ix="remove"]');
      if (!name || !value || !hint || !remove) return;
      li.dataset['row'] = `data-${s.name}`;
      if (document.activeElement !== name) setValue(name, s.name);
      setValue(value, s.value);
      setAttr(name, 'aria-label', t('editor.ix.pci.row.nameOf', { name: s.name }));
      setAttr(value, 'aria-label', t('editor.ix.pci.row.valueOf', { name: s.name }));
      setAttr(remove, 'aria-label', t('editor.ix.pci.row.remove', { name: s.name }));
      setText(remove, '×');
      const parts: string[] = [t(`editor.ix.pci.guess.${guessSetting(s.value)}`)];
      if (was) {
        if (!(s.name in was)) parts.push(t('editor.ix.pci.new'));
        else if (was[s.name] !== s.value)
          parts.push(t('editor.ix.pci.was', { value: was[s.name] ?? '' }));
      }
      setText(hint, parts.join(' · '));
    },
  );
  const none = p.rows.querySelector('.qe-pci-rows-none');
  if (rows.length === 0 && !none) {
    const li = h('li', 'qe-pci-rows-none qe-pci-hint');
    li.textContent = t('editor.ix.pci.rows.none');
    p.rows.append(li);
  } else if (rows.length > 0 && none) none.remove();
}

function renderSentenceOf(p: Parts, ctx: RenderContext): void {
  const { t, xml, state } = ctx;
  const info = pciInfo(xml);
  const type = typeName(info.type, t('editor.ix.pci.unknownType'));
  const shape = answerShape(t, state);
  const answerName = xml.attributes['response-identifier'] ?? '';
  const fixed = (key: string, text: string) => ({ text, label: t(`editor.ix.pci.field.${key}`) });
  const common = {
    typeName: fixed('typeName', type),
    answerShape: fixed('answerShape', shape),
    answerName: fixed('answerName', answerName),
  };
  const group = t('editor.ix.sentence.group');
  if (info.modules.length > 1 && info.module === '') {
    renderSentence(p.sentence, {
      t,
      key: SENTENCE_MODULES,
      groupLabel: group,
      parts: {
        ...common,
        moduleCount: fixed('moduleCount', String(info.modules.length)),
        moduleNames: fixed('moduleNames', info.modules.map((m) => m.id).join(', ')),
      },
    });
    return;
  }
  const select = sentenceField(p.sentence, 'module', () =>
    makeSelect('module', (value) => {
      const c = live.get(p.root);
      if (c) c.edit({ xml: setModule(c.xml, value), step: true });
    }),
  );
  const known = packageContext().modules.map((m) => m.id);
  const current = info.module !== '' ? info.module : (info.modules[0]?.id ?? '');
  const ids = [...new Set([...(current ? [current] : []), ...known])];
  setOptions(
    select,
    ids.length > 0 ? ids.map((id) => ({ value: id, label: id })) : [{ value: '', label: '—' }],
    current,
  );
  setAttr(select, 'aria-label', t('editor.ix.pci.field.module'));
  renderSentence(p.sentence, {
    t,
    key: SENTENCE_MODULE,
    groupLabel: group,
    parts: { module: select, ...common },
  });
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-ix') ?? undefined;
  const p = root ? (parts.get(root) ?? build(host)) : build(host);
  live.set(p.root, ctx);
  const { t, xml, state } = ctx;
  const info = pciInfo(xml);
  const promptEl = elementsOf(xml, 'qti-prompt')[0];
  setValue(p.prompt, promptEl ? textOf(promptEl) : '');
  setReadOnly(p.prompt, promptEl !== undefined && !isPlainText(promptEl), t);
  setAttr(p.prompt, 'aria-label', t('editor.interaction.promptLabel'));
  setAttr(p.prompt, 'placeholder', t('editor.interaction.promptPlaceholder'));
  const type = typeName(info.type, t('editor.ix.pci.unknownType'));
  setText(p.name, type);
  setText(p.type, `${t('editor.ix.pci.type')} ${info.type}`);
  const cardEl = p.root.querySelector('.qe-pci-card');
  if (cardEl) setAttr(cardEl, 'aria-label', t('editor.ix.pci.cardLabel', { type }));
  renderModules(p, ctx);
  setText(p.cannot, t('editor.ix.pci.cannotShow'));
  const check = state['openCheck'] as { same?: boolean; count?: number } | undefined;
  p.check.hidden = check === undefined;
  if (check)
    setText(
      p.check,
      check.same
        ? t('editor.ix.pci.checked.same')
        : t('editor.ix.pci.checked.differs', { count: check.count ?? 0 }),
    );
  setText(p.caption, t('editor.ix.pci.markup.caption'));
  const markup = markupOf(xml);
  const sig = markup ? JSON.stringify(markup) : '';
  if (p.markup.dataset['sig'] !== sig) {
    p.markup.dataset['sig'] = sig;
    p.markup.replaceChildren(inertMarkup(markup));
  }
  setText(p.rowsHeading, t('editor.ix.pci.rows.heading'));
  setText(p.add, t('editor.ix.pci.row.add'));
  renderRows(p, ctx);
  renderSentenceOf(p, ctx);
  const sum = p.foot.querySelector('.qe-ix-summary');
  if (sum) setText(sum, summary(t, xml, ctx.key));
}

// ---- try it -------------------------------------------------------------------------------------

function buildTry(host: HTMLElement, ctx: TryCtx): { given(): string[]; fill(): void } {
  const { t, xml } = ctx;
  const info = pciInfo(xml);
  const box = h('div', 'qe-ix-try qe-pci-try');
  const title = h('p', 'qe-ix-title');
  title.textContent = t('editor.ix.pci.try.heading');
  const settings = h('dl', 'qe-pci-try-list');
  const rows = settingsOf(xml);
  const dt = h('dt', '');
  dt.textContent = t('editor.ix.pci.try.settings');
  const dd = h('dd', '');
  dd.textContent =
    rows.length > 0
      ? rows.map((s) => `${s.name}=${s.value}`).join(' · ')
      : t('editor.ix.pci.try.none');
  const vt = h('dt', '');
  vt.textContent = t('editor.ix.pci.try.variables');
  const vd = h('dd', '');
  const vars = [...info.templateVariables, ...info.contextVariables];
  vd.textContent = vars.length > 0 ? vars.join(' · ') : t('editor.ix.pci.try.none');
  settings.append(dt, dd, vt, vd);
  const note = h('p', 'qe-pci-hint');
  note.textContent = t('editor.ix.pci.try.note');
  box.append(title, settings, note);
  host.replaceChildren(box);
  return { given: () => [], fill: () => undefined };
}

export const pciKind: InteractionKind = {
  element: PCI,
  id: 'pci',
  inline: false,
  create: (rid, args) => ({
    xml: createPci(rid, {
      module: str(args?.['module']),
      type: str(args?.['type']),
      path: str(args?.['path']),
    }),
    key: [],
  }),
  declare,
  summary,
  readState(root, xml) {
    const id = xml.attributes['response-identifier'];
    const decl = elementsOf(root, 'qti-response-declaration').find(
      (d) => d.attributes['identifier'] === id,
    );
    const was: Record<string, string> = {};
    for (const s of settingsOf(xml)) was[s.name] = s.value;
    return {
      ...(decl?.attributes['base-type'] ? { baseType: decl.attributes['base-type'] } : {}),
      ...(decl?.attributes['cardinality'] ? { cardinality: decl.attributes['cardinality'] } : {}),
      was,
    };
  },
  render,
  tryIt: { build: buildTry, manual: true },
  firstControl: '.qe-ix-prompt',
};

export { BASE_TYPES as PCI_BASE_TYPES, promptText as pciPromptText };
