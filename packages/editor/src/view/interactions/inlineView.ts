import type { XmlElement } from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import {
  NodeSelection,
  Plugin,
  Selection,
  TextSelection,
  type EditorState,
  type Transaction,
} from '@tiptap/pm/state';
import type { NodeView, NodeViewConstructor } from '@tiptap/pm/view';
import type { NodeViewEnv } from '../nodeViews';
import { h, setAttr, setText } from './dom';
import type { EditChange, RenderContext } from './kind';
import { openPopover, type Popover } from './popover';
import { kindOf, registerPlugin } from './registry';

/**
 * The chip of an inline interaction (dropdown, answer box) in the text. It is a button with
 * the name from `kind.chip`; Enter or Space opens the popover with the kind's rows, key and Try
 * it; Delete removes the object (one transaction: the declaration follows when the item is
 * written). The event `qe:open-popover` lets a command open it right after it made the object.
 */

export const OPEN_POPOVER = 'qe:open-popover';
const HANDLED = new Set(['Enter', ' ', 'Delete', 'Backspace']);
let counter = 0;

export function inlineKindView(env: NodeViewEnv): NodeViewConstructor {
  return (initial, view, getPos) => {
    const { t } = env;
    const uid = `qe-ixi-${String(counter++)}`;
    const dom = h('span', 'qe-atom qe-interaction-inline qe-chip', {
      role: 'button',
      tabindex: '0',
      'aria-haspopup': 'dialog',
    });
    dom.contentEditable = 'false';
    let shown: PMNode = initial;
    let popover: Popover | null = null;

    const state = (node: PMNode) =>
      (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
    const keyOf = (node: PMNode) => (node.attrs['key'] as string[] | null) ?? [];

    const context = (node: PMNode): RenderContext => ({
      t,
      uid,
      ...(env.item ? { item: env.item } : {}),
      xml: node.attrs['xml'] as XmlElement,
      key: keyOf(node),
      state: state(node),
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
        view.dispatch(
          view.state.tr.setSelection(
            Selection.near(view.state.doc.resolve(pos + shown.nodeSize), 1),
          ),
        );
        view.dom.focus();
      },
      openMenu: (anchor) => {
        const pos = getPos();
        if (pos !== undefined) env.openMenu?.(pos, anchor);
      },
      // ---- 3c endattempt ----
      doc: () => view.state.doc,
      transact: (fn) => {
        const pos = getPos();
        if (pos === undefined) return;
        const tr = closeHistory(view.state.tr);
        fn(tr, pos);
        view.dispatch(tr);
        const again = view.state.doc.nodeAt(tr.mapping.map(pos));
        if (again) render(again);
      },
      focusPage: () => {
        view.focus();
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
          ...(change.state ? { editor: { ...state(node), ...change.state } } : {}),
        };
        let tr = view.state.tr.setNodeMarkup(pos, undefined, attrs);
        if (change.step) tr = closeHistory(tr);
        view.dispatch(tr);
      } else render(node);
      if (change.announce) env.announce?.(change.announce);
      if (change.focus) popover?.el.querySelector<HTMLElement>(change.focus)?.focus();
    };

    const render = (node: PMNode) => {
      const xml = node.attrs['xml'] as XmlElement | null;
      const kind = xml ? kindOf(xml.name) : undefined;
      if (!xml || !kind?.chip) return;
      const chip = kind.chip(t, xml, keyOf(node), state(node));
      dom.dataset['qeObject'] = 'interaction_inline';
      setAttr(dom, 'aria-roledescription', t(`editor.interaction.${kind.id}.roledescription`));
      setAttr(dom, 'aria-label', chip.label);
      let text = dom.querySelector<HTMLElement>(':scope > .qe-chip-text');
      if (!text) {
        text = h('span', 'qe-chip-text');
        dom.replaceChildren(text);
      }
      setText(text, chip.text);
      if (popover) kind.render(popover.body, context(node));
    };
    render(initial);

    const open = (focus?: string) => {
      const xml = shown.attrs['xml'] as XmlElement | null;
      const kind = xml ? kindOf(xml.name) : undefined;
      if (!kind) return;
      if (!popover) {
        popover = openPopover(dom, kind.popoverLabel?.(t) ?? '', () => {
          popover = null;
        });
        kind.render(popover.body, context(shown));
      }
      popover.el.querySelector<HTMLElement>(focus ?? kind.firstControl)?.focus();
    };

    const remove = () => {
      const pos = getPos();
      if (pos === undefined) return;
      const xml = shown.attrs['xml'] as XmlElement | null;
      popover?.close(false);
      const tr = closeHistory(view.state.tr);
      // ---- 3c endattempt ---- a kind may take more with it (the hint block of a hint button)
      const said = xml ? kindOf(xml.name)?.remove?.(tr, pos, shown, t) : undefined;
      tr.delete(pos, pos + shown.nodeSize);
      view.dispatch(tr);
      view.dom.focus();
      env.announce?.(
        said ??
          t('editor.interaction.object.deleted', {
            name: xml?.attributes['response-identifier'] ?? '',
          }),
      );
    };

    dom.addEventListener('keydown', (e) => {
      if (e.target !== dom) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        open();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        remove();
      } else if (e.key === 'F10' && e.shiftKey) {
        e.preventDefault();
        context(shown).openMenu(dom);
      }
    });
    // As a field in a word processor: a click opens it (walkthrough web H1).
    dom.addEventListener('click', () => {
      open();
    });
    dom.addEventListener(OPEN_POPOVER, (e) => {
      open((e as CustomEvent<{ focus?: string }>).detail.focus);
    });
    dom.addEventListener('focusin', () => {
      const pos = getPos();
      if (pos === undefined) return;
      const sel = view.state.selection;
      if (sel instanceof NodeSelection && sel.from === pos) return;
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
      if (dom.ownerDocument.activeElement !== dom) dom.focus();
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
      stopEvent: (event) =>
        event.type === 'keydown' &&
        event.target === dom &&
        (HANDLED.has((event as KeyboardEvent).key) ||
          ((event as KeyboardEvent).key === 'F10' && (event as KeyboardEvent).shiftKey)),
      ignoreMutation: () => true,
      selectNode() {
        dom.classList.add('qe-selected');
      },
      deselectNode() {
        dom.classList.remove('qe-selected');
      },
      destroy() {
        popover?.close(false);
      },
    };
    return nodeView;
  };
}

