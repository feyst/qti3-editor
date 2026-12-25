import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { interactionNodeXml } from '../../page/mapping';
import type { CommandEnv } from '../commands';
import type { Translate } from '../types';
import { h, setText } from './dom';
import type { TryCtx, TryHandle, TryItSpec } from './kind';
import { openChipAt } from './inlineView';
import { kindOf, registerCommand, registerPlugin } from './registry';
import { tryLine } from './tryScore';
import { SPECS } from './tryItViews';
import { syncSelection } from '../syncSelection';

/**
 * Try it (dit object, interacties.md 1.5): the object turns into the student view in place.
 * It is UI state of the frame only: nothing is written to the document, the key or the undo
 * stack, and it ends when the document changes. Ctrl+Shift+F2 toggles it for the object that has
 * the selection or the focus; Esc and "Back to editing" end it.
 */

// ---- the frame ----------------------------------------------------------------------------------

const OBJECTS = new Set(['interaction', 'gap_match_interaction', 'hottext_interaction']);

interface Trying {
  overlay: HTMLElement;
  tab: HTMLElement | null;
  tabText: string;
  name: string;
}
const trying = new WeakMap<HTMLElement, Trying>();

export const isTrying = (dom: HTMLElement): boolean => trying.has(dom);

export function specOf(element: string): TryItSpec | undefined {
  return kindOf(element)?.tryIt ?? SPECS[element];
}

export function stopTry(
  dom: HTMLElement,
  options: { focus?: boolean; say?: (text: string) => void; t?: Translate } = {},
): void {
  const state = trying.get(dom);
  if (!state) return;
  state.overlay.remove();
  dom.classList.remove('qe-trying');
  if (state.tab) state.tab.textContent = state.tabText;
  trying.delete(dom);
  if (options.focus !== false) dom.focus();
  options.say?.(options.t?.('editor.interaction.try.end', { name: state.name }) ?? '');
}

/** Turns the object at `pos` into its student view. Returns false when it has none. */
export function startTry(
  view: EditorView,
  pos: number,
  env: CommandEnv,
  node: PMNode = view.state.doc.nodeAt(pos) as PMNode,
): boolean {
  const dom = view.nodeDOM(pos);
  const xml = interactionNodeXml(node);
  if (!(dom instanceof HTMLElement) || !xml || !OBJECTS.has(node.type.name)) return false;
  const spec = specOf(xml.name);
  if (!spec) return false;
  if (trying.has(dom)) return true;
  const { t } = env;
  const key = (node.attrs['key'] as string[] | null) ?? [];
  const state = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
  const ctx: TryCtx = { t, xml, key, state, uid: `qe-try-${String(Math.random()).slice(2, 8)}` };

  const overlay = h('div', 'qe-try', {
    role: 'group',
    'aria-label': t('editor.interaction.try.object'),
  });
  overlay.contentEditable = 'false';
  const body = h('div', 'qe-try-body');
  const actions = h('div', 'qe-try-actions');
  const check = h('button', 'qe-ix-try-check', { type: 'button', 'data-try': 'check' });
  const fill = h('button', 'qe-ix-try-fill', { type: 'button', 'data-try': 'fill' });
  const back = h('button', 'qe-try-back', { type: 'button', 'data-try': 'back' });
  const result = h('p', 'qe-try-result', { role: 'status', 'data-try': 'result' });
  setText(check, t('editor.interaction.try.check'));
  setText(fill, t('editor.interaction.try.fill'));
  setText(back, t('editor.interaction.try.back'));
  actions.append(check, fill, back);
  overlay.append(body, actions, result);

  const handle: TryHandle = spec.build(body, ctx);
  const tab = dom.querySelector<HTMLElement>(':scope > .qe-object-tab');
  const name = (tab?.textContent ?? '').trim() || t('editor.page.block.interaction');
  const tabText = tab?.textContent ?? '';
  if (tab) tab.textContent = `${tabText} ${t('editor.interaction.try.tabSuffix')}`;
  dom.append(overlay);
  dom.classList.add('qe-trying');
  trying.set(dom, { overlay, tab, tabText, name });

  const say = (text: string) => {
    setText(result, text);
    env.callbacks.announce(text);
  };
  const responseId = xml.attributes['response-identifier'] ?? '';
  check.addEventListener('click', () => {
    if (spec.manual) {
      say(t('editor.interaction.try.byPerson'));
      return;
    }
    const item = env.item?.();
    if (!item) return;
    // The score is the engine's: the item's own response processing, templates and mappings.
    say(tryLine(t, item, responseId, handle.responses ? handle.responses() : handle.given()));
  });
  fill.addEventListener('click', () => {
    handle.fill();
  });
  back.addEventListener('click', () => {
    stopTry(dom, {
      say: (x) => {
        env.callbacks.announce(x);
      },
      t,
    });
  });
  overlay.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    stopTry(dom, {
      say: (x) => {
        env.callbacks.announce(x);
      },
      t,
    });
  });
  // R8: a click on a control keeps the focus in the page.
  overlay.addEventListener('click', (e) => {
    const target = e.target;
    if (target instanceof HTMLElement && document.activeElement === document.body)
      target.closest<HTMLElement>('button, input, select, textarea')?.focus();
  });

  env.callbacks.announce(t('editor.interaction.try.started', { name }));
  // Focus goes to the first control of the student view.
  const first = body.querySelector<HTMLElement>('input, select, textarea, button') ?? check;
  first.focus();
  return true;
}

