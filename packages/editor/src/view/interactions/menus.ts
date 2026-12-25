import type { XmlElement } from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import { runCommand, type CommandEnv } from '../commands';
import { tableHere, type TableEditId } from '../tableEdit';
import { tableSpanOrEditCheck, type TableSpanId } from '../tableSpan';
import type { MenuEntry, RenderContext, EditChange } from './kind';
import { addChoice, moveChoice, removeChoice, rowName } from './choice';
import { moveItem, removeItem, quotedName } from './grid';
import { openChipAt } from './inlineView';
import { choicesOf } from './choice';
import { letter, withAttr } from './model';
import { attachMenu, commandOf, kindOf } from './registry';
import { removeGap } from './gapMatch';
import { HOTTEXT, makePlain, requestWordPicture, setWordPicture, wordPicture } from './hottext';
import { ancestor, applyOp } from './textShared';
import { a11yMenuEntries } from '../../a11y';
import { voiceEntries } from '../../a11y/speechMargin';
import { parseXsBoolean } from '@qti3-editor/qti-model';
import { catalogOptionEntries, catalogRowEntries } from '../../a11y/catalogMenu'; // ---- a11y catalog ----

/**
 * The object menu (Shift+F10 / Menu key; vlak.md section 3, interacties.md 1.1, 2.x, 4.1). The
 * page builds the items; the app shows them as a menu and runs the chosen one. Items for
 * what is particular to a kind come from `kind.menu`; the rest is the same for every object.
 */

const entry = (
  id: string,
  labelKey: string,
  run: () => void,
  more: Partial<Omit<MenuEntry, 'id' | 'labelKey' | 'run'>> = {},
): MenuEntry => ({ id, labelKey, run, ...more });

