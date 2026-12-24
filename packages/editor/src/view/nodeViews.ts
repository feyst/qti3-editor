import { shownTextOf } from '../template/showPlugin';
import {
  serializeXml,
  type ItemDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, Selection } from '@tiptap/pm/state';
import type { Decoration, EditorView, NodeView, NodeViewConstructor } from '@tiptap/pm/view';
import { ssmlElementOfNode } from '../a11y/ssmlElements';
import { mathToAriaLabel } from '../page/formula';
import { defaultConditionOf } from '../page/show';
import { blockName } from './announce';
import { inlineKindView } from './interactions/inlineView';
import { kindNodeViews, kindOf } from './interactions/registry';
import type { EditChange, RenderContext } from './interactions/kind';
import type { Translate } from './types';
import { onMissingPicture, resolveMediaSrc } from './mediaSrc';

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
  /** The item as Save would write it now. */
  item?: () => ItemDocument;
  /** Says something through the page's status region. */
  announce?: (text: string) => void;
  /** Shift+F10 on a control inside an object. */
  openMenu?: (pos: number, anchor: HTMLElement) => void;
  /** The Picture button of an answer or option: the app opens the Picture dialog for it. */
  pickPicture?: (pos: number, id: string) => void;
  /** Template variables filled in into formulas (`math-variable`, ADR 0054 section 1). */
  mathVariables?: () => ReadonlySet<string>;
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
/**
 * The name of an interaction frame: its label and the summary of the kind, with the kind named once
 * ("Multiple choice, 3 answers, 0 correct · students pick one", not "Multiple choice, 3 answers.
 * Multiple choice, 0 correct · students pick one").
 */
export function frameLabel(label: string, summary: string): string {
  const kindName = label.split(',')[0] ?? '';
  const rest = summary.startsWith(kindName)
    ? summary.slice(kindName.length).replace(/^[\s,.:]+/, '')
    : summary;
  return rest === '' ? label : `${label}, ${rest}`;
}

/** What the kind of a question is called ("Click areas on a picture"). */
export function interactionName(t: Translate, el: XmlElement): string {
  const known = `editor.page.object.interaction.${interactionKind(el)}`;
  const name = t(known);
  return name === known ? t('editor.page.object.interaction.generic', { name: el.name }) : name;
}

export function interactionLabel(t: Translate, node: PMNode): string {
  const el = xmlOf(node);
  if (!el) return t('editor.page.block.interaction');
  const base = interactionName(t, el);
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
  // The blocks of a hint button (ADR 0029 sections 2a and 2e): the button is their condition.
  if (!condition && node.attrs['outcome-identifier'] === 'FEEDBACK') {
    if (id.startsWith('HINT_')) return t('editor.page.object.feedbackHint');
    if (id.startsWith('END_')) return t('editor.page.object.feedbackPressed');
  }
  if (!condition) return t('editor.page.object.feedbackCustom');
  const hide = ((node.attrs['show-hide'] as string | null) ?? 'show') === 'hide';
  return t(`editor.page.object.feedback${hide ? 'Hidden' : 'Shown'}.${condition}`);
}

/** A role of a rubric block in teacher's words ("candidate" is "students"); unknown tokens stay as written. */
function roleName(t: Translate, view: string): string {
  const key = `editor.page.object.view.${view}`;
  const text = t(key);
  return text === key ? view : text;
}

/** The roles of a `view` value (space or comma separated tokens), in teacher's words, joined by ", ". */
export function roleNames(t: Translate, views: string): string {
  return views
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((v) => roleName(t, v))
    .join(', ');
}

