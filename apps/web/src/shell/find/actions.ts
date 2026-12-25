import { findMarks, type PageEditor, type PageFindMatch } from '@qti3-editor/editor';
import { findInDocument, replaceMatches, type cp, type ItemDocument } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { CONTROLS } from '../controls';
import { editorT } from '../editorTexts';
import { focusSoon } from '../focus';
import type { PackageEditHost } from '../package/applyEdit';
import type { PackageEdit } from '../package/editApi';
import type { Doc, ShellStore } from '../store';
import {
  countable,
  NO_FIND,
  optionsOf,
  placeOf,
  type FindScope,
  type FindState,
  type PackageHit,
} from './model';
import { packageAsTabsHaveIt, replaceInPackage, searchPackage } from './package';
import { structureHits, type StructureHits } from './structureRows';

interface FindDeps {
  store: ShellStore;
  doc: () => Doc | null;
  editor: (docId: string) => PageEditor | null;
  /** The item of a document as it is now, also while its page is not shown. */
  item: (docId: string) => ItemDocument | null;
  replaceItem: (
    docId: string,
    edit: (item: ItemDocument) => ItemDocument | null,
    changeKey: string,
    /** What Undo and Redo of the step say (`editor.page.undo.replaceAll`). */
    undoName?: string,
  ) => boolean;
  announce: (text: string) => void;
  focusDocument: () => void;
  /** The open package, or null without one. */
  packageHost: () => PackageEditHost | null;
  /** One step of the package (ADR 0062 §2d: a question open in a tab takes part). */
  packageEdit: PackageEdit;
  /** What the package said about the last edit it refused (a tab that cannot take it), or ''. */
  packageNote: () => string;
  /** Opens the document at `path` of the open package, or brings its tab in front. */
  openPath: (path: string) => void;
  showPackagePanel: () => void;
  /** The history of the page of `docId` as it stands: another object after every step there. */
  pageMark: (docId: string) => object | null;
  /** One undo of the page of `docId`, without moving the focus. */
  undoPage: (docId: string) => boolean;
  /** The last step of the package, or null. */
  packageTop: () => object | null;
  /** Takes the last step of the package back (ADR 0062); it says what it did. */
  undoPackage: () => boolean;
}

interface Found {
  docId: string;
  /** The page; null in the Structure view, which has no page to mark. */
  editor: PageEditor | null;
  item: ItemDocument;
  matches: PageFindMatch[];
}

/**
 * Find and Replace (docs/ontwerpen/find-replace; model: ADR 0061). The model finds and replaces;
 * this keeps the bar, the marks on the page and what is said in step. In one question nothing is
 * kept between calls but the state of the bar: every action finds again in the page as it is now.
 * In the whole package the results are kept in the state and searched again when the package or a
 * tab changed.
 */
