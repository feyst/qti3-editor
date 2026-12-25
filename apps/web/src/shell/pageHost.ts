import {
  ItemPartsStep,
  withTheText,
  JournalMarkStep,
  UndoNameStep,
  journalMarks,
  stepIsTyping,
  applyItemStep,
  isItemStep,
  partsPatch,
  hintAdaptive,
  xmlTargetAt,
  createPageEditor,
  deriveSituations,
  pageProblemsFor,
  situationLabelKey,
  standardScoringOf,
  rescoreItem,
  writeItem,
  checkOpenedPci,
  hasPci,
  initialDoc,
  pciSaveDiff,
  type CommandResult,
  type DialogRequest,
  type PageCommandId,
  type PageEditor,
  type PageEditorCallbacks,
  type PageProblem,
  type PageSelectionInfo,
  type PciOpenCheck,
  type PciSaveDiff,
  type Situation,
} from '@qti3-editor/editor';
import {
  validation,
  type ItemDocument,
  type ModelPath,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { closeHistory, history, redo, redoDepth, undo, undoDepth } from '@tiptap/pm/history';
import { EditorState, type Transaction } from '@tiptap/pm/state';
import type { Node as PmNode } from '@tiptap/pm/model';
import { applyAttrs, attrsFromItem, itemToXml } from './itemModel';
import { followTransaction, type UndoJournal } from './undoJournal';
import { editorT } from './editorTexts';
import { computeProblems } from './problems';
import { findImportMarkers, importProblems } from './import/markers';
import { questionStateOf, questionStateTr, type QuestionState } from './scoring/questionState';
import type { ItemAttributes, ShellStore } from './store';

/** What the shell keeps of one document's page outside the store: the item and the editor. */
interface PageSession {
  /** The item as last saved or opened; the body is written back from the editor state. */
  item: ItemDocument;
  editor: PageEditor | null;
  /** The editor state while the page is not shown (switching views keeps the undo history). */
  state: EditorState | null;
  /** The item as it arrived. */
  opened: ItemDocument;
  /** Made on first use from `opened` (a package of many items must not validate all on opening). */
  inherited: validation.InvalidQtiBaseline | null;
  /** A command to run as soon as the page is mounted (a new item that starts with a question). */
  pending: { id: PageCommandId; args?: Record<string, unknown> } | null;
  // ---- 3c pci ----
  /** The file as opened or last saved (as the editor writes it), for the difference on saving. */
  baseline: { text: string; item: ItemDocument; layoutDiffers: boolean } | null;
  /** Result of the check on opening of the PCIs in the file (overige.md 6.2). */
  pciCheck: PciOpenCheck | null;
}

export interface PageHostDeps {
  store: ShellStore;
  announce: (text: string) => void;
  /** Called when the page asks to leave with Tab (`1`) or Shift+Tab (`-1`). */
  leave: (direction: 1 | -1) => void;
  /** Files tied to steps of the page (ADR 0062 §2c); the page says when a step goes or comes. */
  journal?: UndoJournal;
  /** The document came as one .xml file, so a missing file is not missing "from a package". */
  isLooseFile?: () => boolean;
  /**
   * In a loose file: whether the file at the package path `path` was looked for next to it and is
   * not there. Only then does the note say "not next to this file" (besideFiles.ts, step 28).
   */
  besideMissing?: (docId: string, path: string) => boolean;
  /** "Open folder…" is there: the note about a file that could not be read names it. */
  canOpenFolder?: boolean;
  /**
   * What validation needs to know of the package a document is in. Only the rules that compare the
   * document with its label (PKG-04) are checked with it on the page: a picture that is not in the
   * package yet (kept in memory until Save) must not be reported as missing.
   */
  packageContext?: (docId: string) =>
    | {
        package: validation.PackageInfo;
        documentPath: string;
        /** Package paths of files chosen for this document that Save has not written yet. */
        pending?: ReadonlySet<string>;
      }
    | undefined;
}

/** The object menu that is open (it holds DOM, so it lives here and not in the zustand store). */
export interface OpenMenu {
  docId: string;
  info: PageSelectionInfo;
  /** The control the menu was opened on, and where the focus goes back to. */
  anchor: HTMLElement | null;
  /** The editor, for a page that is not the one of the document. */
  editor?: PageEditor;
  /** Entries that page cannot carry out. */
  hidden?: (id: string) => boolean;
}

/** The field of prosemirror-history in an `EditorState` (its plugin key); see `historyMark`. */
const HISTORY_FIELD = 'history$';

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
    /** The text the item was read from: needed for the PCI check and the difference on saving. */
    source: string | null = null,
  ): void {
    // ---- 3c pci ----
    // The baseline is the file as the editor writes it unchanged, so the difference shows only what
    // the author changes (the page does not keep every space between blocks).
    const attrs = attrsOf(docId);
    const unchanged = source === null ? null : writeItem(item, initialDoc(item));
    const written = unchanged && attrs ? applyAttrs(unchanged, attrs) : unchanged;
    const text = written === null ? null : itemToXml(written);
    // A new session starts a new history: files tied to the steps of the old one stay as they are.
    deps.journal?.forget(docId);
    sessions.set(docId, {
      // The item carries its attributes: `doc.attrs` follows it, it is not a second source.
      item: attrs ? applyAttrs(item, attrs) : item,
      editor: null,
      state: null,
      opened: item,
      inherited: null,
      pending,
      baseline:
        text === null || written === null
          ? null
          : { text, item: written, layoutDiffers: text !== source },
      pciCheck: source === null ? null : checkOpenedPci(source),
    });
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
    return item;
  }

  /** Makes the written item the new base (after Save, or when the page is closed). */
  function rebase(docId: string): void {
    const session = sessions.get(docId);
    const item = currentItem(docId);
    if (session && item) session.item = item;
  }

  /**
   * Checks the page again. The views say "To do" for work not done yet; Export and Check package
   * ask for the severity that stops them: `draft: false`.
   */
  /**
   * Documents whose export was refused: until the dialog is closed every check counts the work not
   * done as errors, as the gate did. A check that was still waiting would otherwise turn them into
   * to-do notes under the open dialog and empty its list.
   */
  const exportGate = new Set<string>();
  function holdExportGate(docId: string, on: boolean): void {
    if (on) exportGate.add(docId);
    else exportGate.delete(docId);
  }

  /** The note for a file a loose file names and that is not with it (PKG-01, cp-3.0.1). */
  function looseFileNote(docId: string, path: string): string {
    if (deps.besideMissing?.(docId, path)) return 'marginView.fileNotBeside';
    return deps.canOpenFolder ? 'marginView.fileNotRead' : 'marginView.fileNotReadZip';
  }

  function refresh(docId: string, options: { draft?: boolean } = {}): void {
    const session = sessions.get(docId);
    const editor = session?.editor;
    if (!session) return;
    const attrs = attrsOf(docId);
    if (!attrs) return;
    // While another view is shown the page keeps its state: a change there (scoring rules) is
    // checked on that state, so the status bar never shows the count of before (user test #9).
    const pmDoc = editor?.view.state.doc ?? session.state?.doc;
    if (pmDoc) {
      // Validation runs on the item as it would be saved: current body, current Item tab attributes.
      let problems: PageProblem[] = [];
      let checkFailed = false;
      try {
        // Work not done yet is a to-do note (ADR 0013, ADR 0022); the export gate reads it as the
        // error it is (`draft: false`).
        const draft = options.draft ?? !exportGate.has(docId);
        problems = pageProblemsFor(applyAttrs(session.item, attrs), pmDoc, { draft });
        // One note per cause (ADR 0052, 4): what only the schema check finds comes after the
        // rule problems; what a rule already says in plain words is not said twice.
        const saved = currentItem(docId);
        const context = deps.packageContext?.(docId);
        if (saved && context) {
          // The title and identifier of the document and of its label in the manifest (PKG-04).
          const { pending, ...checkContext } = context;
          for (const problem of validation.validate(saved, { ...checkContext, only: ['PKG-04'] }))
            problems.push({ problem, pos: null });
          // A picture or sound whose file is not in the package, and not waiting for Save either:
          // the page shows "Picture not found" and Problems names the file.
          for (const problem of validation.validate(saved, { ...checkContext, only: ['PKG-01'] })) {
            if (
              problem.messageKey === 'validation.PKG-01.referenced-file-missing' &&
              /@(src|data)$/.test(problem.path) &&
              !pending?.has(String(problem.params['path']))
            )
              problems.push({
                problem: deps.isLooseFile?.()
                  ? { ...problem, messageKey: looseFileNote(docId, String(problem.params['path'])) }
                  : problem,
                pos: null,
              });
          }
        }
        if (saved) {
          const rules = problems.map((p) => p.problem);
          const merged = validation.mergeProblems(rules, validation.checkSerializable(saved));
          problems = [
            ...problems,
            ...merged.slice(rules.length).map((problem) => ({ problem, pos: null })),
          ];
        }
        // ---- QTI 2.x import ---- a part that could not be converted is an error until it is taken away.
        problems = [...problems, ...importProblems(pmDoc)];
      } catch (error) {
        // Validation must never take editing down with it. The list shows that the check failed
        // (an empty list would say "no problems"); the cause is logged.
        checkFailed = true;
        console.error('Validation failed', error);
      }
      const situations = deriveSituations(pmDoc);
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
      editor?.setProblems(
        fresh
          ? computeProblems(fresh)
              // A to-do note flags nothing (ADR 0013): the object is not wrong, just not done.
              .filter((p) => p.pos !== null && p.todo !== true)
              .sort((a, b) => rank[a.severity] - rank[b.severity])
              .map((p) => ({ pos: p.pos as number, severity: p.severity, text: p.message }))
          : [],
      );
    }
  }

  /** The first change that waits for a check; it never waits longer than MAX_WAIT (walkthrough H10). */
  const waitingSince = new Map<string, number>();
  const MAX_WAIT = 600;
  function stopRefresh(docId: string): void {
    window.clearTimeout(timers.get(docId));
    timers.delete(docId);
    waitingSince.delete(docId);
  }
  function scheduleRefresh(docId: string, delay = 250): void {
    window.clearTimeout(timers.get(docId));
    const since = waitingSince.get(docId) ?? Date.now();
    waitingSince.set(docId, since);
    // Typing without a pause longer than `delay` would keep the list of problems behind the
    // text: after MAX_WAIT it is checked anyway, and the next keys start the wait again.
    const wait = Math.max(0, Math.min(delay, since + MAX_WAIT - Date.now()));
    timers.set(
      docId,
      window.setTimeout(() => {
        timers.delete(docId);
        waitingSince.delete(docId);
        refresh(docId);
      }, wait),
    );
  }

  // ---- 3c endattempt ---- hint buttons decide `adaptive`; the Item tab shows what they say.
  // `flipped` remembers what it was before a hint button changed it, so undoing the insertion
  // (the button is gone again) puts it back; deleting the last button leaves it as it is.
  const flipped = new Map<string, boolean>();
  /** Sets attributes on the item itself, outside the history (derived from the body, not typed). */
  function setItemAttrs(docId: string, patch: Partial<ItemAttributes>): void {
    const session = sessions.get(docId);
    const attrs = attrsOf(docId);
    if (!session || !attrs) return;
    // On the base the body is written into, not on a written copy: what the body makes of the
    // rules (hint buttons) is decided when it is written, after this.
    const next = applyAttrs(session.item, { ...attrs, ...patch });
    session.item = next;
    session.editor?.setBaseItem(next);
    syncAttrs(docId, next);
  }
  function mirrorAdaptive(
    docId: string,
    pmDoc: Parameters<typeof hintAdaptive>[0],
    undone: boolean,
  ) {
    const attrs = attrsOf(docId);
    if (!attrs) return;
    const want = hintAdaptive(pmDoc);
    if (want !== null) {
      if (attrs.adaptive === want) return;
      if (!flipped.has(docId)) flipped.set(docId, attrs.adaptive);
      setItemAttrs(docId, { adaptive: want });
    } else if (flipped.has(docId)) {
      const before = flipped.get(docId) as boolean;
      flipped.delete(docId);
      if (undone && attrs.adaptive !== before) setItemAttrs(docId, { adaptive: before });
    }
  }

  /**
   * Puts the attributes of the item as the history has them (undo, redo, an XML Apply) into the Item
   * tab: `doc.attrs` follows the item, it is not a second source (ADR 0062, G1).
   */
  function syncAttrs(docId: string, item: ItemDocument): void {
    const fresh = attrsFromItem(item);
    const attrs = attrsOf(docId);
    if (!attrs) return;
    const same = Object.entries(fresh).every(
      ([key, value]) => attrs[key as keyof typeof attrs] === value,
    );
    if (same) return;
    store.getState().update(docId, (d) => {
      Object.assign(d.attrs, fresh);
    });
  }

  /** The steps of a page transaction that change the item outside its body, applied to the item. */
  function applyItemSteps(docId: string, tr: Transaction): void {
    for (const step of tr.steps) {
      if (!isItemStep(step)) continue;
      // A patch of the parts was made against the item with the page before this transaction
      // (`replaceItem`, and its undo and redo). Written with the new page and the old parts, the
      // item would already hold what the new body asks for (a declaration of its outcome), and the
      // patch would add it a second time.
      const session = sessions.get(docId);
      const base =
        step instanceof ItemPartsStep && session
          ? writeItem(session.item, tr.before)
          : currentItem(docId);
      const next = base ? applyItemStep(base, step) : null;
      if (!next) continue;
      setBase(docId, next);
      syncAttrs(docId, next);
    }
  }

  /** A new transaction on the page: of the editor when it is shown, else of the state it keeps. */
  function ensureState(docId: string): void {
    const session = sessions.get(docId);
    // A page that was never shown gets a state of its own, with only the history in it: the
    // item has one history, shown or not (ADR 0062). Mounting adds the rest of the plugins.
    if (session && !session.editor && !session.state)
      session.state = EditorState.create({
        doc: initialDoc(session.item, session.pciCheck ? { pciCheck: session.pciCheck } : {}),
        plugins: [history()],
      });
  }
  function pageTr(docId: string): Transaction | null {
    ensureState(docId);
    const session = sessions.get(docId);
    return session?.editor?.view.state.tr ?? session?.state?.tr ?? null;
  }
  /** Dispatches it the same way: one history for the item, whether or not the page is shown. */
  function dispatchPage(docId: string, tr: Transaction): void {
    const session = sessions.get(docId);
    if (!session) return;
    if (session.editor) {
      session.editor.view.dispatch(tr);
      return;
    }
    if (!session.state) return;
    session.state = session.state.apply(tr);
    applyItemSteps(docId, tr);
    // What `onChange` does for a shown page, for the same kind of transaction.
    if (tr.docChanged || tr.steps.some(isItemStep) || journalMarks(tr).length > 0)
      afterPageTr(docId, tr);
    refresh(docId);
  }
  /**
   * After every change of the page, shown or not (ADR 0062 §2c): typing in a field of Properties no
   * longer joins a step from before, and the files tied to a step follow its undo and redo. A change
   * that is not an undo or a redo clears the redo of the page, and so of the journal.
   */
  function afterPageTr(docId: string, tr: Transaction): void {
    if (tr.getMeta('attr') !== true) lastAttr.delete(docId);
    if (deps.journal) followTransaction(deps.journal, docId, tr);
  }
  /**
   * ADR 0062 §2c: one step of the page that changes nothing on it, for an action whose effect is
   * only in other files. Returns the id of its mark, or null when the page has no history (never
   * shown). Typing after it starts a step of its own.
   */
  function markStep(docId: string): string | null {
    const base = pageTr(docId);
    if (!base || !deps.journal) return null;
    const id = deps.journal.newId();
    dispatchPage(docId, closeHistory(base).step(new JournalMarkStep(id)));
    return id;
  }

  function callbacksFor(docId: string): PageEditorCallbacks {
    return {
      announce: (text) => {
        deps.announce(text);
      },
      status: (text) => {
        deps.announce(text);
      },
      onChange: (pmDoc, tr) => {
        // ---- 6 template ---- a variable made or undone together with its field (ADR 0045)
        applyItemSteps(docId, tr);
        afterPageTr(docId, tr);
        mirrorAdaptive(docId, pmDoc, tr.getMeta('history$') !== undefined);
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
      // ---- 3c pci ----
      ...(session.pciCheck ? { pciCheck: session.pciCheck } : {}),
    });
    session.editor = editor;
    // However the page is destroyed, the check that waits for it goes with it.
    const destroy = editor.destroy.bind(editor);
    editor.destroy = () => {
      if (session.editor === editor) stopRefresh(docId);
      destroy();
    };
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
    // A check that was still waiting runs now, not never: otherwise the counts of before the
    // last edit stay in the status bar while another view is shown (user test #9).
    const pending = timers.has(docId);
    stopRefresh(docId);
    if (!session?.editor) return;
    if (pending) refresh(docId);
    session.state = session.editor.view.state;
    session.editor.destroy();
    session.editor = null;
  }

  /** The errors the author's changes made, apart from what was wrong when the item arrived. */
  function newInvalid(docId: string): validation.Problem[] {
    const session = sessions.get(docId);
    const now = currentItem(docId);
    if (!session || !now) return [];
    session.inherited ??= validation.invalidQtiBaseline(session.opened);
    return validation.newInvalidQti(session.inherited, now);
  }

  /** What was wrong when the item arrived: the baseline the XML view checks a draft against (ADR 0059). */
  function xmlBaseline(docId: string): validation.InvalidQtiBaseline | undefined {
    const session = sessions.get(docId);
    if (!session) return undefined;
    session.inherited ??= validation.invalidQtiBaseline(session.opened);
    return session.inherited;
  }

  /** Where the selection is in the item, for Edit › Edit XML of selection (ADR 0059). */
  function xmlTarget(docId: string): ModelPath | null {
    const session = sessions.get(docId);
    const item = currentItem(docId);
    const state = session?.editor?.view.state;
    if (!state || !item) return null;
    const { from, to } = state.selection;
    return xmlTargetAt(item, state.doc, from, to);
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
    /** `markId`: the change carries this journal mark (ADR 0062 §2c). */
    opts: { markId?: string } = {},
  ): CommandResult | null {
    const session = sessions.get(docId);
    if (!session) return null;
    if (!session.editor) {
      // The page is not shown: run it once it is.
      session.pending = args ? { id, args } : { id };
      return { ok: true };
    }
    return session.editor.run(id, args, opts);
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

  // ---- 4 scoring ----
  /** Undo and redo of what the scoring view changes outside the body (rules, declarations). */
  function setBase(docId: string, next: ItemDocument): void {
    const session = sessions.get(docId);
    if (!session) return;
    session.item = next;
    session.editor?.setBaseItem(next);
    refresh(docId);
  }
  /**
   * Replaces the item by what `edit` makes of it (scoring view: rules, declarations). The body
   * stays as the page has it. Returns false when `edit` declined (null).
   */
  function editItem(
    docId: string,
    edit: (item: ItemDocument) => ItemDocument | null,
    changeKey: string,
    /**
     * `join`: one step with the change just before it; `attr`: a change of the item attributes;
     * `markId`: the step carries this journal mark, for files the same action changed (§2c).
     */
    options: { join?: boolean; attr?: boolean; markId?: string } = {},
  ): boolean {
    const before = currentItem(docId);
    if (!before) return false;
    const next = edit(before);
    if (!next) return false;
    // A change outside the body is a step of the page, whether the page is shown or not: the item
    // has one history (ADR 0062). Ctrl+Z on the page takes it back, also when a dialog or the
    // scoring view made it.
    const base = pageTr(docId);
    if (base) {
      const hunks = partsPatch(before, next);
      if (hunks.length > 0 || options.markId !== undefined) {
        const tr = options.join ? withTheText(base) : closeHistory(base);
        if (hunks.length > 0) tr.step(new ItemPartsStep(hunks));
        if (options.markId !== undefined) tr.step(new JournalMarkStep(options.markId));
        if (options.attr) tr.setMeta('attr', true);
        dispatchPage(docId, tr);
      }
      // What the step could not carry is set as the new base.
      const now = currentItem(docId);
      if (!now || itemToXml(now) !== itemToXml(next)) setBase(docId, next);
      store.getState().update(docId, () => undefined, changeKey);
      return true;
    }
    return false;
  }
  /** The key of the last change of an attribute of the item: the same key joins one step. */
  const lastAttr = new Map<string, string>();
  /**
   * Changes attributes of the item (title, language, ...) as a step of the page: Ctrl+Z takes them
   * back like any other change (ADR 0062, G1). Typing in one field is one step. Returns false when
   * the page has no state to hold the step (never shown): the caller then sets `doc.attrs`.
   */
  function setAttrs(docId: string, patch: Partial<ItemAttributes>, changeKey: string): boolean {
    const attrs = attrsOf(docId);
    if (!attrs || !sessions.has(docId)) return false;
    const join = lastAttr.get(docId) === changeKey;
    const done = editItem(docId, (item) => applyAttrs(item, { ...attrs, ...patch }), changeKey, {
      join,
      attr: true,
    });
    if (done) lastAttr.set(docId, changeKey);
    return done;
  }
  /**
   * Replaces the whole item by what `edit` makes of it, the body included (a solution from a note
   * in the margin, ADR 0052). With the page shown, the change is one step of the page: the text and
   * the parts outside the body (declarations, rules) come back with one Ctrl+Z, as a patch of only
   * what changed (`ItemPartsStep`). Without the page, a change in the body is one step of the page
   * state and a change outside it goes the way of `editItem`. Returns false when `edit` declined.
   */
  /**
   * Replaces only what differs between the page and `next` (common start and end kept), so the
   * selection, the marks around it and the undo step stay as small as the change (ADR 0059).
   */
  function replaceDiff(tr: Transaction, next: PmNode): void {
    const now = tr.doc;
    const start = now.content.findDiffStart(next.content);
    if (start === null) return;
    const end = now.content.findDiffEnd(next.content);
    if (!end) return;
    let { a: endNow, b: endNext } = end;
    const overlap = start - Math.min(endNow, endNext);
    if (overlap > 0) {
      endNow += overlap;
      endNext += overlap;
    }
    tr.replace(start, endNow, next.slice(start, endNext));
  }

  // ---- ADR 0062 §2d ---- a step of the package that also changes an open question
  /**
   * The undo history of the page of `docId` as it is now. prosemirror-history replaces this object
   * on every step, undo and redo of the page, and keeps it on a change of the selection only. So
   * "the same object as just after my step" means: nothing happened on the page since, and its
   * last step is mine. Unlike `undoDepth` it does not shift when the history drops its oldest
   * steps. Null without a page state.
   */
  function historyMark(docId: string): object | null {
    const session = sessions.get(docId);
    const state = session?.editor?.view.state ?? session?.state;
    if (!state) return null;
    const field = (state as unknown as Record<string, unknown>)[HISTORY_FIELD];
    return typeof field === 'object' ? field : null;
  }
  /**
   * Whether `replaceItem` on `docId` lands as one step of its page history: the page keeps a state
   * (shown or not). A page that was never shown has no history to put the step in.
   */
  const takesPackageChange = (docId: string): boolean => pageTr(docId) !== null;

  /**
   * Replaces the item with what `edit` makes of it (an XML Apply): the body and the parts around it,
   * with the attributes of the item (title, language, ...), as one step of the page (ADR 0062).
   */
  function replaceItem(
    docId: string,
    edit: (item: ItemDocument) => ItemDocument | null,
    changeKey: string,
    /**
     * `markId`: the step carries this journal mark, for files the same action changed (§2c).
     * `undoName`: the text key Undo and Redo of the step say (`editor.page.undo.replaceAll`).
     */
    options: { markId?: string; undoName?: string } = {},
  ): boolean {
    const session = sessions.get(docId);
    const before = currentItem(docId);
    if (!session || !before) return false;
    const next = edit(before);
    if (!next) return false;
    const base = pageTr(docId);
    if (!base) {
      // A page that was never shown has no history to put a step in.
      session.item = next;
      syncAttrs(docId, next);
      refresh(docId);
      store.getState().update(docId, () => undefined, changeKey);
      return true;
    }
    const pmNext = initialDoc(next);
    // What the item is after the step: `next` as the page writes it. The patch is made against
    // that, so its undo finds again what it put in (the writing orders declarations and rules).
    const written = writeItem(next, pmNext);
    const bodyChanged = itemToXml(writeItem(next, base.doc)) !== itemToXml(written);
    const hunks = partsPatch(before, written);
    if (!bodyChanged && hunks.length === 0) return editItem(docId, () => next, changeKey, options);
    // The base keeps the old parts and attributes: the step in the transaction brings the new ones,
    // and takes them away again on undo. It is one step, in the one history of the item, whether or
    // not the page is shown: Ctrl+Z takes back the fix, not what was typed before.
    session.item = before;
    session.editor?.setBaseItem(before);
    const tr = closeHistory(base);
    if (bodyChanged) replaceDiff(tr, pmNext);
    if (hunks.length > 0) tr.step(new ItemPartsStep(hunks));
    if (options.markId !== undefined) tr.step(new JournalMarkStep(options.markId));
    if (options.undoName !== undefined) tr.step(new UndoNameStep(options.undoName));
    dispatchPage(docId, tr);
    refresh(docId);
    store.getState().update(docId, () => undefined, changeKey);
    return true;
  }
  // ---- 4 scoring points ---- a question's scoring changed from the Points sheet (ADR 0034)
  /** Gives question `rid` this editor state; returns the state it had, or null when not there. */
  function setQuestionState(docId: string, rid: string, next: QuestionState): QuestionState | null {
    ensureState(docId);
    const session = sessions.get(docId);
    const pm = session?.editor?.view.state ?? session?.state;
    if (!session || !pm) return null;
    const before = questionStateOf(pm.doc, rid);
    const made = questionStateTr(pm, rid, next);
    if (!made || before === null) return null;
    const tr = closeHistory(made);
    if (session.editor) session.editor.view.dispatch(tr);
    else session.state = pm.apply(tr);
    return before;
  }
  /** The editor state of question `rid` as the page has it now; null when it is not there. */
  function questionState(docId: string, rid: string): QuestionState | null {
    ensureState(docId);
    const session = sessions.get(docId);
    const pm = session?.editor?.view.state ?? session?.state;
    return pm ? questionStateOf(pm.doc, rid) : null;
  }
  /**
   * Changes the editor state of a question (`scoring`, `points`, `margin`), the same state its
   * Properties set; the scoring follows when the item is written. One step of the scoring view.
   */
  function editQuestion(
    docId: string,
    rid: string,
    change: QuestionState,
    changeKey: string,
  ): boolean {
    const before = currentItem(docId);
    const old = questionState(docId, rid);
    if (!before || old === null) return false;
    if (setQuestionState(docId, rid, { ...old, ...change }) === null) return false;
    // The change of state is a step of the page, in the one history of the item.
    refresh(docId);
    store.getState().update(docId, () => undefined, changeKey);
    return true;
  }
  /**
   * Changes the declarations from the scoring view (points per answer, scoring.md section 3) and
   * writes the scoring again as saving would after that change: a new mapping gets its rule (ADR
   * 0029). `change` gets a copy of the item root and says whether it changed anything. One step.
   */
  function editDeclarations(
    docId: string,
    change: (root: XmlElement) => boolean,
    changeKey: string,
  ): boolean {
    const session = sessions.get(docId);
    const pm = session?.editor?.view.state.doc ?? session?.state?.doc ?? null;
    if (!pm) return false;
    return editItem(
      docId,
      (item) => {
        const next = structuredClone(item);
        return change(next.root) ? rescoreItem(next, item, pm) : null;
      },
      changeKey,
    );
  }
  /** The item as "Back to standard" would write it, without changing anything. */
  function standardScoring(docId: string): ItemDocument | null {
    const session = sessions.get(docId);
    const pm = session?.editor?.view.state.doc ?? session?.state?.doc ?? null;
    const item = currentItem(docId);
    return pm && item ? standardScoringOf(item, pm) : null;
  }
  /** "Back to standard" (ADR 0034): the scoring is written again from the questions, one step. */
  function restoreStandardScoring(docId: string, changeKey: string): boolean {
    const session = sessions.get(docId);
    const pm = session?.editor?.view.state.doc ?? session?.state?.doc ?? null;
    if (!pm) return false;
    return editItem(docId, (item) => standardScoringOf(item, pm), changeKey);
  }
  function stepItem(docId: string, direction: 'undo' | 'redo'): boolean {
    const session = sessions.get(docId);
    // The page keeps its state, and its history, while the scoring view is shown: the one history
    // of the item.
    const pmState = session?.editor?.view.state ?? session?.state;
    if (session && pmState) {
      const run = direction === 'undo' ? undo : redo;
      const made: Transaction[] = [];
      run(pmState, (tr) => {
        made.push(tr);
      });
      for (const tr of made) dispatchPage(docId, tr);
      if (made.length > 0)
        store
          .getState()
          .update(docId, () => undefined, `scoring-${direction}-${String(Date.now())}`);
      return made.length > 0;
    }
    return false;
  }
  const canStepItem = (docId: string, direction: 'undo' | 'redo'): boolean => {
    const session = sessions.get(docId);
    const state = session?.editor?.view.state ?? session?.state;
    if (state) return (direction === 'undo' ? undoDepth(state) : redoDepth(state)) > 0;
    return false;
  };

  // ---- 3c pci ----
  /**
   * What Save would change in a file that has a custom question, against the file as it was opened
   * or last saved (overige.md 6.3). `null` when there is nothing to compare or no PCI is involved.
   */
  function pciDiff(docId: string): (PciSaveDiff & { layoutDiffers: boolean }) | null {
    const session = sessions.get(docId);
    const item = currentItem(docId);
    if (!session?.baseline || !item) return null;
    if (!hasPci(item) && !hasPci(session.baseline.item)) return null;
    const diff = pciSaveDiff(session.baseline, { text: itemToXml(item), item });
    return { ...diff, layoutDiffers: session.baseline.layoutDiffers };
  }

  /** After a successful save the file as written is the new base of the comparison. */
  function markSaved(docId: string): void {
    const session = sessions.get(docId);
    const item = currentItem(docId);
    if (session && item && session.baseline)
      session.baseline = { text: itemToXml(item), item, layoutDiffers: false };
    // What is typed after a save is a new step: otherwise it joins the step that was saved, and the
    // tab and the status bar stay "saved" while the text has changed.
    if (session?.editor) session.editor.view.dispatch(closeHistory(session.editor.view.state.tr));
    else if (session?.state) session.state = session.state.apply(closeHistory(session.state.tr));
  }

  function closeDialog(docId: string): void {
    store.getState().update(docId, (d) => {
      d.page.dialog = null;
    });
  }

  /** The parts of the page that the QTI 2.x import could not convert (ADR 0063). */
  function importMarkers(docId: string): ReturnType<typeof findImportMarkers> {
    const session = sessions.get(docId);
    const pmDoc = session?.editor?.view.state.doc ?? session?.state?.doc;
    return pmDoc ? findImportMarkers(pmDoc) : [];
  }

  /** Takes a part of the page away (the marker of the QTI 2.x import): one step of the history. */
  function removeNodeAt(docId: string, pos: number): boolean {
    const tr = pageTr(docId);
    const node = tr?.doc.nodeAt(pos);
    if (!tr || !node) return false;
    dispatchPage(docId, tr.delete(pos, pos + node.nodeSize).scrollIntoView());
    return true;
  }

  /** Whether the next Undo or Redo of the item is about typing (the label "Undo Typing"). */
  function typingStep(docId: string, direction: 'undo' | 'redo'): boolean {
    const session = sessions.get(docId);
    const state = session?.editor?.view.state ?? session?.state;
    return state ? stepIsTyping(state, direction) : false;
  }

  return {
    register,
    has,
    importMarkers,
    removeNodeAt,
    currentItem,
    newInvalid,
    editItem,
    setAttrs,
    editQuestion, // ---- 4 scoring points ----
    editDeclarations, // ---- 4 scoring points per answer ----
    questionState, // ---- 4 scoring points ----
    replaceItem,
    historyMark, // ---- ADR 0062 §2d ----
    takesPackageChange,
    markStep, // ---- ADR 0062 §2c ----
    xmlBaseline,
    xmlTarget,
    restoreStandardScoring,
    standardScoring,
    stepItem,
    canStepItem,
    typingStep,
    rebase,
    pciDiff,
    markSaved,
    refresh,
    holdExportGate,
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
      /** The menu of a page that is not the one of the document (a shared text, a pop-up). */
      open: setMenu,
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