export function rubricLabel(t: Translate, node: PMNode): string {
  const views = ((node.attrs['view'] as string | null) ?? '').split(/\s+/).filter(Boolean);
  return views.length > 0
    ? t('editor.page.object.rubric', { views: roleNames(t, views.join(' ')) })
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
      return printedLabel(t, node);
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
  target instanceof Element &&
  target.closest('button, input, select, textarea, a[href], [role="slider"]') !== null;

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

let objectCounter = 0;

/**
 * The frame of a block interaction. A registered kind draws its own rows, key and footer inside
 * it; any other interaction gets a read-only summary (the XML is kept as it is).
 */
function interactionView(env: NodeViewEnv): NodeViewConstructor {
  return (initial, view, getPos) => {
    const { t } = env;
    const uid = `qe-ix-${String(objectCounter++)}`;
    const dom = make('div', 'qe-object qe-interaction');
    dom.contentEditable = 'false';
    const tab = make('span', 'qe-object-tab');
    tab.setAttribute('aria-hidden', 'true');
    const body = make('div', 'qe-object-body');
    dom.append(tab, body);
    let shown: PMNode = initial;

    const context = (node: PMNode): RenderContext => ({
      t,
      uid,
      ...(env.item ? { item: env.item } : {}),
      xml: xmlOf(node) as XmlElement,
      key: (node.attrs['key'] as string[] | null) ?? [],
      state: (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {},
      announce: (text) => env.announce?.(text),
      edit: (change) => {
        edit(change);
      },
      selectObject: () => {
        const pos = getPos();
        if (pos === undefined) return;
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
        dom.focus();
      },
      leaveAfter: () => {
        const pos = getPos();
        if (pos === undefined) return;
        const after = pos + shown.nodeSize;
        view.dispatch(view.state.tr.setSelection(Selection.near(view.state.doc.resolve(after), 1)));
        view.dom.focus();
      },
      openMenu: (anchor) => {
        const pos = getPos();
        if (pos !== undefined) env.openMenu?.(pos, anchor);
      },
      pickPicture: (id) => {
        const pos = getPos();
        if (pos !== undefined) env.pickPicture?.(pos, id);
      },
    });

    const edit = (change: EditChange) => {
      const pos = getPos();
      if (pos === undefined) return;
      const node = view.state.doc.nodeAt(pos);
      if (!node) return;
      const touched =
        change.xml !== undefined || change.key !== undefined || change.state !== undefined;
      if (touched) {
        const attrs = {
          ...node.attrs,
          ...(change.xml ? { xml: change.xml } : {}),
          ...(change.key ? { key: change.key } : {}),
          ...(change.state
            ? { editor: { ...(node.attrs['editor'] as object), ...change.state } }
            : {}),
        };
        let tr = view.state.tr.setNodeMarkup(pos, undefined, attrs);
        if (change.step) tr = closeHistory(tr);
        view.dispatch(tr);
      } else render(node);
      if (change.announce) env.announce?.(change.announce);
      if (change.focus) body.querySelector<HTMLElement>(change.focus)?.focus();
    };

    const render = (node: PMNode) => {
      const label = interactionLabel(t, node);
      const el = xmlOf(node);
      const kind = el ? kindOf(el.name) : undefined;
      setFrame(
        dom,
        'interaction',
        'group',
        t('editor.page.object.roledescription.interaction'),
        kind && el
          ? frameLabel(label, kind.summary(t, el, context(node).key, context(node).state))
          : label,
      );
      tab.textContent = label;
      if (!el) return;
      if (kind) {
        kind.render(body, context(node));
        return;
      }
      body.replaceChildren();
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

    // A control inside the object was used: the object is what Properties shows.
    dom.addEventListener('focusin', (event) => {
      const pos = getPos();
      if (pos === undefined || event.target === dom) return;
      const sel = view.state.selection;
      if (sel instanceof NodeSelection && sel.from === pos) return;
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
    });

    const nodeView: NodeView = {
      dom,
      update(node) {
        if (node.type !== shown.type) return false;
        if (node !== shown) {
          shown = node;
          render(node);
        }
        return true;
      },
      // A kind with a panel of its own (3b) keeps every event inside its frame (R4).
      stopEvent: (e) =>
        stopControlEvents(e) ||
        (e.target instanceof Node &&
          body.contains(e.target) &&
          kindOf(xmlOf(shown)?.name ?? '')?.ownEvents === true),
      ignoreMutation: () => true,
      selectNode() {
        dom.classList.add('qe-selected');
      },
      deselectNode() {
        dom.classList.remove('qe-selected');
      },
    };
    return nodeView;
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

/**
 * Marks the `mi`/`ci` that the drawn value of a template variable replaces (info§2.3.3): a dotted
 * line, with the variable in the tooltip (ADR 0054 section 1). Returns the names it marked.
 */
function markTemplateVariables(t: Translate, wrap: Element, names: ReadonlySet<string>): string[] {
  const marked = new Set<string>();
  if (names.size === 0) return [];
  for (const el of wrap.querySelectorAll('mi, ci')) {
    if (el.namespaceURI !== MATHML_NS || el.children.length > 0) continue;
    const name = el.textContent.trim();
    if (!names.has(name)) continue;
    el.classList.add('qe-template-var');
    el.setAttribute('data-template-var', name);
    el.setAttribute('title', t('editor.page.formula.templateVar', { name }));
    marked.add(name);
  }
  return [...marked];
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

// ---- 6 template ----
const printedName = (node: PMNode): string =>
  ((node.attrs['xml'] as XmlElement | null)?.attributes['identifier'] ?? '').trim();

/** "Value of a": the accessible name of a `qti-printed-variable` on the page (ADR 0045). */
function printedLabel(t: Translate, node: PMNode, shownText: string | null = null): string {
  const name = printedName(node);
  if (name && shownText !== null)
    return t('editor.page.object.printedVariableShown', { name, value: shownText });
  return name
    ? t('editor.page.object.printedVariableOf', { name })
    : t('editor.page.object.printedVariable');
}

const textOfXml = (nodes: readonly XmlNode[]): string =>
  nodes
    .map((n) => (n.kind === 'text' ? n.value : n.kind === 'element' ? textOfXml(n.children) : ''))
    .join('');

/** "Spoken as marked: sub, “km/h”": the accessible name of an SSML element on the page. */
function ssmlLabel(t: Translate, node: PMNode): string {
  const el = ssmlElementOfNode(node);
  const words = el ? textOfXml(el.children).replace(/\s+/g, ' ').trim() : '';
  return words === ''
    ? t('editor.ssml.objectEmpty', { name: el?.name ?? '' })
    : t('editor.ssml.object', { name: el?.name ?? '', words });
}

function inlineAtomView(
  env: NodeViewEnv,
  type: string,
  labelOf: (t: Translate, node: PMNode, shownText: string | null) => string,
  renderInner: (node: PMNode, dom: HTMLElement, shownText: string | null) => void,
): NodeViewConstructor {
  return (initial, _view, _getPos, decorations) => {
    const { t } = env;
    const dom = make('span', `qe-atom qe-${type.replace('_', '-')}`);
    dom.contentEditable = 'false';
    let shown: PMNode = initial;
    // ---- 6 template ---- "Show draw n": the value a field has in that draw (showPlugin.ts)
    const render = (node: PMNode, decos: readonly Decoration[]) => {
      const shownText = shownTextOf(decos);
      setFrame(
        dom,
        type,
        'img',
        t('editor.page.object.roledescription.atom'),
        labelOf(t, node, shownText),
      );
      dom.removeAttribute('data-needs-description');
      renderInner(node, dom, shownText);
    };
    render(initial, decorations);
    const view: NodeView = {
      dom,
      update(node, decos) {
        if (node.type !== shown.type) return false;
        shown = node;
        render(node, decos);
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

/** The include (`xi:include`, ADR 0019): one line that names the file; its content is not shown here. */
function includeView(env: NodeViewEnv, block: boolean): NodeViewConstructor {
  return (initial) => {
    const { t } = env;
    const type = block ? 'xinclude_block' : 'xinclude_inline';
    const dom = make(
      block ? 'div' : 'span',
      `qe-atom qe-xinclude qe-xinclude-${block ? 'block' : 'inline'}`,
    );
    dom.contentEditable = 'false';
    let shown: PMNode = initial;
    const render = (node: PMNode) => {
      const href = xmlOf(node)?.attributes['href'] ?? '';
      const label = href
        ? t('editor.page.object.include', { href })
        : t('editor.page.object.includeNone');
      setFrame(dom, type, 'img', t('editor.page.object.roledescription.atom'), label);
      const line = document.createElement('span');
      line.setAttribute('aria-hidden', 'true');
      line.textContent = label;
      dom.replaceChildren(line);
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

/**
 * The embedded object (`object`, ADR 0049 section 1): one line with the file it shows. Any other
 * kept element stays the plain empty atom it always was.
 */
function opaqueInlineView(env: NodeViewEnv): NodeViewConstructor {
  return (initial) => {
    if (xmlOf(initial)?.name !== 'object') return undefined as unknown as NodeView;
    const { t } = env;
    const dom = make('span', 'qe-atom qe-opaque qe-object');
    dom.contentEditable = 'false';
    let shown: PMNode = initial;
    const render = (node: PMNode) => {
      const data = xmlOf(node)?.attributes['data'] ?? '';
      const label = data
        ? t('editor.page.object.embedded', { data })
        : t('editor.page.object.embeddedNone');
      setFrame(dom, 'opaque_inline', 'img', t('editor.page.object.roledescription.atom'), label);
      const line = document.createElement('span');
      line.setAttribute('aria-hidden', 'true');
      line.textContent = label;
      dom.replaceChildren(line);
    };
    render(initial);
    const view: NodeView = {
      dom,
      update(node) {
        if (node.type !== shown.type || xmlOf(node)?.name !== 'object') return false;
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
    ...kindNodeViews(env),
    interaction: interactionView(env),
    xinclude_block: includeView(env, true),
    xinclude_inline: includeView(env, false),
    feedback_block: containerView(env, 'feedback', feedbackLabel),
    rubric_block: containerView(env, 'rubric', rubricLabel),
    template_block: containerView(env, 'template', (t) => t('editor.page.object.template')),
    interaction_inline: ((generic, chip) => (node, view, getPos, decorations, inner) => {
      const el = xmlOf(node);
      const make = el && kindOf(el.name)?.chip ? chip : generic;
      return make(node, view, getPos, decorations, inner);
    })(
      inlineAtomView(env, 'interaction_inline', inlineInteractionLabel, (n, dom) => {
        const label = inlineInteractionLabel(env.t, n);
        dom.replaceChildren(Object.assign(document.createElement('span'), { textContent: label }));
        dom.firstElementChild?.setAttribute('aria-hidden', 'true');
      }),
      inlineKindView(env),
    ),
    // ---- 6 template ---- the field «a» of ADR 0045: the name of the variable, not a fixed word
    printed_variable: inlineAtomView(env, 'printed_variable', printedLabel, (node, dom, value) => {
      const s = document.createElement('span');
      s.setAttribute('aria-hidden', 'true');
      const name = printedName(node);
      s.textContent =
        value !== null ? value : name ? `«${name}»` : env.t('editor.page.object.printedVariable');
      dom.replaceChildren(s);
    }),
    math: inlineAtomView(env, 'math', formulaLabel, (node, dom) => {
      const el = xmlOf(node);
      const wrap = document.createElement('span');
      wrap.setAttribute('aria-hidden', 'true');
      if (el) wrap.append(mathToDom(el));
      dom.dataset['display'] = el?.attributes['display'] === 'block' ? 'block' : 'inline';
      dom.replaceChildren(wrap);
      // ---- template ---- the letters the drawn value fills in; the label says so too.
      const filled = markTemplateVariables(env.t, wrap, env.mathVariables?.() ?? new Set());
      const said = env.t('editor.page.object.formulaFilled', {
        names: filled.map((n) => `«${n}»`).join(', '),
      });
      if (filled.length > 0) {
        dom.setAttribute('aria-label', `${formulaLabel(env.t, node)}. ${said}`);
        dom.title = said;
      } else dom.removeAttribute('title');
    }),
    // An SSML element from another tool: its words as a dotted word (info§2.13.2, ADR 0043). Any
    // other foreign inline element keeps the plain atom.
    opaque_inline: ((ssml, object) => (node, view, getPos, decorations, inner) =>
      xmlOf(node)?.name === 'object'
        ? object(node, view, getPos, decorations, inner)
        : ssmlElementOfNode(node)
          ? ssml(node, view, getPos, decorations, inner)
          : (undefined as unknown as NodeView))(
      inlineAtomView(env, 'opaque_inline', ssmlLabel, (node, dom) => {
        const el = ssmlElementOfNode(node);
        const words = el ? textOfXml(el.children).replace(/\s+/g, ' ').trim() : '';
        const s = document.createElement('span');
        s.setAttribute('aria-hidden', 'true');
        s.className = 'qe-ssml-words';
        s.textContent = words === '' ? `<${el?.name ?? ''}>` : words;
        dom.dataset['ssml'] = el?.name ?? '';
        dom.replaceChildren(s);
      }),
      opaqueInlineView(env),
    ),
    image: inlineAtomView(env, 'image', imageLabel, (node, dom) => {
      const img = document.createElement('img');
      img.setAttribute('alt', '');
      img.setAttribute('aria-hidden', 'true');
      img.src = resolveMediaSrc((node.attrs['src'] as string | null) ?? '');
      const width = node.attrs['width'] as string | null;
      if (width) img.setAttribute('width', width);
      const height = node.attrs['height'] as string | null;
      if (height) img.setAttribute('height', height);
      if (node.attrs['needsDescription'] === true) dom.dataset['needsDescription'] = 'true';
      dom.classList.toggle('qe-missing-data', node.attrs['missingData'] === true);
      dom.removeAttribute('data-not-found');
      // A file that is not there (not in the package, a broken address) shows its name instead of
      // an empty frame; Problems names the file too. The picture stays in the frame, hidden: when the
      // file comes back (redo restores it after the page showed the step) it loads again.
      const src = ((node.attrs['src'] as string | null) ?? '').trim();
      const said =
        src === ''
          ? env.t('editor.page.object.pictureNotFound')
          : env.t('editor.page.object.pictureNotFoundFile', { file: src });
      const note = document.createElement('span');
      note.className = 'qe-picture-missing';
      note.setAttribute('aria-hidden', 'true');
      note.textContent = said;
      let withdraw: (() => void) | null = null;
      img.addEventListener('error', () => {
        if (dom.dataset['notFound'] === 'true') return;
        dom.dataset['notFound'] = 'true';
        const label = dom.getAttribute('aria-label');
        dom.setAttribute('aria-label', label ? `${label}. ${said}` : said);
        img.hidden = true;
        dom.replaceChildren(img, note);
        withdraw = onMissingPicture(() => {
          img.src = resolveMediaSrc(src);
        });
      });
      img.addEventListener('load', () => {
        if (dom.dataset['notFound'] !== 'true') return;
        delete dom.dataset['notFound'];
        const label = dom.getAttribute('aria-label') ?? '';
        dom.setAttribute('aria-label', label.replace(`. ${said}`, '').replace(said, ''));
        img.hidden = false;
        dom.replaceChildren(img);
        withdraw?.();
        withdraw = null;
      });
      dom.replaceChildren(img);
    }),
  };
}

/** The DOM of the object at a position, when it is a focusable frame. */
export function objectDom(view: EditorView, pos: number): HTMLElement | null {
  const dom = view.nodeDOM(pos);
  return dom instanceof HTMLElement && dom.dataset['qeObject'] ? dom : null;
}