export function createFindActions(deps: FindDeps) {
  const { store } = deps;
  const find = (): FindState => store.getState().find;
  const set = (partial: Partial<FindState>): void => {
    store.getState().set({ find: { ...find(), ...partial } });
  };
  let marked = '';
  let wantReveal = false;
  /**
   * The step Replace made last, while it is still the last thing that happened: Ctrl+Z in the bar
   * or in the list of results takes it back, as in Word, without going to the page first.
   */
  let last:
    | { where: 'page'; docId: string; mark: object | null; all: boolean }
    | { where: 'package'; step: object; all: boolean }
    | null = null;

  // ---- the whole package ----
  let parsed: { data: object; tabs: string; pkg: cp.QtiPackage } | null = null;
  let searched = '';

  /** The package with the open questions as their tabs have them; parsed once per change. */
  function packageNow(): cp.QtiPackage | null {
    const host = deps.packageHost();
    const data = host?.packageData() ?? null;
    if (!host || !data) return null;
    const docs = store.getState().docs;
    const tabs = docs
      .map((d) => `${d.id}:${String(d.edits)}:${String(d.changes)}:${d.view}`)
      .join('|');
    if (parsed?.data !== data || parsed.tabs !== tabs)
      parsed = (() => {
        const pkg = packageAsTabsHaveIt(host, docs);
        return pkg ? { data, tabs, pkg } : null;
      })();
    return parsed?.pkg ?? null;
  }

  /** The results in the package, searched again when something changed since the last time. */
  function packageHits(): readonly PackageHit[] {
    const f = find();
    const pkg = packageNow();
    if (!pkg) return [];
    const key = `${parsed?.tabs ?? ''}#${f.query}#${String(f.matchCase)}#${String(f.wholeWord)}`;
    if (key === searched && f.pkg && parsed) return f.pkg;
    searched = key;
    const hits = searchPackage(pkg, f.query, optionsOf(f));
    set({ pkg: hits, pkgAt: hits.length === 0 ? 0 : Math.min(f.pkgAt, hits.length - 1) });
    return hits;
  }

  const inPackage = (): boolean => find().scope === 'package';
  const pathOf = (docId: string): string | null => {
    const host = deps.packageHost();
    return host?.inOpenPackage(docId) ? host.pathOfDoc(docId) : null;
  };

  /** The results in the page of the active document, or null when it shows no page. */
  function results(): Found | null {
    const doc = deps.doc();
    if (doc?.view === 'structure') {
      // No page to read: the model of the item gives the results, in the order of the model.
      const item = deps.item(doc.id);
      if (!item) return null;
      const matches = findInDocument(item, find().query, optionsOf(find())).matches.map(
        (match) => ({
          match,
          pos: null,
          from: null,
          to: null,
        }),
      );
      return {
        docId: doc.id,
        editor: null,
        item,
        matches: inPackage() ? matches : countable(matches),
      };
    }
    const editor = doc && doc.view === 'page' ? deps.editor(doc.id) : null;
    if (!doc || !editor) return null;
    const found = editor.find(find().query, optionsOf(find()));
    return {
      docId: doc.id,
      editor,
      item: found.item,
      matches: inPackage() ? found.matches : countable(found.matches),
    };
  }

  const placeText = (m: PageFindMatch | PackageHit): string =>
    // In one question the title is a field of Properties, not a line of the page (K8).
    !inPackage() && m.match.part === 'title'
      ? editorT('find.place.titleHere')
      : editorT(`find.place.${placeOf(m.match)}`);

  /** What was found is said when the typing stops, not per letter; anything said sooner wins. */
  let whenTypingStops: number | undefined;
  /** When Replace, Replace all or an undo last spoke; what the typing says after never covers it. */
  let actionSaidAt = -Infinity;
  const ACTION_HOLD_MS = 4000;
  /** The result of an action (Replace, Undo): said, and kept in the bar until the next action. */
  function sayAction(text: string): void {
    actionSaidAt = performance.now();
    say(text);
  }

  function say(text: string): void {
    window.clearTimeout(whenTypingStops);
    set({ said: text });
    if (text !== '') deps.announce(text);
  }

  /** What Find says about the current result. */
  function describe(found: Found | null, at: number, lead = ''): string {
    const { query } = find();
    if (query === '') return '';
    if (inPackage()) {
      const hits = packageHits();
      const hit = hits[find().pkgAt];
      if (!hit) return editorT('find.said.noneInPackage', { query });
      return (
        lead +
        editorT('find.said.atIn', {
          n: find().pkgAt + 1,
          count: hits.length,
          place: placeText(hit),
          title: hit.title,
        })
      );
    }
    if (!found) return '';
    const m = found.matches[at];
    if (!m) return editorT('find.said.none', { query });
    return (
      lead +
      editorT('find.said.at', { n: at + 1, count: found.matches.length, place: placeText(m) })
    );
  }

  /** Which result of the page is the current one. */
  function currentOnPage(found: Found): number {
    if (!inPackage())
      return found.matches.length === 0 ? 0 : Math.min(find().at, found.matches.length - 1);
    const hit = packageHits()[find().pkgAt];
    if (!hit || pathOf(found.docId) !== hit.path) return -1;
    return found.matches.findIndex((m) => m.match.index === hit.ordinal);
  }

  /**
   * Brings the page in step with the bar: the marks, and the current result in view. A result in
   * Properties or in an answer selects its object, so Properties shows it; the focus stays put.
   */
  function sync(reveal = false): Found | null {
    const found = results();
    const f = find();
    if (!found || !f.open) return found;
    const at = currentOnPage(found);
    if (!inPackage() && at !== f.at) set({ at });
    const marks = findMarks(found.matches, at);
    const key = `${found.docId}|${JSON.stringify(marks)}`;
    if (key !== marked) {
      marked = key;
      found.editor?.setFindMarks(marks);
    }
    const m = found.matches[at];
    if (reveal && m) wantReveal = false;
    // Structure: the current result selects its row (rationale §4).
    if (reveal && m && !found.editor) {
      const row = structureHits(found.item, [m.match], 0).current;
      if (row !== null) selectRow(found.docId, row);
    }
    if (reveal && m && found.editor && m.pos !== null) {
      const { view } = found.editor;
      if (m.from === null) {
        const node = view.state.doc.nodeAt(m.pos);
        if (node && NodeSelection.isSelectable(node))
          view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, m.pos)));
      }
      found.editor.reveal(m.from ?? m.pos);
    }
    return found;
  }

  function selectRow(docId: string, row: string): void {
    store.getState().update(docId, (d) => {
      d.selection = { kind: 'structure', node: row.split('/')[0] ?? row };
    });
  }

  /** Which rows of the Structure view hold results, for the rows to mark; null with no results. */
  function structure(): StructureHits | null {
    const f = find();
    if (!f.open || f.query === '') return null;
    const found = results();
    if (!found || found.editor) return null;
    return structureHits(
      found.item,
      found.matches.map((m) => m.match),
      currentOnPage(found),
    );
  }

  function clearMarks(): void {
    const doc = deps.doc();
    marked = '';
    if (doc) deps.editor(doc.id)?.setFindMarks(null);
  }

  /** Brings the document of a result of the package in front, on its page. */
  function goTo(hit: PackageHit): void {
    const doc = deps.doc();
    if (!doc || pathOf(doc.id) !== hit.path || (doc.view !== 'page' && doc.view !== 'structure'))
      deps.openPath(hit.path);
    wantReveal = true;
    sync(true);
  }

  /**
   * Edit › Find…, Replace… and Find in the whole package…: opens the bar with the selected words,
   * focus in the field.
   */
  function open(replace: boolean, scope?: FindScope): void {
    const doc = deps.doc();
    const editor = doc && doc.view === 'page' ? deps.editor(doc.id) : null;
    const f = find();
    const next: FindScope = scope ?? (f.open ? f.scope : 'item');
    if (
      next === 'package' ? !deps.packageHost()?.packageData() : !editor && doc?.view !== 'structure'
    ) {
      deps.announce(editorT(next === 'package' ? 'find.said.noPackage' : 'find.said.notHere'));
      return;
    }
    const state = editor?.view.state;
    const picked =
      !state || state.selection.empty
        ? ''
        : state.doc.textBetween(state.selection.from, state.selection.to, '\n').trim();
    const query = picked !== '' && !picked.includes('\n') ? picked : f.query;
    set({
      open: true,
      replaceOpen: replace || (f.open && f.replaceOpen),
      query,
      at: query === f.query ? f.at : 0,
      pkgAt: query === f.query && next === f.scope ? f.pkgAt : 0,
      scope: next,
      focus: f.focus + 1,
    });
    if (next === 'package') deps.showPackagePanel();
    const found = sync(true);
    say(describe(found, find().at));
  }

  /** Esc: the bar goes, the marks go, and the page has the focus with the last result selected. */
  function close(): void {
    const found = find().open ? results() : null;
    const m = found ? found.matches[currentOnPage(found)] : undefined;
    clearMarks();
    window.clearTimeout(whenTypingStops);
    set({ open: false, said: '', confirm: false });
    if (found?.editor && m && m.from !== null && m.to !== null) {
      const { view } = found.editor;
      const { from, to } = m;
      const select = (): void => {
        if (to <= view.state.doc.content.size)
          view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, to)));
      };
      select();
      // WebKit puts a caret in the page a moment after the focus came back, and the editor takes
      // that caret over the selection. While nothing has changed, the result is selected again.
      const doc = view.state.doc;
      for (const wait of [0, 100, 300]) {
        window.setTimeout(() => {
          if (view.state.doc === doc && view.state.selection.empty && view.hasFocus()) select();
        }, wait);
      }
    }
    deps.focusDocument();
  }

  /** The words, an option or where to look changed: start at the first result again. */
  function change(
    partial: Partial<Pick<FindState, 'query' | 'matchCase' | 'wholeWord' | 'scope'>>,
  ): void {
    if (partial.scope === 'package' && !deps.packageHost()?.packageData()) {
      say(editorT('find.said.noPackage'));
      return;
    }
    actionSaidAt = -Infinity;
    set({ ...partial, at: 0, pkgAt: 0, replacedAll: false });
    // Typing in the field is something that happened: Ctrl+Z there is the field's own again.
    last = null;
    if (partial.scope === 'package') deps.showPackagePanel();
    sync(true);
    window.clearTimeout(whenTypingStops);
    whenTypingStops = window.setTimeout(() => {
      if (find().open && performance.now() - actionSaidAt > ACTION_HOLD_MS)
        say(describe(results(), find().at));
    }, 500);
  }

  /** F3 and Ctrl+Shift+G, also with the bar closed: on with the words of the last search. */
  function step(by: 1 | -1): void {
    if (!find().open) {
      open(false);
      if (find().query === '' || !find().open) return;
    }
    if (inPackage()) {
      const hits = packageHits();
      if (hits.length === 0) {
        say(describe(null, 0));
        return;
      }
      const raw = find().pkgAt + by;
      choose((raw + hits.length) % hits.length, raw >= hits.length ? 1 : raw < 0 ? -1 : 0);
      return;
    }
    const found = results();
    if (!found) {
      deps.announce(editorT('find.said.notHere'));
      return;
    }
    const count = found.matches.length;
    if (count === 0) {
      say(describe(found, 0));
      return;
    }
    const raw = find().at + by;
    const at = (raw + count) % count;
    set({ at });
    sync(true);
    say(describe(found, at, wrapText(raw >= count ? 1 : raw < 0 ? -1 : 0)));
    showInProperties(found.matches[at]);
  }

  /**
   * A result that lives in a field of Properties (the title, a picture's description, a tooltip):
   * on a step the field opens there, gets the focus and shows the result selected (K9). Typing in
   * the bar does not come here, so the focus stays in the bar while you type.
   */
  function showInProperties(m: PageFindMatch | undefined): void {
    if (!m || m.match.kind === 'readonly') return;
    // In the package the title is a line of the list of results, not a field (see placeText).
    if (inPackage() && m.match.part === 'title') return;
    const attribute = m.match.attribute;
    const ids =
      m.match.part === 'title'
        ? ['item.title']
        : attribute === undefined
          ? []
          : Object.entries(CONTROLS)
              .filter(([, info]) => info.xsdPath.endsWith(`/@${attribute}`))
              .map(([id]) => id);
    if (ids.length === 0) return;
    const { start, end } = m.match;
    // The description of a picture and the name for screen readers are on the Accessibility tab,
    // the title of the question on the Item tab, the rest where the selected object shows it.
    const tab =
      m.match.part === 'title'
        ? 'item'
        : attribute === 'alt' || attribute === 'aria-label'
          ? 'accessibility'
          : null;
    if (tab) store.getState().set({ propsTab: tab });
    store.getState().setPanel('properties', true);
    focusSoon(
      () => {
        for (const id of ids) {
          const el = document.querySelector<HTMLElement>(`[data-control-id="${CSS.escape(id)}"]`);
          if (
            (el instanceof HTMLInputElement && el.type === 'text') ||
            el instanceof HTMLTextAreaElement
          ) {
            // The result stays selected in the field: the author sees which words were found.
            if (end.offset <= el.value.length) el.setSelectionRange(start.offset, end.offset);
            return el;
          }
        }
        return null;
      },
      () => false,
    );
  }

  const wrapText = (wrapped: 1 | 0 | -1): string =>
    wrapped === 1 ? editorT('find.said.first') : wrapped === -1 ? editorT('find.said.last') : '';

  /** Makes result `n` of the package the current one and shows it in its document. */
  function choose(n: number, wrapped: 1 | 0 | -1 = 0, lead = ''): void {
    const hit = packageHits()[n];
    if (!hit) return;
    set({ pkgAt: n });
    goTo(hit);
    say(describe(null, 0, lead + wrapText(wrapped)));
    showInProperties(results()?.matches.find((m) => m.match.index === hit.ordinal));
  }

  /** With an empty Replace with, what was found is deleted: the bar says that, not "replaced". */
  const emptied = (): boolean => find().replacement === '';
  const oneDone = () => editorT(emptied() ? 'find.said.deleted' : 'find.said.replaced');
  const lastDone = () => editorT(emptied() ? 'find.said.deletedLast' : 'find.said.replacedLast');

  /** Replace the current result, or all of them: one step, one Ctrl+Z. */
  function replace(all: boolean): void {
    const f = find();
    if (inPackage()) {
      const hits = packageHits();
      const hit = hits[f.pkgAt];
      if (hits.length === 0 || !hit) return;
      if (all) {
        deps.showPackagePanel();
        set({ confirm: true });
        return;
      }
      const found = results();
      const onPage = found?.matches.find((m) => m.match.index === hit.ordinal);
      // In the question in front: a step of its page, as in one question.
      if (found && onPage && pathOf(found.docId) === hit.path) {
        if (replaceOnPage(found, [onPage], 'find.replace') === null) return;
      } else {
        const done = runInPackage(new Set([hit.path]), {
          path: hit.path,
          ordinal: hit.ordinal,
        });
        if (!done) return;
        if (done.replaced === 0) {
          sayAction(editorT(done.kept > 0 ? 'find.said.notReplaced' : 'find.said.refused'));
          return;
        }
      }
      const after = packageHits();
      if (after.length === 0) {
        sayAction(lastDone());
        keepFocus();
        return;
      }
      actionSaidAt = performance.now();
      choose(Math.min(find().pkgAt, after.length - 1), 0, oneDone());
      return;
    }
    const found = results();
    if (!found || found.matches.length === 0) return;
    const current = found.matches[f.at];
    const targets = all ? found.matches : current ? [current] : [];
    const done = replaceOnPage(found, targets, all ? 'find.replaceAll' : 'find.replace');
    if (!done) return;
    const after = sync(true);
    if (all) {
      sayAction(
        editorT(emptied() ? 'find.said.deletedAll' : 'find.said.replacedAll', {
          count: done.replaced,
        }) + (done.kept > 0 ? editorT('find.said.skipped', { count: done.kept }) : ''),
      );
      keepFocus();
      return;
    }
    sayAction(
      after && after.matches.length > 0 ? describe(after, find().at, oneDone()) : lastDone(),
    );
    keepFocus();
  }

  /** Replaces `targets` in the page of `found` as one step; says why when nothing was replaced. */
  function replaceOnPage(
    found: Found,
    targets: readonly PageFindMatch[],
    key: string,
  ): { replaced: number; kept: number } | null {
    const f = find();
    const done = replaceMatches(
      found.item,
      targets.map((m) => m.match),
      f.replacement,
      f.query,
      optionsOf(f),
    );
    const kept = done.skipped.filter((s) => s.reason === 'not-replaceable').length;
    if (done.replaced === 0) {
      sayAction(editorT(kept > 0 ? 'find.said.notReplaced' : 'find.said.refused'));
      return null;
    }
    deps.replaceItem(
      found.docId,
      () => done.doc,
      key,
      key === 'find.replaceAll' ? 'editor.page.undo.replaceAll' : 'editor.page.undo.replace',
    );
    last = {
      where: 'page',
      docId: found.docId,
      mark: deps.pageMark(found.docId),
      all: key === 'find.replaceAll',
    };
    marked = '';
    return { replaced: done.replaced, kept };
  }

  /** One step of the package; null when the package refused it (it said why itself). */
  function runInPackage(
    paths: ReadonlySet<string>,
    only?: { path: string; ordinal: number },
  ): { replaced: number; documents: number; kept: number } | null {
    const f = find();
    let done = { replaced: 0, documents: 0, kept: 0 };
    const changed = deps.packageEdit(
      (pkg) => {
        done = replaceInPackage(pkg, paths, f.query, f.replacement, optionsOf(f), only);
      },
      only ? 'find.replace' : 'find.replaceAll',
    );
    marked = '';
    searched = '';
    if (!changed && done.replaced > 0) {
      // The package refused (a document open in a tab that cannot take it): the bar says which,
      // and why, in words that stay (the status region has said it already).
      set({ said: deps.packageNote() || editorT('find.said.refused') });
      return null;
    }
    const step = changed ? deps.packageTop() : null;
    last = step ? { where: 'package', step, all: !only } : null;
    return done;
  }

  /** The confirmation of Replace all in the package: the documents the author left ticked. */
  function confirmReplaceAll(paths: ReadonlySet<string> | null): void {
    set({ confirm: false });
    if (!paths || paths.size === 0) return;
    const done = runInPackage(paths);
    if (!done) return;
    if (done.replaced === 0) {
      sayAction(editorT(done.kept > 0 ? 'find.said.notReplaced' : 'find.said.refused'));
      return;
    }
    packageHits();
    sync();
    sayAction(
      editorT(emptied() ? 'find.said.deletedInPackage' : 'find.said.replacedInPackage', {
        count: done.replaced,
        docs: done.documents,
      }) + (done.kept > 0 ? editorT('find.said.skipped', { count: done.kept }) : ''),
    );
    keepFocus();
  }

  /**
   * Ctrl+Z in the bar or in the list: takes the last Replace back when nothing happened since.
   * False when there is no such step; the key then keeps its own meaning (undo in a text field).
   */
  function undoLast(): boolean {
    const step = last;
    if (!step) return false;
    last = null;
    const still =
      step.where === 'package'
        ? deps.packageTop() === step.step
        : step.mark !== null && deps.pageMark(step.docId) === step.mark;
    if (!still) return false;
    const done = step.where === 'package' ? deps.undoPackage() : deps.undoPage(step.docId);
    marked = '';
    searched = '';
    if (!done) return true;
    if (inPackage()) packageHits();
    sync(true);
    sayAction(editorT(step.all ? 'find.said.undoneAll' : 'find.said.undone'));
    return true;
  }

  /**
   * Replace took the last result away: its button is off now, and a focus on an off button falls
   * to the page body. The focus goes to the field of the bar instead (H3).
   */
  function keepFocus(): void {
    const left = inPackage() ? packageHits().length : (results()?.matches.length ?? 0);
    set({ replacedAll: left === 0 });
    if (left === 0) set({ focus: find().focus + 1 });
  }

  /** The document, the view or the package changed under the bar. */
  /** The document the bar last looked at, for what it said there. */
  let seen: string | null = null;

  function follow(): void {
    if (!find().open) return;
    if (inPackage()) packageHits();
    const doc = deps.doc();
    // In one question the message is about that question only (in the package it is not).
    if (doc && seen !== null && doc.id !== seen && !inPackage()) set({ said: '', confirm: false });
    seen = doc?.id ?? null;
    if (!doc || (doc.view !== 'page' && doc.view !== 'structure')) {
      marked = '';
      return;
    }
    sync(wantReveal);
  }

  function reset(): void {
    clearMarks();
    searched = '';
    set({ ...NO_FIND });
  }

  return {
    open,
    close,
    change,
    step,
    choose,
    replace,
    confirmReplaceAll,
    confirming: (): boolean => find().confirm,
    undoLast,
    /** The text to replace with changed. */
    setReplacement: (replacement: string): void => {
      last = null;
      set({ replacement });
    },
    follow,
    results,
    structure,
    packageHits,
    set,
    reset,
  };
}

export type FindActions = ReturnType<typeof createFindActions>;
