import { serializeXml, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { EditorView, NodeView, NodeViewConstructor } from '@tiptap/pm/view';
import { mathToAriaLabel } from '../page/formula';
import { defaultConditionOf } from '../page/show';
import { blockName } from './announce';
import type { Translate } from './types';

/**
 * Node views of the page (vlak.md sections 3 and 5). Every object has `role=group` (blocks) or
 * `role=img` (inline atoms), an `aria-roledescription` and a computed `aria-label`, set by the
 * node view itself (R2) and recomputed in `update()` (R1). Objects are tab stops (`tabindex=0`).
 *
 * Hooks for tests: `[data-qe-object]` (value: the node type name), `.qe-object-tab` (the visible
 * tab), `[data-needs-description]`.
 */

export interface NodeViewEnv {
  t: Translate;
}

const MATHML_NS = 'http://www.w3.org/1998/Math/MathML';

/** Node types that are objects: tab stops that Esc and the block keys can land on. */
export const OBJECT_TYPES: ReadonlySet<string> = new Set([
  'interaction',
  'interaction_inline',
  'feedback_block',
  'rubric_block',
  'template_block',
  'math',
  'image',
  'printed_variable',
]);

const elementsOf = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

const textOf = (n: XmlNode): string =>
  n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(textOf).join('') : '';

const clean = (s: string) => s.replaceAll(/\s+/g, ' ').trim();

const interactionKind = (el: XmlElement): string =>
  el.name.replace(/^qti-/, '').replace(/-interaction$/, '');

const CHOICE_NAMES = new Set([
  'qti-simple-choice',
  'qti-simple-associable-choice',
  'qti-hottext',
  'qti-simple-match-set',
]);

/** Names of the children that count as "answers" of a block interaction. */
function choicesOf(el: XmlElement): XmlElement[] {
  const out: XmlElement[] = [];
  const walk = (e: XmlElement) => {
    for (const c of elementsOf(e)) {
      if (CHOICE_NAMES.has(c.name)) out.push(c);
      else walk(c);
    }
  };
  walk(el);
  return out.filter((c) => c.name === 'qti-simple-choice' || c.name === 'qti-hottext');
}

const xmlOf = (node: PMNode): XmlElement | null => (node.attrs['xml'] as XmlElement | null) ?? null;

/** The label of a block interaction, e.g. "Multiple choice question, 3 answers". */
export function interactionLabel(t: Translate, node: PMNode): string {
  const el = xmlOf(node);
  if (!el) return t('editor.page.block.interaction');
  const kind = interactionKind(el);
  const known = `editor.page.object.interaction.${kind}`;
  const name = t(known);
  const base =
    name === known ? t('editor.page.object.interaction.generic', { name: el.name }) : name;
  const n = choicesOf(el).length;
  return n > 0 ? `${base}, ${t('editor.page.object.answers', { count: n })}` : base;
}

export function inlineInteractionLabel(t: Translate, node: PMNode): string {
  const el = xmlOf(node);
  if (!el) return t('editor.page.object.inline.generic', { name: '' });
  const kind = interactionKind(el);
  const known = `editor.page.object.inline.${kind}`;
  const name = t(known);
  return name === known ? t('editor.page.object.inline.generic', { name: el.name }) : name;
}

export function feedbackLabel(t: Translate, node: PMNode): string {
  const id = (node.attrs['identifier'] as string | null) ?? '';
  const condition = defaultConditionOf(id);
  if (!condition) return t('editor.page.object.feedbackCustom');
  const hide = ((node.attrs['show-hide'] as string | null) ?? 'show') === 'hide';
  return t(`editor.page.object.feedback${hide ? 'Hidden' : 'Shown'}.${condition}`);
}

export function rubricLabel(t: Translate, node: PMNode): string {
  const views = ((node.attrs['view'] as string | null) ?? '').split(/\s+/).filter(Boolean);
  return views.length > 0
    ? t('editor.page.object.rubric', { views: views.join(', ') })
    : t('editor.page.object.rubricAny');
}

export function imageLabel(t: Translate, node: PMNode): string {
  const alt = ((node.attrs['alt'] as string | null) ?? '').trim();
  if (alt) return t('editor.page.object.picture', { text: alt });
  if (node.attrs['missingData'] === true) return t('editor.page.object.pictureMissing');
  if (node.attrs['needsDescription'] === true) return t('editor.page.object.pictureNotDescribed');
  return t('editor.page.object.pictureDecorative');
}

export function formulaLabel(t: Translate, node: PMNode): string {
  const spoken = ((node.attrs['spoken'] as string | null) ?? '').trim();
  const el = xmlOf(node);
  return t('editor.page.object.formula', { text: spoken || (el ? mathToAriaLabel(el) : '') });
}

/** The announced name of any node: its object label, else the plain block name. */
export function nodeLabel(t: Translate, node: PMNode): string {
  switch (node.type.name) {
    case 'interaction':
      return interactionLabel(t, node);
    case 'interaction_inline':
      return inlineInteractionLabel(t, node);
    case 'feedback_block':
    case 'feedback_inline':
      return feedbackLabel(t, node);
    case 'rubric_block':
      return rubricLabel(t, node);
    case 'template_block':
      return t('editor.page.object.template');
    case 'image':
      return imageLabel(t, node);
    case 'math':
      return formulaLabel(t, node);
    case 'printed_variable':
      return t('editor.page.object.printedVariable');
    default:
      return blockName(t, node);
  }
}

/** The source of a formula as a string, for the formula dialog. */
export function mathSource(node: PMNode): string {
  const el = xmlOf(node);
  if (!el) return '';
  return serializeXml(
    { declaration: null, prologue: [], root: el, epilogue: [] },
    { declaration: false },
  ).trim();
}

// ---------------------------------------------------------------------------------------------

const make = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] => {
  const el = document.createElement(tag);
  el.className = className;
  return el;
};

