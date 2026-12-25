import { gapCursor } from '@tiptap/pm/gapcursor';
import { describeUndo } from './undoText';
import { undoNameOf } from './undoNameStep';
import { undoKindPlugin } from './undoKind';
import { isItemStep } from '../template/itemStep';
import { JournalMarkStep, journalMarks } from '../template/journalMarkStep';
import { createTemplateShowPlugin } from '../template/showPlugin';
import type { ItemDocument, XmlElement } from '@qti3-editor/qti-model';
import { baseKeymap } from '@tiptap/pm/commands';
import { history, redo, undo } from '@tiptap/pm/history';
import { keymap } from '@tiptap/pm/keymap';
import { EditorState, NodeSelection, type Plugin } from '@tiptap/pm/state';
import { EditorView } from '@tiptap/pm/view';
import { applyDocToItem } from '../page/mapping';
import { pageProblems } from '../page/problems';
import type { Node as PMNode } from '@tiptap/pm/model';
import { schema } from '../page/schema';
import { AUTHOR, hiddenBlocks, situationLabelKey, type Situation } from '../page/show';
import { createBlockKeymap } from './blockKeymap';
import { splitSentence } from './interactions/textShared';
import { createPageViewPlugin, pageViewKey } from './decorations';
import { pageFind } from './find';
import { createFlowPlugin } from './flowPlugin';
import { flowDoc } from './flowDoc';
import { flowNodes } from './flowItem';
import { createFocusGuard, focusSelection } from './focusGuard';
import { canRunCommand, runCommand, type CommandEnv } from './commands';
import { initialDoc, pageProblemsFor, writeItem } from './itemBridge';
import { findRow, rowPicture } from './interactions/answerPicture';
import { answerTarget } from './interactions/answerPictureCommand';
import { requestWordPicture } from './interactions/hottext';
import { gapImgPicture } from './interactions/gapMatch';
import { piecePictureOf } from './interactions/graphic/graphicGapMatch';
import { menuEntries } from './interactions/menus';
import { mathVariableNames } from '../scoring/templateUse';
import { createSpeechMarginPlugin } from '../a11y/speechMargin'; // ---- a11y speech ----
import { kindPlugins } from './interactions/registry';
import { createNodeViews, nodeLabel } from './nodeViews';
import { createPastePlugin } from './pastePlugin';
import { createQuestionGuard } from './questionGuard';
import { selectionInfo } from './selectionInfo';
import type {
  CommandResult,
  PageCommandId,
  PageEditor,
  PageEditorCallbacks,
  PageEditorOptions,
} from './types';

/** Optional extra callback: the "Show everything" button line asks the app to switch to Author. */
export interface PageEditorExtraCallbacks extends PageEditorCallbacks {
  requestSituation?(situation: Situation): void;
}

/**
 * Creates the page: one ProseMirror view for the item body (vlak.md section 1). The sheet is
 * `role=document` (never `textbox`), objects are node views with their own roles and labels
 * (section 5), and the keyboard block model is one plugin (section 3). Nothing in here knows
 * React or an i18n instance.
 */
