import type { FindMarks } from './find';
import { NodeSelection, Plugin, PluginKey, Selection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { AUTHOR, hiddenBlocks, type Situation } from '../page/show';
import { nodeLabel, roleNames } from './nodeViews';
import type { Translate } from './types';

/**
 * Show situations, margin marks and paste notes as decorations: the document never changes
 * (vlak.md section 8). Outside Author the editor aids are gone, a hidden block becomes one button
 * line and typing carries on.
 */

/** A problem flag on an object: the first problem of the object at `pos` (interacties.md 1.1). */
export interface PageFlag {
  pos: number;
  severity: 'error' | 'warning' | 'note';
  text: string;
}

export interface PageViewState {
  situation: Situation;
  margin: boolean;
  /**
   * Show hidden (ADR 0052): outside Author a block that the situation hides stays on the page,
   * marked as hidden, the way a word processor shows hidden text.
   */
  showHidden?: boolean;
  /** Flags of the objects; positions are mapped through every change of the document. */
  flags?: readonly PageFlag[];
  /** What Find marks (ADR 0061); positions are mapped through every change of the document. */
  find?: FindMarks | null;
}

/** Node types that carry a flag. */
const FLAGGED = new Set([
  'interaction',
  'interaction_inline',
  'gap_match_interaction',
  'hottext_interaction',
  'feedback_block',
  'rubric_block',
  'template_block',
]);

export const pageViewKey = new PluginKey<PageViewState>('qe-page-view');

export interface DecorationEnv {
  t: Translate;
  /** The button line "Show everything" was used. */
  showEverything(): void;
}

export function setSituationMeta(situation: Situation): Partial<PageViewState> {
  return { situation };
}

function button(className: string, text: string, label: string): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = text;
  b.setAttribute('aria-label', label);
  return b;
}