/** A context for `kind.menu`: edits dispatch one transaction on the node at `pos`. */
function contextFor(view: EditorView, env: CommandEnv, pos: number, node: PMNode): RenderContext {
  const state = (n: PMNode) => (n.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
  return {
    t: env.t,
    uid: `menu-${String(pos)}`,
    xml: node.attrs['xml'] as XmlElement,
    key: (node.attrs['key'] as string[] | null) ?? [],
    state: state(node),
    announce: (text) => {
      env.callbacks.announce(text);
    },
    edit(change: EditChange) {
      const current = view.state.doc.nodeAt(pos);
      if (!current) return;
      if (change.xml || change.key || change.state) {
        const attrs = {
          ...current.attrs,
          ...(change.xml ? { xml: change.xml } : {}),
          ...(change.key ? { key: change.key } : {}),
          ...(change.state ? { editor: { ...state(current), ...change.state } } : {}),
        };
        const tr = view.state.tr.setNodeMarkup(pos, undefined, attrs);
        view.dispatch(change.step ? closeHistory(tr) : tr);
      }
      if (change.focus) {
        const shown = view.nodeDOM(pos);
        if (shown instanceof HTMLElement) shown.querySelector<HTMLElement>(change.focus)?.focus();
      }
      if (change.announce) env.callbacks.announce(change.announce);
    },
    selectObject() {
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
    },
    leaveAfter() {},
    openMenu() {},
  };
}

/** The position of the top-level block that holds `pos`. */
function topPos(view: EditorView, pos: number): number {
  const $pos = view.state.doc.resolve(Math.min(pos, view.state.doc.content.size));
  return $pos.depth === 0 ? pos : $pos.before(1);
}

const selectTop = (view: EditorView, pos: number): void => {
  view.dispatch(
    view.state.tr.setSelection(NodeSelection.create(view.state.doc, topPos(view, pos))),
  );
};

/** Move up / Move down / Edit text / Delete: what every block and object has. */
function blockEntries(
  view: EditorView,
  env: CommandEnv,
  pos: number,
  node: PMNode | null,
  firstControl: string | null,
): MenuEntry[] {
  const top = topPos(view, pos);
  const index = view.state.doc.resolve(top).index(0);
  const last = view.state.doc.childCount - 1;
  const interaction = node?.type.name === 'interaction' || node?.type.name === 'interaction_inline';
  return [
    entry(
      'moveUp',
      'editor.menu.moveUp',
      () => {
        selectTop(view, pos);
        runCommand(view, 'block.moveUp', env);
      },
      index === 0 ? { disabled: true, reasonKey: 'editor.menu.reason.top' } : {},
    ),
    entry(
      'moveDown',
      'editor.menu.moveDown',
      () => {
        selectTop(view, pos);
        runCommand(view, 'block.moveDown', env);
      },
      index >= last ? { disabled: true, reasonKey: 'editor.menu.reason.bottom' } : {},
    ),
    ...(interaction && node.type.name === 'interaction_inline'
      ? []
      : [
          entry('editText', 'editor.menu.editText', () => {
            selectTop(view, pos);
            if (firstControl) {
              const dom = view.nodeDOM(top);
              if (dom instanceof HTMLElement) dom.querySelector<HTMLElement>(firstControl)?.focus();
            } else runCommand(view, 'block.enter', env);
          }),
        ]),
    entry('delete', 'editor.menu.delete', () => {
      selectTop(view, pos);
      runCommand(view, 'block.delete', env);
    }),
  ];
}

/** Try it and Change question type: the commands of tryIt.ts and convert.ts. */
function objectEntries(view: EditorView, env: CommandEnv, pos: number): MenuEntry[] {
  const hook = (id: string, labelKey: string, command: string): MenuEntry =>
    entry(id, labelKey, () => {
      selectTop(view, pos);
      commandOf(command)?.(view, env, { pos });
    });
  return [
    hook('object.tryIt', 'editor.menu.tryIt', 'interaction.tryIt'),
    hook('object.changeType', 'editor.menu.changeType', 'interaction.changeType'),
  ];
}

/** The table items of the block menu: rows, columns and the table, when the cursor is in a table. */
function tableEntries(view: EditorView, env: CommandEnv): MenuEntry[] {
  if (!tableHere(view.state)) return [];
  const item = (
    id: string,
    labelKey: string,
    command: TableEditId | TableSpanId,
    args: Record<string, unknown> = {},
  ): MenuEntry => {
    const check = tableSpanOrEditCheck(view.state, command);
    return entry(
      `table.${id}`,
      labelKey,
      () => {
        runCommand(view, command, env, args);
      },
      check.ok ? {} : { disabled: true, reasonKey: check.reasonKey },
    );
  };
  return [
    item('rowAbove', 'editor.menu.table.rowAbove', 'table.insertRow', { where: 'above' }),
    item('rowBelow', 'editor.menu.table.rowBelow', 'table.insertRow', { where: 'below' }),
    item('columnLeft', 'editor.menu.table.columnLeft', 'table.insertColumn', { where: 'left' }),
    item('columnRight', 'editor.menu.table.columnRight', 'table.insertColumn', {
      where: 'right',
    }),
    item('deleteRow', 'editor.menu.table.deleteRow', 'table.deleteRow'),
    item('deleteColumn', 'editor.menu.table.deleteColumn', 'table.deleteColumn'),
    item('selectCell', 'editor.menu.table.selectCell', 'table.selectCell'),
    item('selectRow', 'editor.menu.table.selectRow', 'table.selectRow'),
    item('selectColumn', 'editor.menu.table.selectColumn', 'table.selectColumn'),
    item('selectTable', 'editor.menu.table.selectTable', 'table.selectTable'),
    item('merge', 'editor.menu.table.merge', 'table.merge'),
    item('mergeRight', 'editor.menu.table.mergeRight', 'table.mergeRight'),
    item('mergeBelow', 'editor.menu.table.mergeBelow', 'table.mergeBelow'),
    item('split', 'editor.menu.table.split', 'table.split'),
    item('delete', 'editor.menu.table.delete', 'table.delete'),
  ];
}

const reserved = (properties: string): MenuEntry[] => [
  entry('properties', properties, () => undefined),
  entry('accessibility', 'editor.menu.accessibility', () => undefined),
];

/**
 * The items of the menu for the node at `pos`. `anchor` is the control the menu was opened on: a
 * row, a word, a gap or a chip; without one it is the menu of the block or object itself.
 */
export function menuEntries(
  view: EditorView,
  env: CommandEnv,
  pos: number,
  anchor: Element | null,
): MenuEntry[] {
  const node = view.state.doc.nodeAt(pos);
  const type = node?.type.name ?? '';

  // A gap or a selectable word inside the text of an object.
  if (node && type === 'gap') {
    const gapId = (anchor as HTMLElement | null)?.dataset['gapId'] ?? '';
    return [
      entry('chooseWord', 'editor.menu.chooseWord', () => {
        anchor
          ?.closest('.qe-gapmatch')
          ?.dispatchEvent(new CustomEvent('qe-open-gap', { detail: gapId }));
      }),
      entry('removeGap', 'editor.menu.removeGap', () => {
        applyOp(
          view,
          env.t,
          (x) => {
            env.callbacks.announce(x);
          },
          removeGap(view.state, pos),
        );
      }),
      ...catalogRowEntries(view, env, pos, null), // ---- a11y catalog ----
      ...reserved('editor.menu.gapProperties'),
    ];
  }
  if (node && type === 'hottext') {
    const word = wordPicture(node);
    const ix = ancestor(view.state.doc, pos, HOTTEXT);
    const id = (node.attrs['xmlAttrs'] as Record<string, string> | undefined)?.['identifier'] ?? '';
    // ux-jury P1-1: a selectable word can hold a picture (HotTextDType allows img, info§7.19).
    const pictureEntries = ix
      ? [
          entry(
            'wordPicture',
            word ? 'editor.menu.wordPicture.change' : 'editor.menu.wordPicture.add',
            () => {
              requestWordPicture(view.state, ix.pos, id, (r) => {
                env.callbacks.requestDialog(r);
              });
            },
            { controlId: 'hottext.picture' },
          ),
          ...(word
            ? [
                entry(
                  'wordPictureDelete',
                  'editor.menu.wordPicture.delete',
                  () => {
                    applyOp(
                      view,
                      env.t,
                      (x) => {
                        env.callbacks.announce(x);
                      },
                      setWordPicture(view.state, ix.pos, id, null),
                    );
                  },
                  { controlId: 'hottext.picture.delete' },
                ),
              ]
            : []),
        ]
      : [];
    return [
      entry('markCorrect', 'editor.menu.markCorrect', () => {
        // The word handles the question and the refusal the same way as Enter on it.
        anchor?.dispatchEvent(new CustomEvent('wordtoggle', { bubbles: true }));
      }),
      entry('makePlain', 'editor.menu.makePlain', () => {
        applyOp(
          view,
          env.t,
          (x) => {
            env.callbacks.announce(x);
          },
          makePlain(view.state, pos),
        );
      }),
      ...pictureEntries,
      ...catalogRowEntries(view, env, pos, anchor), // ---- a11y catalog ----
      ...reserved('editor.menu.wordProperties'),
    ];
  }

  const xml = node?.attrs['xml'] as XmlElement | undefined;
  const kind = xml ? kindOf(xml.name) : undefined;

  // The chip of a dropdown or an answer box: edit it (its popover) or remove it.
  if (node && type === 'interaction_inline' && kind?.chip) {
    return [
      entry('edit', 'editor.menu.edit', () => {
        openChipAt(view.nodeDOM(pos), kind.firstControl);
      }),
      ...objectEntries(view, env, pos),
      ...catalogOptionEntries(view, env, pos), // ---- a11y catalog ----
      ...reserved('editor.menu.properties'),
      entry('delete', 'editor.menu.delete', () => {
        view.dispatch(closeHistory(view.state.tr.delete(pos, pos + node.nodeSize)));
        env.callbacks.announce(env.t('editor.menu.deleted'));
      }),
    ];
  }

  if (node && kind?.menu && type === 'interaction') {
    const own = kind.menu(contextFor(view, env, pos, node), anchor);
    // A row has its own menu; the object itself (and any other control) gets the block items too.
    // Add answer alone (the cursor in the question, not on an answer) is not a row menu.
    const rowMenu = own.some((e) => e.id !== 'addAnswer');
    if (rowMenu && anchor && !anchor.matches('[data-qe-object]'))
      return [...own, ...catalogRowEntries(view, env, pos, anchor)]; // ---- a11y catalog ----
    return [
      ...blockEntries(view, env, pos, node, kind.firstControl),
      ...objectEntries(view, env, pos),
      ...own,
      ...voiceEntries(view, env, pos),
      ...reserved('editor.menu.properties'),
    ];
  }
  const firstControl = kind?.firstControl ?? null;
  const isObject = type === 'interaction' || type.endsWith('_interaction');
  // Words selected: the entries for the words come first (Word's review menu). Otherwise the menu
  // is about the block and the accessibility entries follow Properties (ADR 0043).
  const a11y = a11yMenuEntries(view, env, pos);
  const onWords = !view.state.selection.empty && type !== 'interaction';
  // A word of the word bank of a gap match is a node of its own.
  const word = type === 'gap_text' || type === 'gap_img';
  return [
    ...(word ? catalogRowEntries(view, env, pos, null) : []), // ---- a11y catalog ----
    ...(onWords ? a11y : []),
    ...tableEntries(view, env),
    ...blockEntries(view, env, pos, node, firstControl),
    ...(isObject ? objectEntries(view, env, pos) : []),
    // A question text without a row menu of its own (a custom question) has alternatives too.
    ...(isObject ? catalogRowEntries(view, env, pos, anchor) : []),
    ...reserved('editor.menu.properties'),
    ...(onWords ? [] : a11y),
  ];
}

// ---- the kinds ----------------------------------------------------------------------------------

const idOf = (c: XmlElement): string => c.attributes['identifier'] ?? '';

function choiceMenu(ctx: RenderContext, anchor: Element | null): MenuEntry[] {
  const row = anchor?.closest<HTMLElement>('.qe-ix-row');
  const id = row?.dataset['id'];
  const { xml, key, t } = ctx;
  // Add answer: after the answer the cursor is in, or at the end when it is in the question.
  const addAnswer = (after: string | null) =>
    entry('addAnswer', 'editor.menu.addAnswer', () => {
      const { change, id: made } = addChoice(xml, key, after);
      ctx.edit({
        ...change,
        focus: `[data-id="${CSS.escape(made)}"] input`,
        announce: t('editor.interaction.choice.newAnswer', {
          letter: letter(choicesOf(xml).length),
        }),
      });
    });
  if (!row || !id) return [addAnswer(null)];
  const order = xml.name === 'qti-order-interaction';
  const rows = choicesOf(xml);
  const own = rows.find((c) => idOf(c) === id);
  if (!own) return [];
  const up = moveChoice(xml, key, id, -1);
  const down = moveChoice(xml, key, id, 1);
  const remove = removeChoice(xml, key, id);
  const fixed = parseXsBoolean(own.attributes['fixed']) === true;
  const toggleFixed = (): void => {
    const next = {
      ...xml,
      children: xml.children.map((c) =>
        c.kind === 'element' && c.name === 'qti-simple-choice' && idOf(c) === id
          ? withAttr(c, 'fixed', fixed ? null : 'true')
          : c,
      ),
    };
    ctx.edit({
      xml: next,
      step: true,
      announce: t(fixed ? 'editor.menu.fixed.off' : 'editor.menu.fixed.on', {
        name: rowName(t, xml, own),
      }),
    });
  };
  return [
    ...(order
      ? []
      : [
          entry('markCorrect', 'editor.menu.markCorrect', () => {
            row.querySelector<HTMLButtonElement>('button[data-ix="mark"]')?.click();
          }),
        ]),
    addAnswer(id),
    entry(
      'moveUp',
      'editor.menu.moveUp',
      () => {
        if (up) ctx.edit(up);
      },
      up ? {} : { disabled: true, reasonKey: 'editor.menu.reason.top' },
    ),
    entry(
      'moveDown',
      'editor.menu.moveDown',
      () => {
        if (down) ctx.edit(down);
      },
      down ? {} : { disabled: true, reasonKey: 'editor.menu.reason.bottom' },
    ),
    entry('keepInPlace', 'editor.menu.keepInPlace', toggleFixed, { checked: fixed }),
    ...reserved('editor.menu.answerProperties'),
    entry(
      'deleteAnswer',
      'editor.menu.deleteAnswer',
      () => {
        if (remove) ctx.edit({ ...remove, announce: t('editor.menu.deleted') });
      },
      remove ? {} : { disabled: true, reasonKey: 'editor.menu.reason.lastAnswer' },
    ),
  ];
}

function pairsMenu(ctx: RenderContext, anchor: Element | null): MenuEntry[] {
  const row = anchor?.closest<HTMLElement>('.qe-ix-row');
  const id = row?.dataset['id'];
  if (!row || !id) return [];
  const { xml, key, state, t } = ctx;
  const up = moveItem(xml, key, state, id, -1);
  const down = moveItem(xml, key, state, id, 1);
  const remove = removeItem(xml, key, state, id);
  const min = xml.name === 'qti-match-interaction' ? 1 : 2;
  return [
    entry(
      'moveUp',
      'editor.menu.moveUp',
      () => {
        if (up) ctx.edit(up);
      },
      up ? {} : { disabled: true, reasonKey: 'editor.menu.reason.top' },
    ),
    entry(
      'moveDown',
      'editor.menu.moveDown',
      () => {
        if (down) ctx.edit(down);
      },
      down ? {} : { disabled: true, reasonKey: 'editor.menu.reason.bottom' },
    ),
    ...reserved('editor.menu.itemProperties'),
    entry(
      'deleteItem',
      'editor.menu.deleteItem',
      () => {
        if (remove)
          ctx.edit({
            ...remove,
            announce: `${t('editor.menu.deleted')} ${quotedName(t, xml, id)}`,
          });
      },
      remove ? {} : { disabled: true, reasonKey: 'editor.menu.reason.lastItems', params: { min } },
    ),
  ];
}

attachMenu('choice', choiceMenu);
attachMenu('order', choiceMenu);
attachMenu('match', pairsMenu);
attachMenu('associate', pairsMenu);
