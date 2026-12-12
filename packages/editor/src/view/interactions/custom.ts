import {
  createElement,
  parseXml,
  QTI_ASI_NAMESPACE,
  QtiParseError,
  serializeXml,
  type XmlElement,
} from '@qti3-editor/qti-model';
import type { ExtraSetting } from '../../scoring/expr';
import { h, setText } from './dom';
import type { Binding, InteractionKind, RenderContext } from './kind';
import { CLOSE_POPOVER } from './popover';

/**
 * The old custom interaction (`qti-custom-interaction`, overige.md 2.7, ADR 0047 section 1): a card
 * and a source field. The content is XML the author types; it has to be well-formed (any
 * namespace is allowed) and goes in as written. It is made with *Insert > More > Custom interaction
 * (deprecated)...*; it is not converted to a portable custom interaction.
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
  inline: false,
  create: (responseIdentifier, args = {}) => {
    const made = createCustom(
      typeof args['responseIdentifier'] === 'string' && args['responseIdentifier'] !== ''
        ? args['responseIdentifier']
        : responseIdentifier,
      {
        source: typeof args['source'] === 'string' ? args['source'] : '',
        className: typeof args['class'] === 'string' ? args['class'] : '',
      },
    );
    if (!made.ok) throw new Error('The source of a custom interaction has to be well-formed');
    return { xml: made.xml, key: [] };
  },
  dialog: (args) => (args['source'] === undefined ? { kind: 'customInsert' } : null),
  declare,
  summary: (t) => t('editor.ix.custom.summary'),
  chip: (t) => ({ text: t('editor.ix.custom.chip'), label: t('editor.ix.custom.chipLabel') }),
  popoverLabel: (t) => t('editor.interaction.custom.popoverLabel'),
  render,
  firstControl: '[data-ix="xml"]',
};

// ---- the source field (ADR 0047 section 1) ------------------------------------------------------

/** What stands inside the element, as the author edits it. */
export function customSource(xml: XmlElement): string {
  const whole = serializeXml(
    { declaration: null, prologue: [], root: xml, epilogue: [] },
    { declaration: false, pretty: false },
  ).trimEnd();
  if (/^<qti-custom-interaction(?:[^>"]|"[^"]*")*\/>$/.test(whole)) return '';
  return whole
    .replace(/^<qti-custom-interaction(?:[^>"]|"[^"]*")*>/, '')
    .replace(/<\/qti-custom-interaction>$/, '');
}

export type CustomResult = { ok: true; xml: XmlElement } | { ok: false; line: number | null };

/** `xml` with its content replaced by `source`; not well-formed: the line of the problem, no change. */
export function setCustomSource(xml: XmlElement, source: string): CustomResult {
  const declared = Object.entries(xml.namespaces)
    .filter(([prefix]) => prefix !== '')
    .map(([prefix, uri]) => ` xmlns:${prefix}="${uri.replaceAll('"', '&quot;')}"`)
    .join('');
  try {
    const doc = parseXml(
      `<qti-custom-interaction xmlns="${QTI_ASI_NAMESPACE}"${declared}>${source}</qti-custom-interaction>`,
    );
    return { ok: true, xml: { ...xml, children: doc.root.children } };
  } catch (error) {
    return { ok: false, line: error instanceof QtiParseError ? (error.line ?? null) : null };
  }
}

/** A new custom interaction around `source` (may be empty) with an optional class. */
export function createCustom(
  responseIdentifier: string,
  options: { source?: string; className?: string } = {},
): CustomResult {
  const base = createElement('qti-custom-interaction' as 'qti-prompt', {
    'response-identifier': responseIdentifier,
    ...(options.className?.trim() ? { class: options.className.trim() } : {}),
  });
  return setCustomSource(base, options.source ?? '');
}

// ---- attributes from other tools (ADR 0047 section 1 point 2) ----------------------------------

/** The attributes of the element that belong to another namespace (`##other`), with their namespace. */
export function foreignAttributes(xml: XmlElement): ExtraSetting[] {
  const out: ExtraSetting[] = [];
  for (const [qname, value] of Object.entries(xml.attributes)) {
    const colon = qname.indexOf(':');
    if (colon < 0 || value === undefined) continue;
    const prefix = qname.slice(0, colon);
    if (prefix === 'xml' || prefix === 'xmlns') continue;
    out.push({ prefix, name: qname.slice(colon + 1), ns: xml.namespaces[prefix] ?? '', value });
  }
  return out;
}

/**
 * The element with exactly these attributes from other namespaces (the rows are valid and none
 * repeats). A namespace the element already declares keeps its prefix, a new one gets `ns1`, `ns2`, ...
 */
export function withForeignAttributes(xml: XmlElement, rows: readonly ExtraSetting[]): XmlElement {
  const attributes = { ...xml.attributes };
  for (const qname of Object.keys(attributes)) {
    const prefix = qname.split(':')[0];
    if (qname.includes(':') && prefix !== 'xml' && prefix !== 'xmlns')
      Reflect.deleteProperty(attributes, qname);
  }
  const namespaces = { ...xml.namespaces };
  const prefixOf = (row: ExtraSetting): string => {
    if (row.prefix !== '' && (row.ns === '' || namespaces[row.prefix] === row.ns))
      return row.prefix;
    const declared = Object.entries(namespaces).find(([, uri]) => uri === row.ns)?.[0];
    if (declared) return declared;
    let n = 1;
    while (`ns${String(n)}` in namespaces) n += 1;
    namespaces[`ns${String(n)}`] = row.ns;
    return `ns${String(n)}`;
  };
  for (const row of rows) attributes[`${prefixOf(row)}:${row.name}`] = row.value;
  return { ...xml, attributes, namespaces };
}