const isControl = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('button, input, select, textarea, a[href]') !== null;

/** R4: events from controls inside a node view never reach the editor. */
const stopControlEvents = (event: Event): boolean => isControl(event.target);

/** Sets the object attributes on the frame (R2: in the node view itself). */
function setFrame(
  dom: HTMLElement,
  type: string,
  role: 'group' | 'img',
  roleDescription: string,
  label: string,
): void {
  dom.dataset['qeObject'] = type;
  dom.setAttribute('role', role);
  dom.setAttribute('aria-roledescription', roleDescription);
  dom.setAttribute('aria-label', label);
  dom.tabIndex = 0;
}

/** Frame with a summary of the XML (generic interaction frame until the step 3 editors). */
function interactionView(env: NodeViewEnv): NodeViewConstructor {
  return (initial) => {
    const { t } = env;
    const dom = make('div', 'qe-object qe-interaction');
    dom.contentEditable = 'false';
    const tab = make('span', 'qe-object-tab');
    tab.setAttribute('aria-hidden', 'true');
    const body = make('div', 'qe-object-body');
    dom.append(tab, body);
    let shown: PMNode | null = null;

    const render = (node: PMNode) => {
      const label = interactionLabel(t, node);
      setFrame(
        dom,
        'interaction',
        'group',
        t('editor.page.object.roledescription.interaction'),
        label,
      );
      tab.textContent = label;
      const el = xmlOf(node);
      body.replaceChildren();
      if (!el) return;
      for (const child of elementsOf(el)) {
        if (child.name === 'qti-prompt') {
          const p = make('p', 'qe-prompt');
          p.textContent = clean(textOf(child));
          body.append(p);
        }
      }
      const choices = choicesOf(el);
      if (choices.length > 0) {
        const list = make('ol', 'qe-answers');
        for (const c of choices) {
          const li = make('li', 'qe-answer');
          li.textContent = clean(textOf(c));
          list.append(li);
        }
        body.append(list);
      }
    };
    render(initial);
    shown = initial;

    const view: NodeView = {
      dom,
      update(node) {
        if (node.type !== shown?.type) return false;
        if (node !== shown) render(node);
        shown = node;
        return true;
      },
      stopEvent: stopControlEvents,
      ignoreMutation: () => true,
      selectNode() {
        dom.classList.add('qe-selected');
      },
      deselectNode() {
        dom.classList.remove('qe-selected');
      },
    };
    return view;
  };
}

/** Block with editable content: feedback, template and rubric blocks. */
function containerView(
  env: NodeViewEnv,
  kind: 'feedback' | 'rubric' | 'template',
  labelOf: (t: Translate, node: PMNode) => string,
): NodeViewConstructor {
  return (initial) => {
    const { t } = env;
    const dom = make('div', `qe-object qe-${kind}`);
    const tab = make('span', 'qe-object-tab');
    tab.contentEditable = 'false';
    tab.setAttribute('aria-hidden', 'true');
    const contentDOM = make('div', 'qe-object-content');
    dom.append(tab, contentDOM);
    let shown: PMNode = initial;

    const render = (node: PMNode) => {
      const label = labelOf(t, node);
      setFrame(
        dom,
        node.type.name,
        'group',
        t(`editor.page.object.roledescription.${kind}`),
        label,
      );
      tab.textContent = label;
      const lang =
        (node.attrs['lang'] as string | null) ?? (node.attrs['xmlLang'] as string | null);
      if (lang) dom.setAttribute('lang', lang);
      else dom.removeAttribute('lang');
    };
    render(initial);

    const view: NodeView = {
      dom,
      contentDOM,
      update(node) {
        if (node.type !== shown.type) return false;
        shown = node;
        render(node);
        return true;
      },
      stopEvent: stopControlEvents,
      // Only changes inside the content area are the editor's business (R2).
      ignoreMutation: (m) =>
        m.type === 'selection'
          ? false
          : m.type === 'attributes'
            ? m.target === dom || !contentDOM.contains(m.target)
            : m.target !== contentDOM && !contentDOM.contains(m.target),
      selectNode() {
        dom.classList.add('qe-selected');
      },
      deselectNode() {
        dom.classList.remove('qe-selected');
      },
    };
    return view;
  };
}

