import { serializeXml, type XmlElement } from '@qti3-editor/qti-model';
import { h, setText } from './dom';
import type { Binding, InteractionKind, RenderContext } from './kind';
import { CLOSE_POPOVER } from './popover';

/**
 * The old custom interaction (`qti-custom-interaction`, overige.md 2.7): shown (a card and its
 * XML) and written back unchanged, with everything from other namespaces. Nothing here ever
 * changes the XML. It is not in the gallery and cannot be made; Problems carries a note.
 */

export const CUSTOM_INTERACTION = 'qti-custom-interaction';

/** The XML of the element as written, for display only. */
export function xmlSource(xml: XmlElement): string {
  return serializeXml(
    { declaration: null, prologue: [], root: xml, epilogue: [] },
    {
      declaration: false,
      pretty: true,
    },
  ).trimEnd();
}

const live = new WeakMap<HTMLElement, RenderContext>();

function build(host: HTMLElement): HTMLElement {
  const root = h('div', 'qe-ix qe-ix-pop qe-ix-custom');
  const title = h('p', 'qe-ix-title');
  const card = h('p', 'qe-ix-hint', { 'data-ix': 'card' });
  const label = h('p', 'qe-ix-title', {
    'data-ix': 'xml-label',
    id: `${String(Math.random()).slice(2, 8)}-xml`,
  });
  const source = h('pre', 'qe-ix-source', {
    'data-ix': 'xml',
    tabindex: '0',
    role: 'region',
  });
  const done = h('button', 'qe-ix-done', { type: 'button', 'data-ix': 'done' });
  root.append(title, card, label, source, done);
  host.replaceChildren(root);
  done.addEventListener('click', () => {
    root.dispatchEvent(new CustomEvent(CLOSE_POPOVER, { bubbles: true }));
  });
  return root;
}

function render(host: HTMLElement, ctx: RenderContext): void {
  const root = host.querySelector<HTMLElement>(':scope > .qe-ix') ?? build(host);
  live.set(root, ctx);
  const { t, xml } = ctx;
  const q = (sel: string) => root.querySelector<HTMLElement>(sel);
  const title = q('.qe-ix-title');
  const card = q('[data-ix="card"]');
  const label = q('[data-ix="xml-label"]');
  const source = q('[data-ix="xml"]');
  const done = q('[data-ix="done"]');
  if (!title || !card || !label || !source || !done) return;
  setText(title, t('editor.interaction.custom.popoverLabel'));
  setText(card, t('editor.ix.custom.card'));
  setText(label, t('editor.ix.custom.xml'));
  source.setAttribute('aria-labelledby', label.id);
  setText(source, xmlSource(xml));
  setText(done, t('editor.interaction.done'));
}

const declare = (): Binding => ({ baseType: 'string', cardinality: 'single' });

export const customKind: InteractionKind = {
  element: CUSTOM_INTERACTION,
  id: 'custom',
  inline: true,
  create: () => {
    throw new Error('A custom interaction cannot be made');
  },
  declare,
  summary: (t) => t('editor.ix.custom.summary'),
  chip: (t) => ({ text: t('editor.ix.custom.chip'), label: t('editor.ix.custom.chipLabel') }),
  popoverLabel: (t) => t('editor.interaction.custom.popoverLabel'),
  render,
  firstControl: '[data-ix="xml"]',
};