export function createPageEditor(mount: HTMLElement, options: PageEditorOptions): PageEditor {
  const { t, callbacks } = options;
  // The item the body is written back into; the scoring view replaces it (`setBaseItem`).
  let item = options.item;
  const use = options.use ?? null;
  // Flow content has no declarations or scoring: only the body is written back.
  const write = (doc: PMNode): ItemDocument =>
    use
      ? applyDocToItem(item, flowDoc(doc, use), {
          explicitParagraphs: use === 'stimulus',
          explicitWithPrinted: use !== 'stimulus',
        })
      : writeItem(item, doc);
  const env: CommandEnv = {
    t,
    callbacks,
    item: (): ItemDocument => write(view.state.doc),
    ...(options.catalogItem ? { catalogItem: options.catalogItem } : {}),
  };
  const extra = callbacks;
  let editor: PageEditor | null = null;
  /** The journal mark of the command being run: it goes into its first change (ADR 0062 §2c). */
  let pendingMark: string | null = null;

  const paste = createPastePlugin({ t, callbacks, itemLanguage: options.itemLanguage, flow: use });
  const plugins: Plugin[] = [
    createBlockKeymap(env),
    gapCursor(),
    ...kindPlugins(env),
    keymap({ 'Mod-z': undo, 'Mod-y': redo, 'Mod-Shift-z': redo }),
    keymap({ Enter: splitSentence }),
    keymap(baseKeymap),
    history(),
    undoKindPlugin(),
    paste.plugin,
    createPageViewPlugin(
      { situation: options.situation ?? AUTHOR, margin: options.margin ?? false },
      {
        t,
        showEverything: () => {
          editor?.setSituation(AUTHOR);
          extra.requestSituation?.(AUTHOR);
        },
      },
    ),
    createSpeechMarginPlugin({ t, itemFor: (doc) => write(doc) }), // ---- a11y speech ----
    createTemplateShowPlugin(t), // ---- 6 template (ADR 0045) ----
    createFlowPlugin(use ? { use, outcomes: options.outcomes ?? [] } : null), // flow content
    createFocusGuard(),
    createQuestionGuard(),
  ];

  const base = options.state
    ? options.state.reconfigure({ plugins })
    : EditorState.create({
        doc: initialDoc(item, options.pciCheck ? { pciCheck: options.pciCheck } : {}),
        plugins,
      });

  const view = new EditorView(mount, {
    state: base,
    nodeViews: createNodeViews({
      t,
      item: (): ItemDocument => write(view.state.doc),
      // The declarations are in the item the page was opened with; Variables changes it.
      mathVariables: () => mathVariableNames(item.root),
      announce: (text) => {
        callbacks.announce(text);
      },
      pickPicture: (pos, id) => {
        const ix = view.state.doc.nodeAt(pos);
        if (ix?.type.name === 'gap_match_interaction') {
          // A picture of the word bank (qti-gap-img): a new one (id '') or this one.
          const words: PMNode[] = [];
          ix.forEach((child) => {
            if (
              child.type.name === 'gap_img' &&
              (child.attrs['xmlAttrs'] as Record<string, string>)['identifier'] === id
            )
              words.push(child);
          });
          const word = id ? words[0] : undefined;
          const picture = word ? gapImgPicture(word) : null;
          callbacks.requestDialog({
            kind: 'image',
            mode: picture ? 'edit' : 'insert',
            pos: null,
            src: picture?.src ?? '',
            alt: picture?.alt ?? '',
            decorative: false,
            width: picture?.width ?? '',
            height: picture?.height ?? '',
            into: { pos, id },
          });
          return;
        }
        if (view.state.doc.nodeAt(pos)?.type.name === 'hottext_interaction') {
          requestWordPicture(view.state, pos, id, (r) => {
            callbacks.requestDialog(r);
          });
          return;
        }
        const xml = view.state.doc.nodeAt(pos)?.attrs['xml'] as XmlElement | undefined;
        const row = xml ? findRow(xml, id) : undefined;
        const rowPic = row ? rowPicture(row) : null;
        const picture = rowPic ?? (xml && !row ? piecePictureOf(xml, id) : null);
        callbacks.requestDialog({
          kind: 'image',
          mode: picture ? 'edit' : 'insert',
          pos: null,
          src: picture?.src ?? '',
          alt: picture?.alt ?? '',
          decorative: picture !== null && picture.alt === '',
          width: rowPic?.width ?? '',
          height: rowPic?.height ?? '',
          into: { pos, id },
        });
      },
      openMenu: (pos, anchor) => {
        const node = view.state.doc.nodeAt(pos);
        if (node)
          callbacks.requestBlockMenu(
            { ...selectionInfo(view.state), pos, nodeType: node.type.name },
            anchor,
          );
      },
    }),
    // The page runs the way of its content (`dir` of the item body), not the way of the app.
    attributes: (state): Record<string, string> => ({
      role: 'document',
      'aria-label': options.label,
      'aria-describedby': options.describedBy,
      lang: options.itemLanguage,
      dir: typeof state.doc.attrs['dir'] === 'string' ? state.doc.attrs['dir'] : 'ltr',
      spellcheck: 'true',
    }),
    dispatchTransaction(tr) {
      if (pendingMark !== null && tr.docChanged && tr.getMeta('history$') === undefined) {
        tr.step(new JournalMarkStep(pendingMark));
        pendingMark = null;
      }
      const before = view.state;
      const next = before.apply(tr);
      view.updateState(next);
      // A journal mark changes nothing on the page but is a step of its history (ADR 0062 §2c).
      if (tr.docChanged || tr.steps.some(isItemStep) || journalMarks(tr).length > 0)
        callbacks.onChange(next.doc, tr);
      // Undo and redo say what they took back or brought back (WCAG 4.1.3).
      const history = tr.getMeta('history$') as { redo?: boolean } | undefined;
      const named = history && tr.steps.length > 0 ? undoNameOf(tr) : null;
      if (history && named !== null)
        callbacks.announce(
          t(named, {
            head: t(history.redo === true ? 'editor.page.undo.redone' : 'editor.page.undo.undone'),
          }),
        );
      else if (history && tr.steps.length > 0)
        callbacks.announce(
          describeUndo(
            t,
            history.redo === true ? 'redo' : 'undo',
            before.doc,
            next.doc,
            tr.steps.some(isItemStep),
          ),
        );
      if (tr.docChanged || !next.selection.eq(before.selection)) {
        callbacks.onSelection(selectionInfo(next));
        const sel = next.selection;
        // R7: an inline atom costs one extra key press; say what was selected.
        if (
          sel instanceof NodeSelection &&
          sel.node.isInline &&
          !before.selection.eq(sel) &&
          !tr.docChanged
        ) {
          callbacks.announce(
            t('editor.page.announce.atomSelected', { label: nodeLabel(t, sel.node) }),
          );
        }
      }
    },
  });

  const dispatchMeta = (meta: Record<string, unknown>) => {
    // A check that was still waiting can report to a page that is gone.
    if (view.isDestroyed) return;
    view.dispatch(view.state.tr.setMeta(pageViewKey, meta));
  };

  editor = {
    view,
    currentItem: () => write(view.state.doc),
    use,
    outcomes: options.outcomes ?? [],
    currentFlow: () => flowNodes(write(view.state.doc)),
    setBaseItem(next) {
      item = next;
    },
    problems: () =>
      use
        ? pageProblems(write(view.state.doc), view.state.doc)
        : pageProblemsFor(item, view.state.doc),
    run(id: PageCommandId, args?: Record<string, unknown>, opts?: { markId?: string }) {
      pendingMark = opts?.markId ?? null;
      let result: CommandResult;
      try {
        result = runCommand(view, id, env, args);
      } finally {
        pendingMark = null;
      }
      if (id.startsWith('block.') && result.ok) focusSelection(view);
      return result;
    },
    can: (id: PageCommandId, args?: Record<string, unknown>) =>
      // Picture works in an answer or option (ux-jury P1-1): the row is the place, not the question.
      id === 'insert.image' && answerTarget(view)
        ? { ok: true }
        : canRunCommand(view.state, id, args),
    setSituation(situation) {
      dispatchMeta({ situation });
      if (situation.kind === 'author')
        callbacks.announce(t('editor.page.announce.situationAuthor'));
      else {
        const { key, params } = situationLabelKey(situation);
        callbacks.announce(
          t('editor.page.announce.situation', {
            situation: t(key, params),
            count: hiddenBlocks(view.state.doc, situation).length,
          }),
        );
      }
    },
    setMargin(on) {
      dispatchMeta({ margin: on });
    },
    setShowHidden(on) {
      dispatchMeta({ showHidden: on });
    },
    // The item as Save writes it, declarations included: Replace puts it back as the whole item, so
    // the base item would undo every answer and score set since it was opened or saved.
    find: (query, options) => pageFind(write(view.state.doc), view.state.doc, query, options),
    setFindMarks(marks) {
      dispatchMeta({ find: marks });
    },
    reveal(pos) {
      const at = Math.min(Math.max(pos, 0), view.state.doc.content.size);
      const dom = view.domAtPos(at).node;
      const el = dom instanceof Element ? dom : dom.parentElement;
      (el?.querySelector('[data-find-current]') ?? el)?.scrollIntoView({ block: 'nearest' });
    },
    setProblems(list) {
      dispatchMeta({ flags: [...list] });
    },
    setNodeAttrs(pos, attrs) {
      const node = view.state.doc.nodeAt(pos);
      if (!node) return false;
      const wasNode =
        view.state.selection instanceof NodeSelection && view.state.selection.from === pos;
      const tr = view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs });
      // A selected object stays selected, so Properties keeps showing it.
      if (wasNode) tr.setSelection(NodeSelection.create(tr.doc, pos));
      view.dispatch(tr);
      return true;
    },
    focus() {
      // A late focus (after a dialog) can reach an editor that was replaced meanwhile.
      if (view.isDestroyed) return;
      focusSelection(view);
    },
    dismissPasteReport: () => {
      paste.dismiss(view);
    },
    undoPaste: () => {
      paste.undo(view);
    },
    announce: (text) => {
      callbacks.announce(text);
    },
    menuFor: (pos, anchor) => menuEntries(view, env, pos, anchor),
    describePicture(pos) {
      const node = view.state.doc.nodeAt(pos);
      if (node?.type.name !== 'image') return;
      callbacks.requestDialog({
        kind: 'image',
        mode: 'edit',
        pos,
        src: (node.attrs['src'] as string | null) ?? '',
        alt: (node.attrs['alt'] as string | null) ?? '',
        width: (node.attrs['width'] as string | null) ?? '',
        height: (node.attrs['height'] as string | null) ?? '',
        decorative: false,
      });
    },
    destroy() {
      view.destroy();
    },
  };
  callbacks.onSelection(selectionInfo(view.state));
  return editor;
}

export { schema as pageSchema };
