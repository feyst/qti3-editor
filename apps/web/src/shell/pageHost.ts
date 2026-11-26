import {
  createPageEditor,
  deriveSituations,
  pageProblemsFor,
  situationLabelKey,
  writeItem,
  type CommandResult,
  type DialogRequest,
  type PageCommandId,
  type PageEditor,
  type PageEditorCallbacks,
  type PageProblem,
  type PageSelectionInfo,
  type Situation,
} from '@qti3-editor/editor';
import type { ItemDocument } from '@qti3-editor/qti-model';
import { undoDepth } from '@tiptap/pm/history';
import type { EditorState } from '@tiptap/pm/state';
import { applyAttrs } from './itemModel';
import { editorT } from './editorTexts';
import { computeProblems } from './problems';
import type { ShellStore } from './store';

/** What the shell keeps of one document's page outside the store: the item and the editor. */
interface PageSession {
  /** The item as last saved or opened; the body is written back from the editor state. */
  item: ItemDocument;
  editor: PageEditor | null;
  /** The editor state while the page is not shown (switching views keeps the undo history). */
  state: EditorState | null;
  /** A command to run as soon as the page is mounted (a new item that starts with a question). */
  pending: { id: PageCommandId; args?: Record<string, unknown> } | null;
}

export interface PageHostDeps {
  store: ShellStore;
  announce: (text: string) => void;
  /** Called when the page asks to leave with Tab (`1`) or Shift+Tab (`-1`). */
  leave: (direction: 1 | -1) => void;
}

/** The object menu that is open (it holds DOM, so it lives here and not in the zustand store). */
export interface OpenMenu {
  docId: string;
  info: PageSelectionInfo;
  /** The control the menu was opened on, and where the focus goes back to. */
  anchor: HTMLElement | null;
}