/** Builds MathML DOM from the XML tree of a formula. */
function mathToDom(el: XmlElement): Element {
  const out = document.createElementNS(el.ns ?? MATHML_NS, el.name);
  for (const [k, v] of Object.entries(el.attributes)) {
    if (v !== undefined && !k.startsWith('xmlns')) out.setAttribute(k, v);
  }
  for (const c of el.children) {
    if (c.kind === 'element') out.append(mathToDom(c));
    else if (c.kind === 'text') out.append(c.value);
  }
  return out;
}

function inlineAtomView(
  env: NodeViewEnv,
  type: string,
  labelOf: (t: Translate, node: PMNode) => string,
  renderInner: (node: PMNode, dom: HTMLElement) => void,
): NodeViewConstructor {
  return (initial) => {
    const { t } = env;
    const dom = make('span', `qe-atom qe-${type.replace('_', '-')}`);
    dom.contentEditable = 'false';
    let shown: PMNode = initial;
    const render = (node: PMNode) => {
      setFrame(dom, type, 'img', t('editor.page.object.roledescription.atom'), labelOf(t, node));
      dom.removeAttribute('data-needs-description');
      renderInner(node, dom);
    };
    render(initial);
    const view: NodeView = {
      dom,
      update(node) {
        if (node.type !== shown.type) return false;
        shown = node;
        render(node);
        return true;
      },
      stopEvent: stopControlEvents,
      ignoreMutation: () => true,
      selectNode() {
        dom.classList.add('qe-selected');
      },
      deselectNode() {
        dom.classList.remove('qe-selected');
      },
    };
    return view;
  };
}

/** The node views of the page schema, keyed by node type name. */
export function createNodeViews(env: NodeViewEnv): Record<string, NodeViewConstructor> {
  return {
    interaction: interactionView(env),
    feedback_block: containerView(env, 'feedback', feedbackLabel),
    rubric_block: containerView(env, 'rubric', rubricLabel),
    template_block: containerView(env, 'template', (t) => t('editor.page.object.template')),
    interaction_inline: inlineAtomView(
      env,
      'interaction_inline',
      inlineInteractionLabel,
      (n, dom) => {
        const label = inlineInteractionLabel(env.t, n);
        dom.replaceChildren(Object.assign(document.createElement('span'), { textContent: label }));
        dom.firstElementChild?.setAttribute('aria-hidden', 'true');
      },
    ),
    printed_variable: inlineAtomView(
      env,
      'printed_variable',
      (t) => t('editor.page.object.printedVariable'),
      (_n, dom) => {
        const s = document.createElement('span');
        s.setAttribute('aria-hidden', 'true');
        s.textContent = env.t('editor.page.object.printedVariable');
        dom.replaceChildren(s);
      },
    ),
    math: inlineAtomView(env, 'math', formulaLabel, (node, dom) => {
      const el = xmlOf(node);
      const wrap = document.createElement('span');
      wrap.setAttribute('aria-hidden', 'true');
      if (el) wrap.append(mathToDom(el));
      dom.dataset['display'] = el?.attributes['display'] === 'block' ? 'block' : 'inline';
      dom.replaceChildren(wrap);
    }),
    image: inlineAtomView(env, 'image', imageLabel, (node, dom) => {
      const img = document.createElement('img');
      img.setAttribute('alt', '');
      img.setAttribute('aria-hidden', 'true');
      img.src = (node.attrs['src'] as string | null) ?? '';
      const width = node.attrs['width'] as string | null;
      if (width) img.setAttribute('width', width);
      if (node.attrs['needsDescription'] === true) dom.dataset['needsDescription'] = 'true';
      dom.classList.toggle('qe-missing-data', node.attrs['missingData'] === true);
      dom.replaceChildren(img);
    }),
  };
}

/** The DOM of the object at a position, when it is a focusable frame. */
export function objectDom(view: EditorView, pos: number): HTMLElement | null {
  const dom = view.nodeDOM(pos);
  return dom instanceof HTMLElement && dom.dataset['qeObject'] ? dom : null;
}