export function createPageViewPlugin(
  initial: PageViewState,
  env: DecorationEnv,
): Plugin<PageViewState> {
  const { t } = env;
  return new Plugin<PageViewState>({
    key: pageViewKey,
    state: {
      init: () => initial,
      apply(tr, value) {
        const meta = tr.getMeta(pageViewKey) as Partial<PageViewState> | undefined;
        let next = meta ? { ...value, ...meta } : value;
        if (tr.docChanged && !meta?.flags && next.flags?.length) {
          // A flag follows its object; when the object was replaced (or is now another kind of
          // object) it is dropped until the next check, so it never lands on a new object.
          const kept: PageFlag[] = [];
          for (const f of next.flags) {
            const was = tr.before.nodeAt(f.pos);
            const moved = tr.mapping.mapResult(f.pos, 1);
            const now = moved.deleted ? null : tr.doc.nodeAt(moved.pos);
            if (was && now && was.type === now.type) kept.push({ ...f, pos: moved.pos });
          }
          next = { ...next, flags: kept };
        }
        // The marks of Find follow the text until the shell has found again in the new document.
        if (tr.docChanged && meta?.find === undefined && next.find) {
          const at = (pos: number, side: 1 | -1): number => tr.mapping.map(pos, side);
          next = {
            ...next,
            find: {
              ranges: next.find.ranges
                .map((r) => ({ ...r, from: at(r.from, 1), to: at(r.to, -1) }))
                .filter((r) => r.from < r.to),
              nodes: next.find.nodes
                .filter((n) => !tr.mapping.mapResult(n.pos, 1).deleted)
                .map((n) => ({ ...n, pos: at(n.pos, 1) })),
            },
          };
        }
        return next;
      },
    },
    props: {
      attributes(state) {
        const v = pageViewKey.getState(state);
        const author = (v?.situation ?? AUTHOR).kind === 'author';
        return {
          class: [
            'qe-sheet',
            author ? 'qe-situation-author' : 'qe-situation-other',
            v?.margin && author ? 'qe-margin' : '',
            v?.showHidden && !author ? 'qe-show-hidden' : '',
          ]
            .filter(Boolean)
            .join(' '),
          'data-situation': v?.situation.key ?? 'author',
        };
      },
      decorations(state) {
        const v = pageViewKey.getState(state);
        if (!v) return null;
        const decorations: Decoration[] = [];
        const author = v.situation.kind === 'author';
        if (author) {
          state.doc.forEach((node, offset, index) => {
            if (v.margin) {
              const label = t('editor.page.margin.block', { label: nodeLabel(t, node) });
              decorations.push(
                Decoration.widget(
                  offset,
                  (view) => {
                    const b = button('qe-margin-mark', '¶', label);
                    b.tabIndex = -1;
                    b.contentEditable = 'false';
                    b.dataset['qeMargin'] = String(index);
                    const select = () => {
                      view.dispatch(
                        view.state.tr.setSelection(NodeSelection.create(view.state.doc, offset)),
                      );
                      view.dom.focus({ preventScroll: true });
                    };
                    b.addEventListener('mousedown', (e) => {
                      e.preventDefault();
                    });
                    b.addEventListener('click', select);
                    b.addEventListener('keydown', (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        select();
                      }
                    });
                    return b;
                  },
                  { side: -1, key: `margin-${String(offset)}-${label}`, stopEvent: () => true },
                ),
              );
            }
          });
          // The flag of an object: its first problem, drawn by CSS (`::after`) so it is neither in
          // the content nor in the accessibility tree; the problem itself is in Problems.
          const flagged = new Set<number>();
          for (const flag of v.flags ?? []) {
            if (flagged.has(flag.pos)) continue;
            const node = state.doc.nodeAt(flag.pos);
            if (!node || !FLAGGED.has(node.type.name)) continue;
            flagged.add(flag.pos);
            decorations.push(
              Decoration.node(flag.pos, flag.pos + node.nodeSize, {
                class: `qe-flagged qe-flag-${flag.severity}`,
                'data-flag': flag.text,
              }),
            );
          }
          state.doc.descendants((node, pos) => {
            if (node.attrs['pasteNote']) {
              decorations.push(
                Decoration.node(pos, pos + node.nodeSize, {
                  class: 'qe-pastenote',
                  'data-paste-note': 'true',
                }),
              );
            }
            return true;
          });
        } else {
          for (const hidden of hiddenBlocks(state.doc, v.situation)) {
            decorations.push(
              Decoration.node(
                hidden.pos,
                hidden.pos + hidden.node.nodeSize,
                // Show hidden: the block stays, marked; the line before it still says why.
                v.showHidden
                  ? { class: 'qe-cond-shown', 'data-shown-hidden': 'true' }
                  : { class: 'qe-cond-hidden', style: 'display:none' },
              ),
            );
            const text = t(
              hidden.reasonKey,
              hidden.reasonKey === 'editor.page.show.notShown.rubric' && hidden.params['views']
                ? { ...hidden.params, views: roleNames(t, hidden.params['views']) }
                : hidden.params,
            );
            decorations.push(
              Decoration.widget(
                hidden.pos,
                () => {
                  const wrap = document.createElement(hidden.inline ? 'span' : 'div');
                  wrap.className = 'qe-notshown';
                  wrap.contentEditable = 'false';
                  const msg = document.createElement('span');
                  msg.textContent = `${text} `;
                  const b = button(
                    'qe-notshown-button',
                    t('editor.page.show.showEverything'),
                    `${text} ${t('editor.page.show.showEverything')}`,
                  );
                  b.dataset['qeShowEverything'] = 'true';
                  b.addEventListener('click', () => {
                    env.showEverything();
                  });
                  wrap.append(msg, b);
                  return wrap;
                },
                { side: -1, key: `hidden-${String(hidden.pos)}-${text}`, stopEvent: () => true },
              ),
            );
          }
        }
        // Find: every result is marked, the current one apart; a result that is not text of the
        // page itself (an answer of a question, a description) marks its object.
        const size = state.doc.content.size;
        for (const r of v.find?.ranges ?? []) {
          if (r.from >= r.to || r.to > size) continue;
          decorations.push(
            Decoration.inline(r.from, r.to, {
              class: r.current ? 'qe-find qe-find-cur' : 'qe-find',
              ...(r.current ? { 'data-find-current': 'true' } : {}),
            }),
          );
        }
        for (const n of v.find?.nodes ?? []) {
          const node = n.pos < size ? state.doc.nodeAt(n.pos) : null;
          if (!node) continue;
          decorations.push(
            Decoration.node(n.pos, n.pos + node.nodeSize, {
              class: n.current ? 'qe-find-in qe-find-in-cur' : 'qe-find-in',
              ...(n.current ? { 'data-find-current': 'true' } : {}),
            }),
          );
        }
        return decorations.length ? DecorationSet.create(state.doc, decorations) : null;
      },
    },
    // Keep a caret out of a block that just became hidden.
    appendTransaction(trs, oldState, newState) {
      const before = pageViewKey.getState(oldState);
      const after = pageViewKey.getState(newState);
      if (!trs.some((tr) => tr.getMeta(pageViewKey)) || before?.situation === after?.situation)
        return null;
      if (!after || after.situation.kind === 'author' || after.showHidden) return null;
      const hidden = hiddenBlocks(newState.doc, after.situation);
      const { from } = newState.selection;
      const inside = hidden.find((h) => from >= h.pos && from <= h.pos + h.node.nodeSize);
      if (!inside) return null;
      const end = Math.min(inside.pos + inside.node.nodeSize, newState.doc.content.size);
      return newState.tr.setSelection(Selection.near(newState.doc.resolve(end), 1));
    },
  });
}