/** The ProseMirror side of the shell: sessions per document, the editor callbacks, the item. */
export function createPageHost(deps: PageHostDeps) {
  const { store } = deps;
  const sessions = new Map<string, PageSession>();
  const timers = new Map<string, number>();
  let menu: OpenMenu | null = null;
  const menuListeners = new Set<() => void>();
  const setMenu = (next: OpenMenu | null) => {
    menu = next;
    for (const listener of menuListeners) listener();
  };

  const attrsOf = (docId: string) => store.getState().docs.find((d) => d.id === docId)?.attrs;

  function register(
    docId: string,
    item: ItemDocument,
    pending: PageSession['pending'] = null,
  ): void {
    sessions.set(docId, { item, editor: null, state: null, pending });
  }

  function has(docId: string): boolean {
    return sessions.has(docId);
  }

  /** The item as it would be saved: the body from the page, the attributes from the Item tab. */
  function currentItem(docId: string): ItemDocument | null {
    const session = sessions.get(docId);
    if (!session) return null;
    let item = session.item;
    if (session.editor) item = session.editor.currentItem();
    else if (session.state) item = writeItem(session.item, session.state.doc);
    const attrs = attrsOf(docId);
    return attrs ? applyAttrs(item, attrs) : item;
  }

  /** Makes the written item the new base (after Save, or when the page is closed). */
  function rebase(docId: string): void {
    const session = sessions.get(docId);
    const item = currentItem(docId);
    if (session && item) session.item = item;
  }

  function refresh(docId: string): void {
    const session = sessions.get(docId);
    const editor = session?.editor;
    if (!session) return;
    const attrs = attrsOf(docId);
    if (!attrs) return;
    if (editor) {
      // Validation runs on the item as it would be saved: current body, current Item tab attributes.
      let problems: PageProblem[] = [];
      let checkFailed = false;
      try {
        problems = pageProblemsFor(applyAttrs(session.item, attrs), editor.view.state.doc);
      } catch (error) {
        // Validation must never take editing down with it. The list shows that the check failed
        // (an empty list would say "no problems"); the cause is logged.
        checkFailed = true;
        console.error('Validation failed', error);
      }
      const situations = deriveSituations(editor.view.state.doc);
      store.getState().update(docId, (d) => {
        d.page.problems = problems;
        d.page.checkFailed = checkFailed;
        d.page.situations = situations;
        if (!situations.some((s) => s.key === d.page.situation.key)) {
          d.page.situation = situations[0] ?? d.page.situation;
        }
      });
      // Each object shows a flag for its first problem, errors before warnings.
      const fresh = store.getState().docs.find((d) => d.id === docId);
      const rank = { error: 0, warning: 1, note: 2 } as const;
      editor.setProblems(
        fresh
          ? computeProblems(fresh)
              .filter((p) => p.pos !== null)
              .sort((a, b) => rank[a.severity] - rank[b.severity])
              .map((p) => ({ pos: p.pos as number, severity: p.severity, text: p.message }))
          : [],
      );
    }
  }

  function scheduleRefresh(docId: string, delay = 250): void {
    window.clearTimeout(timers.get(docId));
    timers.set(
      docId,
      window.setTimeout(() => {
        timers.delete(docId);
        refresh(docId);
      }, delay),
    );
  }

  function callbacksFor(docId: string): PageEditorCallbacks {
    return {
      announce: (text) => {
        deps.announce(text);
      },
      status: (text) => {
        deps.announce(text);
      },
      onChange: () => {
        const session = sessions.get(docId);
        const depth: number = session?.editor
          ? (undoDepth as (s: EditorState) => number)(session.editor.view.state)
          : 0;
        store.getState().update(docId, () => undefined, `page-${String(depth)}`);
        scheduleRefresh(docId);
      },
      onSelection: (info) => {
        store.getState().update(docId, (d) => {
          d.page.selection = info;
          if (d.selection.kind !== 'page') d.selection = { kind: 'page' };
        });
      },
      onPasteReport: (report) => {
        store.getState().update(docId, (d) => {
          d.page.pasteReport = report;
        });
      },
      requestDialog: (request: DialogRequest) => {
        store.getState().update(docId, (d) => {
          d.page.dialog = request;
        });
      },
      requestBlockMenu: (info, anchor) => {
        setMenu({ docId, info, anchor });
      },
      requestLeave: (direction) => {
        deps.leave(direction);
      },
      requestSituation: (situation: Situation) => {
        store.getState().update(docId, (d) => {
          d.page.situation = situation;
        });
      },
    };
  }

  /** Creates the editor in `mount` for the document. The session keeps the state across unmounts. */
  function mount(docId: string, mountEl: HTMLElement): PageEditor | null {
    const session = sessions.get(docId);
    const doc = store.getState().docs.find((d) => d.id === docId);
    if (!session || !doc) return null;
    session.editor?.destroy();
    const editor = createPageEditor(mountEl, {
      item: session.item,
      t: editorT,
      itemLanguage: doc.attrs['xml:lang'],
      callbacks: callbacksFor(docId),
      label: editorT('page.label'),
      describedBy: 'qe-page-help',
      margin: doc.page.margin,
      situation: doc.page.situation,
      ...(session.state ? { state: session.state } : {}),
    });
    session.editor = editor;
    if (session.pending) {
      const { id, args } = session.pending;
      session.pending = null;
      editor.run(id, args);
    }
    refresh(docId);
    return editor;
  }

  function unmount(docId: string): void {
    const session = sessions.get(docId);
    window.clearTimeout(timers.get(docId));
    if (!session?.editor) return;
    session.state = session.editor.view.state;
    session.editor.destroy();
    session.editor = null;
  }

  function forget(docId: string): void {
    unmount(docId);
    window.clearTimeout(timers.get(docId));
    sessions.delete(docId);
  }

  const editorOf = (docId: string): PageEditor | null => sessions.get(docId)?.editor ?? null;

  function run(
    docId: string,
    id: PageCommandId,
    args?: Record<string, unknown>,
  ): CommandResult | null {
    const session = sessions.get(docId);
    if (!session) return null;
    if (!session.editor) {
      // The page is not shown: run it once it is.
      session.pending = args ? { id, args } : { id };
      return { ok: true };
    }
    return session.editor.run(id, args);
  }

  function setSituation(docId: string, situation: Situation): void {
    editorOf(docId)?.setSituation(situation);
    store.getState().update(docId, (d) => {
      d.page.situation = situation;
    });
  }

  function setMargin(docId: string, on: boolean): void {
    editorOf(docId)?.setMargin(on);
    store.getState().update(docId, (d) => {
      d.page.margin = on;
    });
  }

  function closeDialog(docId: string): void {
    store.getState().update(docId, (d) => {
      d.page.dialog = null;
    });
  }

  return {
    register,
    has,
    currentItem,
    rebase,
    refresh,
    mount,
    unmount,
    forget,
    editor: editorOf,
    run,
    setSituation,
    setMargin,
    closeDialog,
    menu: {
      get: (): OpenMenu | null => menu,
      subscribe: (listener: () => void): (() => void) => {
        menuListeners.add(listener);
        return () => {
          menuListeners.delete(listener);
        };
      },
      close: (): void => {
        setMenu(null);
      },
    },
    situationLabel: (s: Situation): string => {
      const { key, params } = situationLabelKey(s);
      return editorT(key, params);
    },
  };
}

export type PageHost = ReturnType<typeof createPageHost>;