/** The position of the object with the selection or the focus, if there is one. */
export function objectAtFocus(view: EditorView): number | null {
  const sel = view.state.selection;
  if (sel instanceof NodeSelection && OBJECTS.has(sel.node.type.name)) return sel.from;
  const active = document.activeElement;
  const frame =
    active instanceof HTMLElement ? active.closest<HTMLElement>('[data-qe-object]') : null;
  if (frame) {
    const hits: number[] = [];
    view.state.doc.descendants((n, pos) => {
      if (OBJECTS.has(n.type.name) && view.nodeDOM(pos) === frame) hits.push(pos);
      return hits.length === 0;
    });
    const hit = hits[0];
    if (hit !== undefined) return hit;
  }
  const { $from } = sel;
  for (let d = $from.depth; d > 0; d -= 1)
    if (OBJECTS.has($from.node(d).type.name)) return $from.before(d);
  return null;
}

/** The chip (dropdown or answer box) with the selection or the focus, if there is one. */
function chipAtFocus(view: EditorView): HTMLElement | null {
  const sel = view.state.selection;
  if (sel instanceof NodeSelection && sel.node.type.name === 'interaction_inline') {
    const dom = view.nodeDOM(sel.from);
    return dom instanceof HTMLElement ? dom : null;
  }
  const active = document.activeElement;
  const chip =
    active instanceof HTMLElement
      ? active.closest<HTMLElement>('[data-qe-object="interaction_inline"]')
      : null;
  return chip && view.dom.contains(chip) ? chip : null;
}

/** Ctrl+Shift+F2 and `interaction.tryIt`: Try it on or off for the object with the selection or focus. */
export function toggleTry(view: EditorView, env: CommandEnv): boolean {
  const chip = chipAtFocus(view);
  if (chip) {
    // A dropdown or answer box: Try it is in its popover; open it on the student control.
    openChipAt(chip, '.qe-ix-try-input, .qe-ix-try-select');
    return true;
  }
  const pos = objectAtFocus(view);
  if (pos === null) return false;
  const dom = view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return false;
  if (trying.has(dom)) {
    stopTry(dom, {
      say: (x) => {
        env.callbacks.announce(x);
      },
      t: env.t,
    });
    return true;
  }
  return startTry(view, pos, env);
}

registerCommand('interaction.tryIt', (view, env) => {
  toggleTry(view, env);
  return { ok: true };
});

registerPlugin(
  (env) =>
    new Plugin({
      view(editorView) {
        const onKey = (e: KeyboardEvent) => {
          if (e.key !== 'F2' || !e.shiftKey || !(e.ctrlKey || e.metaKey) || e.altKey) return;
          syncSelection(editorView);
          if (toggleTry(editorView, env)) {
            e.preventDefault();
            e.stopPropagation();
          }
        };
        // Capture: controls inside objects keep their keys from the editor otherwise (R4).
        editorView.dom.addEventListener('keydown', onKey, true);
        return {
          update(v, prev) {
            // The document changed (typing elsewhere, undo): Try it ends, it would show stale data.
            if (v.state.doc === prev.doc) return;
            for (const frame of Array.from(v.dom.querySelectorAll<HTMLElement>('.qe-trying')))
              stopTry(frame, { focus: false });
          },
          destroy() {
            editorView.dom.removeEventListener('keydown', onKey, true);
          },
        };
      },
    }),
);
