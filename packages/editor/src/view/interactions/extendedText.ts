import { createElement, type QtiChild, type XmlElement } from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { setPrompt } from './choice';
import { h, setAttr, setText, setValue, setReadOnly } from './dom';
import type { Binding, InteractionKind, RenderContext } from './kind';
import { elementsOf, isPlainText, textOf, withAttr } from './model';

/**
 * Extended text, "Long answer" (`qti-extended-text-interaction`, interacties.md 2.9). It is
 * scored by a person, so it has no key: the key stays `[]` and nothing in this kind ever writes a
 * `qti-correct-response` (an official item that has one keeps it, as read). The base type is read
 * from the declaration when the item opens, so changing a setting never changes it by itself.
 */

const BASE_TYPES = ['string', 'integer', 'float'];

export function createLongAnswer(responseIdentifier: string): { xml: XmlElement; key: string[] } {
  return {
    xml: createElement(
      'qti-extended-text-interaction',
      { 'response-identifier': responseIdentifier, 'expected-lines': '8' },
      [createElement('qti-prompt', {}, [])] as QtiChild<'qti-extended-text-interaction'>[],
    ),
    key: [],
  };
}

export const maxStrings = (xml: XmlElement): number =>
  Number.parseInt(xml.attributes['max-strings'] ?? '0', 10) || 0;

/** The number of lines the box shows: `expected-lines`, else 3. */
export const expectedLines = (xml: XmlElement): number =>
  Number.parseInt(xml.attributes['expected-lines'] ?? '', 10) || 3;

/** Sets or clears (empty value) an attribute of the interaction. */
export const setAttribute = (xml: XmlElement, name: string, value: string): XmlElement =>
  withAttr(xml, name, value === '' ? null : value);

/** Replaces the class tokens of one group (for example the box height) by `token`, or by nothing. */
export function setClassOf(
  xml: XmlElement,
  group: readonly string[],
  token: string | null,
): XmlElement {
  const classes = (xml.attributes['class'] ?? '').split(/\s+/).filter(Boolean);
  const next = [...classes.filter((c) => !group.includes(c)), ...(token ? [token] : [])];
  return withAttr(xml, 'class', next.length > 0 ? next.join(' ') : null);
}

export const HEIGHT_CLASSES = ['qti-height-lines-3', 'qti-height-lines-6', 'qti-height-lines-15'];
export const COUNTER_CLASSES = ['qti-counter-up', 'qti-counter-down'];

function declare(
  xml: XmlElement,
  _key: readonly string[],
  state?: Readonly<Record<string, unknown>>,
): Binding {
  const base = state?.['baseType'];
  return {
    baseType: typeof base === 'string' && BASE_TYPES.includes(base) ? base : 'string',
    cardinality: maxStrings(xml) > 1 ? 'multiple' : 'single',
  };
}

function summary(t: Translate, xml: XmlElement): string {
  const format = xml.attributes['format'] ?? 'plain';
  return t('editor.interaction.extended-text.summary', {
    count: expectedLines(xml),
    format: t(`editor.interaction.extended-text.format.${format}`),
  });
}

const live = new WeakMap<HTMLElement, RenderContext>();

function build(host: HTMLElement): HTMLElement {
  const root = h('div', 'qe-ix');
  const prompt = h('input', 'qe-ix-prompt', { type: 'text', 'data-ix': 'prompt' });
  const box = h('div', 'qe-ix-box', { 'aria-hidden': 'true' });
  const foot = h('div', 'qe-ix-foot');
  foot.append(h('span', 'qe-ix-summary', { 'aria-hidden': 'true' }));
  root.append(prompt, box, foot);
  host.replaceChildren(root);
  const ctx = () => live.get(root);
  prompt.addEventListener('input', () => {
    const c = ctx();
    if (c) c.edit({ xml: setPrompt(c.xml, prompt.value) });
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
  return root;
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-ix') ?? build(host);
  live.set(root, ctx);
  const { t, xml } = ctx;
  const prompt = root.querySelector<HTMLInputElement>('.qe-ix-prompt');
  const box = root.querySelector<HTMLElement>('.qe-ix-box');
  const sum = root.querySelector<HTMLElement>('.qe-ix-summary');
  if (!prompt || !box || !sum) return;
  const promptEl = elementsOf(xml, 'qti-prompt')[0];
  setValue(prompt, promptEl ? textOf(promptEl) : '');
  setReadOnly(prompt, promptEl !== undefined && !isPlainText(promptEl), t);
  setAttr(prompt, 'aria-label', t('editor.interaction.promptLabel'));
  setAttr(prompt, 'placeholder', t('editor.interaction.promptPlaceholder'));
  box.style.minHeight = `${String(expectedLines(xml) * 1.5)}em`;
  setText(
    box,
    xml.attributes['placeholder-text'] ?? t('editor.interaction.extended-text.placeholder'),
  );
  setText(sum, summary(t, xml));
}

export const extendedTextKind: InteractionKind = {
  element: 'qti-extended-text-interaction',
  id: 'extended-text',
  inline: false,
  create: createLongAnswer,
  declare,
  summary: (t, xml) => summary(t, xml),
  readState(root, xml) {
    const decl = elementsOf(root, 'qti-response-declaration').find(
      (d) => d.attributes['identifier'] === xml.attributes['response-identifier'],
    );
    const base = decl?.attributes['base-type'];
    return base && BASE_TYPES.includes(base) ? { baseType: base } : null;
  },
  /** A long answer is scored by a person: after a change from an answer box its mapping goes. */
  syncDeclaration(decl, _xml, _key, state) {
    if (state['dropMapping'] !== true) return decl;
    const children = decl.children.filter(
      (c) => !(c.kind === 'element' && c.name === 'qti-mapping'),
    );
    return children.length === decl.children.length ? decl : { ...decl, children };
  },
  render,
  firstControl: '.qe-ix-prompt',
};