/** Where an inline question is selected on the page, or `null`. */
const selectedChip = (state: EditorState): NodeSelection | null => {
  const s = state.selection;
  return s instanceof NodeSelection && s.node.type.name === 'interaction_inline' ? s : null;
};

/** The caret after the selected chip, so that what comes next does not replace it. */
const pastChip = (state: EditorState, chip: NodeSelection): Transaction =>
  state.tr.setSelection(TextSelection.create(state.doc, chip.to));

/**
 * A chip that is selected on the page (the focus is on the page, not on the chip): Enter opens it,
 * and typed or pasted text goes after it. Deleting it takes Delete or Backspace.
 */
registerPlugin(
  () =>
    new Plugin({
      props: {
        handleKeyDown(view, event) {
          const chip = selectedChip(view.state);
          if (!chip || event.key !== 'Enter' || event.ctrlKey || event.metaKey) return false;
          event.preventDefault();
          openChipAt(view.nodeDOM(chip.from));
          return true;
        },
        handleTextInput(view, _from, _to, text) {
          const chip = selectedChip(view.state);
          if (!chip) return false;
          view.dispatch(pastChip(view.state, chip).insertText(text).scrollIntoView());
          return true;
        },
        handlePaste(view) {
          const chip = selectedChip(view.state);
          // The handlers after this one paste at the caret.
          if (chip) view.dispatch(pastChip(view.state, chip));
          return false;
        },
      },
    }),
);

/** Opens the popover of the chip whose DOM is `dom` (after Make dropdown / Make answer box). */
export function openChipAt(dom: Node | null | undefined, focus?: string): void {
  if (dom instanceof HTMLElement)
    dom.dispatchEvent(new CustomEvent(OPEN_POPOVER, { detail: focus ? { focus } : {} }));
}
