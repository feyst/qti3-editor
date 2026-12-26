import { createFindActions } from './find/actions';
import {
  createPackageData,
  PlatformError,
  textFile,
  type OpenedPackage,
  type PackageData,
  type PackageFormat,
  type Platform,
  type RecoverySummary,
  type RecoveryTabs,
  type XmlDraftEntry,
  type SaveOutcome,
  type SaveTextRequest,
  type StorageDocument,
} from '@qti3-editor/platform';
import {
  followAllTitles as followAllTitlesIn,
  followTitle as followTitleIn,
} from './package/followTitle';
import {
  cp,
  getAttribute,
  parseDocument,
  validation,
  type ItemDocument,
} from '@qti3-editor/qti-model';
import { testOutline, openChipAt } from '@qti3-editor/editor';
import type { CommandSearchHandle, MenuBarHandle, ShellServices } from '@qti3-editor/ui';
import type { RefObject } from 'react';
import type { ShellEnvironment } from './env';
import { docPanel, focusSoon, openedControlEl } from './focus';
import {
  exportBlockers,
  firstTemplateUse,
  setMediaResolver,
  setPackageContext,
  type CommandResult,
  type KnownModule,
  type PageCommandId,
} from '@qti3-editor/editor';
import { redo, undo } from '@tiptap/pm/history';
import { flowPlane } from './flowPlane';
import { useScoringStore } from './scoring/state';
import { useRevision } from './scoring/useScoring';
// ---- 8 test ----
import { useTestStore } from './test/state';
import { stepTest } from './test/testFiles';
import {
  createNewTest,
  isTestTab,
  selectSectionRef,
  registerTest,
  testFileOf,
  tryReadTest,
  TEST_FILE,
} from './test/testDocs';
// ---- 10 package ----
import { packageNeedsLook } from './package/autoOpen';
import { resetPackageList, stepPackage, type PackageHistoryHost } from './package/history';
import {
  PACKAGE_TAB_ID,
  packageChangeKey,
  usePackageStore,
  type OpenDocChange,
} from './package/state';
import { deliveryBlockers } from './package/exportDelivery';
import { buildArrivalReport } from './package/report';
import { stepPackageProblem } from './package/stepProblem';
import { pk as packageT } from './package/texts';
import { packageEditOf, type PackageEditHost } from './package/applyEdit';
import { pasteQuestions } from './package/paste';
// ---- 9 shared ----
import { SHARED_SHEET_ID, resetSheet } from './shared/sheetDocs';
import { useSheetStore } from './shared/state';
import { st as sharedT } from './shared/texts';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { GALLERY } from './gallery';
import {
  createMediaResolver,
  createMediaShelf,
  isMediaPath,
  packageDataWithMedia,
  useMediaStore,
} from './media';
import { ITEM_FILE, attrsFromItem, itemToXml, newItemDocument, tryParseItem } from './itemModel';
import { itemName } from './documentTitle';
import { identifierOf, slugOf } from './documentNames';
import { createPageHost } from './pageHost';
import { readBesideFiles, restoredBeside, type BesideFiles } from './besideFiles';
import { i18n } from '../i18n';
import { editorT } from './editorTexts';
import { useXmlDrafts } from './xml/draft';
import { applyXmlDraft, discardXmlDraft, hasXmlDraft } from './xml/draftApply';
import { revealInXml } from './xml/active';
import { flags } from './flags';
import { computeProblems, countBySeverity, severityKey, type Problem } from './problems';
import { indexPackage, type LineKind } from './package/lines';
import { attentionOf } from './package/attention';
import { countedPackageNow } from './package/counted';
import { packagePageScope } from './package/problemCounts';
import { prepareImport } from './import/prepare';
import { useImports } from './import/state';
import { ir } from './import/texts';
import { plainOf } from './import/report';
import { pendingWrites } from './shared/pendingWrites';
import { sharedReload } from './shared/sharedReload';
import type { QuestionKind } from './menus';
import { createUndoJournal, type FilesPatch } from './undoJournal';
import {
  activeDoc,
  emptyAttrs,
  START_ID,
  isPackageView,
  type Doc,
  type ItemAttributes,
  type PackageItemSummary,
  type PackageSummary,
  type ShellStore,
  type View,
} from './store';

export interface ControllerDeps {
  store: ShellStore;
  platform: Platform;
  env: ShellEnvironment;
  services: ShellServices;
  menubar: RefObject<MenuBarHandle | null>;
  searchBox: RefObject<CommandSearchHandle | null>;
  now?: () => number;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** How a recovery copy names the packing list and the package sheet among its tabs (schil.md §7). */
const PACKAGE_TAB_REF = '#package';
const SHEET_TAB_REF = '#sheet';
export const formatTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
export const downloadName = (name: string, date: Date) =>
  `${name} ${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}${pad(date.getMinutes())}.zip`;

/** "q1" from "items/q1.xml"; "Tide table" from "stimuli/tide-table.xml". */
function titleFromPath(path: string): string {
  const words = (path.slice(path.lastIndexOf('/') + 1).replace(/\.xml$/, '') || path).replaceAll(
    /[-_]+/g,
    ' ',
  );
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The folder in the tree: the path's folder without the usual top folder of its kind. */
function treeFolder(path: string): string {
  const folder = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
  return folder.replace(/^(?:items|stimuli|tests)(?:\/|$)/, '');
}

const ROOT_SUMMARY_KIND: Readonly<Record<string, PackageItemSummary['kind']>> = {
  'qti-assessment-item': 'item',
  'qti-assessment-stimulus': 'stimulus',
  'qti-assessment-test': 'test',
};

const SUMMARY_KIND: Partial<Record<LineKind, PackageItemSummary['kind']>> = {
  item: 'item',
  stimulus: 'stimulus',
  test: 'test',
};

/**
 * The documents of an opened package for the tree (ux P1-2), each with its title: items, shared texts and tests, sorted
 * by what the file is (its root element or its resource type, as the packing list does), not by
 * its folder. Other files (sections, label files, media) are not documents of the tree. In the
 * order of the files of the package.
 */
/** The identifier of the root element of a document, for the tree to tell an item's own folder from a folder of the teacher's. */
function rootIdentifier(bytes: Uint8Array): { identifier?: string } {
  const head = cp.bytesToText(bytes.subarray(0, 4000));
  const root = /<(?:qti-)?assess[\w-]*\b[^>]*>/i.exec(head);
  const id = root ? /\sidentifier\s*=\s*"([^"]*)"/.exec(root[0])?.[1] : undefined;
  return id ? { identifier: id } : {};
}

export function summarisePackage(
  opened: Pick<OpenedPackage, 'data'> & Partial<OpenedPackage>,
): PackageItemSummary[] {
  const pkg = cp.openPackageData(opened.data).opened?.package;
  const kinds = new Map<string, PackageItemSummary['kind']>();
  const titles = new Map<string, string>();
  if (pkg)
    for (const line of indexPackage(pkg).lines) {
      const kind = SUMMARY_KIND[line.kind];
      if (!kind) continue;
      kinds.set(line.path, kind);
      // The index falls back to the file name; the tree says "Untitled item" instead (rule 4).
      if (line.title !== line.name) titles.set(line.path, line.title);
    }
  // Without a readable manifest: what the root element of each XML file says.
  if (!pkg)
    for (const file of opened.data.files) {
      if (!file.path.endsWith('.xml')) continue;
      const root = /<(qti-assessment-(?:item|stimulus|test))\b[^>]*>/.exec(
        cp.bytesToText(file.bytes),
      );
      if (!root) continue;
      kinds.set(file.path, ROOT_SUMMARY_KIND[root[1] ?? ''] ?? 'item');
      const title = /\stitle\s*=\s*"([^"]*)"/.exec(root[0])?.[1];
      if (title) titles.set(file.path, title);
    }
  const items: PackageItemSummary[] = [];
  for (const file of opened.data.files) {
    const kind = kinds.get(file.path);
    if (!kind) continue;
    items.push({
      id: file.path,
      // A document is called by its title everywhere (woordenlijst, rule 4); a shared text or a
      // test without one by its file name, an item without one by its first line of text, else
      // "Untitled item" (documentTitle.ts, the same name as in the test outline).
      title:
        titles.get(file.path) ??
        (kind === 'item' ? untitledItemName(file.bytes) : titleFromPath(file.path)),
      folder: treeFolder(file.path),
      draft: false,
      ...rootIdentifier(file.bytes),
      kind,
    });
  }
  return items;
}

const UNTITLED_ITEM = 'Untitled item';

/** A question name as a file name: no characters a file system refuses, no cut-off dots, not too long. */
export function fileNameFrom(name: string): string {
  return name
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\p{Cc}/gu, '')
    .replace(/…/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 80)
    .trim();
}

/** The name of an item file without a title: its first line of text, else "Untitled item". */
function untitledItemName(bytes: Uint8Array): string {
  const item = tryParseItem(cp.bytesToText(bytes));
  return item ? itemName(item) : '';
}

/** The title on the root of a stimulus file, unescaped; null when it is not a stimulus. */
function stimulusTitle(xml: string): string | null {
  const root = /<qti-assessment-stimulus\b[^>]*>/.exec(xml)?.[0];
  if (!root) return null;
  const title = /\stitle\s*=\s*"([^"]*)"/.exec(root)?.[1] ?? '';
  return title
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

export const FLAG_SKIP_DOWNLOAD_EXPLAIN = 'skipDownloadExplain';

/** Everything the shell can do. Commands, buttons and dialogs all go through here. */
export function createController(deps: ControllerDeps) {
  const { store, platform, env, services } = deps;
  const state = () => store.getState();
  const doc = (): Doc | null => activeDoc(state());

  /** Says something through the app-wide status region (not on every key press). */
  function announce(text: string, delay = 0): void {
    const send = () => {
      state().set({ announcement: { text, n: state().announcement.n + 1 } });
    };
    if (delay > 0) window.setTimeout(send, delay);
    else send();
  }

  // ---- the page (ProseMirror) ----
  // ---- ADR 0062 §2c ---- the files of an action, tied to the step of its tab
  const journal = createUndoJournal();
  const page = createPageHost({
    store,
    journal,
    announce: (text) => {
      announce(text);
    },
    leave: (direction) => {
      if (direction === 1) services.regions.focusNext();
      else services.regions.focusPrevious();
    },
    // Opened from, or saved as, one .xml file: there is no package the author knows of.
    isLooseFile: () => state().pkg?.where.toLowerCase().endsWith('.xml') ?? false,
    besideMissing: (docId, path) => {
      const storage = storages.get(docId);
      return (storage && besides.get(storage)?.missing.has(path)) ?? false;
    },
    canOpenFolder: platform.storage.capabilities.openFolder,
    packageContext: (docId) => {
      if (!pkgData) return undefined;
      // The label of an item follows its title as Save writes it (ADR 0013): a title the author
      // is typing is not a difference between the item and its label (PKG-04). The index of a
      // package of hundreds of items is made once per state of the package and title.
      const title = state().docs.find((d) => d.id === docId)?.attrs.title;
      const key = `${docId}\n${title ?? ''}`;
      if (packageInfoOf?.data !== pkgData || packageInfoOf.key !== key) {
        const data = followTitle(pkgData, pathOfDoc(docId), title);
        const pkg = cp.openPackageData(data).opened?.package;
        packageInfoOf = { data: pkgData, key, info: pkg ? indexPackage(pkg).info : null };
      }
      return packageInfoOf.info
        ? {
            package: packageInfoOf.info,
            documentPath: docId,
            pending: new Set([...media.files(docId).keys(), ...besideOf(docId).keys()]),
          }
        : undefined;
    },
  });
  let packageInfoOf: {
    data: PackageData;
    key: string;
    info: validation.PackageInfo | null;
  } | null = null;
  let itemCounter = 0;

  // ---- focus ----
  /** The page of the active document, else the document region. */
  let focusingDocument = false;
  function focusDocument(): boolean {
    // `regions.enter('document')` calls this function again (it is the region's entry). Without
    // the guard a failed focus recursed until "Maximum call stack size exceeded".
    if (focusingDocument) {
      const region = document.querySelector<HTMLElement>('[data-region="document"]');
      region?.focus();
      return region !== null && document.activeElement === region;
    }
    focusingDocument = true;
    try {
      const current = doc();
      if (current?.view === 'page') {
        const editor = page.editor(current.id);
        if (editor) {
          editor.focus();
          if (editor.view.dom.contains(document.activeElement)) return true;
        }
      }
      if (current && current.view !== 'page' && services.cursor.restore(current.id)) return true;
      // ---- 9 shared ---- the page of a shared text
      if (current?.view === 'sharedText') {
        const text = docPanel()?.querySelector<HTMLElement>('[data-shared-text-view] .ProseMirror');
        text?.focus();
        if (text && document.activeElement === text) return true;
      }
      // ---- 9 shared ---- the active cell of the package sheet
      if (current?.view === 'shared') {
        const cell = docPanel()?.querySelector<HTMLElement>('[data-sheet-grid] td[tabindex="0"]');
        cell?.focus();
        if (cell && document.activeElement === cell) return true;
      }
      // ---- 10 package ---- the line with the focus, else the page itself
      if (current?.view === 'package') {
        const row =
          docPanel()?.querySelector<HTMLElement>('[data-package-list] [data-line][tabindex="0"]') ??
          docPanel()?.querySelector<HTMLElement>('#qe-pkg-h');
        row?.focus();
        if (row && document.activeElement === row) return true;
      }
      // ---- 8 test ---- the selected row of the outline
      if (current?.view === 'test') {
        const row = docPanel()?.querySelector<HTMLElement>('[data-test-row][tabindex="0"]');
        row?.focus();
        if (row && document.activeElement === row) return true;
      }
      return services.regions.enter('document');
    } finally {
      focusingDocument = false;
    }
  }

  /**
   * The first tile of Start gets the focus once Start is there, but only while the focus is still
   * where it was when Start opened (the tab, `body` or the panel itself): an author who has already
   * moved on, with a quick Tab or a click, keeps the focus where they put it.
   */
  function focusStartTile(): void {
    const start = document.activeElement;
    const untouched = (): boolean => {
      const active = document.activeElement;
      return (
        active === start ||
        active === null ||
        active === document.body ||
        active === docPanel() ||
        active.classList.contains('qe-start')
      );
    };
    focusSoon(
      () => (untouched() ? document.querySelector<HTMLElement>('[data-start-tile]') : null),
      () => untouched() && services.regions.enter('document'),
      30,
      () => !untouched(),
    );
  }

  /** Focus after the view changed: where each view puts the focus (schil.md section 2). */
  /** `fresh`: the tab was just made, so it starts at the top. */
  /**
   * Focuses `el` with the top of its view in sight: the list opens on its heading and its summary, not
   * scrolled to its first line, unless that line would be out of sight then (desktop walkthrough
   * 2026-12-25, L7; WCAG 2.4.11).
   */
  function atTop(el: HTMLElement | null): HTMLElement | null {
    if (!el) return null;
    const scroller = el.closest<HTMLElement>('.qe-doc');
    el.focus({ preventScroll: true });
    if (scroller && document.activeElement === el) {
      scroller.scrollTop = 0;
      // Out of sight from the top (a long report above the list): the line comes into view after all.
      if (el.getBoundingClientRect().bottom > scroller.getBoundingClientRect().bottom)
        el.scrollIntoView({ block: 'nearest' });
    }
    return el;
  }

  function focusView(view: View, docId: string, fresh = false): void {
    const fallback = () => focusDocument();
    if (view === 'page') {
      focusSoon(() => {
        const editor = page.editor(docId);
        if (!editor) return null;
        // A new object put the focus on its first control (the prompt of Start › Multiple
        // choice): keep it there, or the next key replaces the selected object (user test #2).
        const active = document.activeElement;
        if (
          active instanceof HTMLElement &&
          active !== editor.view.dom &&
          editor.view.dom.contains(active) &&
          active.closest('[data-qe-object]')
        )
          return active;
        editor.focus();
        return editor.view.dom;
      }, fallback);
    } else if (view === 'structure') {
      focusSoon(
        () =>
          docPanel()?.querySelector<HTMLElement>('[role="treeitem"][aria-selected="true"]') ??
          docPanel()?.querySelector<HTMLElement>('[role="treeitem"]') ??
          null,
        fallback,
      );
    } else if (view === 'xml') {
      focusSoon(
        () => docPanel()?.querySelector<HTMLElement>('[data-xml-editor] .cm-content') ?? null,
        fallback,
      );
    } else if (view === 'sharedText') {
      // ---- 9 shared ---- the page of the shared text
      focusSoon(
        () =>
          docPanel()?.querySelector<HTMLElement>('[data-shared-text-view] .ProseMirror') ?? null,
        fallback,
      );
    } else if (view === 'shared') {
      // ---- 9 shared ----
      focusSoon(
        () =>
          docPanel()?.querySelector<HTMLElement>('[data-sheet-grid] td[tabindex="0"]') ??
          docPanel()?.querySelector<HTMLElement>('[data-shared-sheet]') ??
          null,
        fallback,
      );
    } else if (view === 'package') {
      // ---- 10 package ----
      focusSoon(
        () =>
          // A converted package opens on its bar: a row of the list would scroll the bar away.
          (fresh ? docPanel()?.querySelector<HTMLElement>('[data-import-bar="package"]') : null) ??
          atTop(
            docPanel()?.querySelector<HTMLElement>(
              '[data-package-list] [data-line][tabindex="0"]',
            ) ??
              docPanel()?.querySelector<HTMLElement>(
                '[data-package-list] button, [data-package-list] [tabindex]',
              ) ??
              null,
          ),
        fallback,
      );
    } else if (view === 'test') {
      // ---- 8 test ----
      focusSoon(
        () => docPanel()?.querySelector<HTMLElement>('[data-test-row][tabindex="0"]') ?? null,
        fallback,
      );
    } else if (view === 'scoring') {
      focusSoon(
        () =>
          docPanel()?.querySelector<HTMLElement>('[data-scoring-tab][aria-selected="true"]') ??
          null,
        fallback,
      );
    } else {
      focusSoon(
        () => docPanel()?.querySelector<HTMLElement>('[data-back-to-editing]') ?? null,
        fallback,
      );
    }
  }

  // ---- documents ----
  /** The documents of items made (or recovered) while they are in no package. */
  const madeLoose = new Set<string>();
  const suggestedNameFor = (id: string) =>
    state()
      .docs.find((d) => d.id === id)
      ?.attrs.title.trim() || UNTITLED_ITEM;

  /** Puts a new, empty item in a new tab; it can start with a question. */
  function newItem(opts: { withChoice?: boolean; insert?: string; title?: string } = {}): string {
    const { title } = opts;
    // ADR 0057: the id is its path in a package, and follows from the title ("put-in-order-1.xml",
    // without a title "question.xml"), in an open package and before the first save alike.
    const inPackage = pkgStorage !== null && pkgData !== null;
    const stem = slugOf(title ?? '');
    const id = state().newItem({ id: freeDocPath(`${stem}.xml`) });
    if (!inPackage) madeLoose.add(id);
    if (title)
      state().update(id, (d) => {
        d.attrs.title = title;
      });
    itemCounter += 1;
    const attrs = state().docs.find((d) => d.id === id)?.attrs ?? emptyAttrs();
    // Start › Short answer (user test #19): the question of a gallery command, put in at once.
    const gallery = opts.insert === undefined ? undefined : GALLERY[opts.insert];
    page.register(
      id,
      newItemDocument(
        inPackage ? identifierOf(id.replace(/\.xml$/, '')) : `item-${String(itemCounter)}`,
        attrs,
      ),
      opts.withChoice
        ? { id: 'insert.choice' }
        : gallery
          ? { id: gallery.command, ...(gallery.args ? { args: gallery.args } : {}) }
          : null,
    );
    const item = page.currentItem(id);
    const joined =
      item !== null &&
      joinOpenPackage(
        id,
        (pkg) => cp.addItem(pkg, item, { path: id }),
        cp.textToBytes(itemToXml(item)),
      );
    if (!joined) attach(id, platform.storage.create(suggestedNameFor(id)));
    focusView('page', id);
    return id;
  }

  /**
   * New in this package, the question tiles of Start and File › New (toetsflow-walkthrough 13): a
   * new question of this kind, with the example
   * content that Insert › Question puts in, and a title from its kind ("Multiple choice 2", the
   * first number no other document of the package or tab has), never its file name.
   */
  function newQuestion(kind: QuestionKind): string {
    const label = i18n.t(`menu.insert.question.${kind}`);
    const taken = new Set([
      ...(state().pkg?.items ?? []).map((i) => i.title),
      ...state().docs.map((d) => d.attrs.title),
    ]);
    let n = 1;
    while (taken.has(`${label} ${String(n)}`)) n += 1;
    const title = `${label} ${String(n)}`;
    return kind === 'multipleChoice'
      ? newItem({ withChoice: true, title })
      : newItem({ insert: `insert.${kind}`, title });
  }

  // ---- A4.1 "Add to package…" ---- a question that is in no package is copied into one.
  /** A question of its own: a new one in no package, or one opened as a loose .xml. */
  function canAddToPackage(docId: string): boolean {
    const view = state().docs.find((d) => d.id === docId)?.view;
    if (view === undefined || view === 'test' || view === 'sharedText' || isPackageView(view))
      return false;
    const storage = storages.get(docId);
    if (!storage || !page.currentItem(docId)) return false;
    return isLooseItem(docId) || storage.format === 'xml';
  }
  /** The open packages the question of `docId` can go into, the one in front first. */
  function packageTargetsOf(docId: string): Array<{ storage: StorageDocument; name: string }> {
    const own = storages.get(docId);
    const open: Array<[StorageDocument, PackageData, string | undefined]> = [];
    if (pkgStorage && pkgData) open.push([pkgStorage, pkgData, state().pkg?.name]);
    for (const [storage, other] of stashed) open.push([storage, other.data, other.summary?.name]);
    return open
      .filter(
        ([storage, data]) =>
          storage !== own &&
          storage.format !== 'xml' &&
          data.files.some((f) => f.path === cp.MANIFEST_PATH),
      )
      .map(([storage, , name]) => ({ storage, name: name || storage.name }));
  }
  const packageTargets = (docId: string): Array<{ id: string; name: string }> =>
    packageTargetsOf(docId).map((t) => ({ id: t.storage.id, name: t.name }));

  /**
   * Copies the question of `docId` and its files into a package: an open one (`id`), or one chosen
   * now (`'file'`, `'folder'`). Names and identifiers that are taken get new ones. The tab becomes
   * that of the question in the package; a .xml it was opened from stays as it is. False when
   * nothing was added.
   */
  async function addToPackage(
    docId: string,
    to: { id: string } | 'file' | 'folder',
  ): Promise<boolean> {
    const source = storages.get(docId);
    const item = page.currentItem(docId);
    if (!source || !item || !canAddToPackage(docId)) return false;
    if (hasXmlDraft(docId)) {
      state().activate(docId);
      state().setDialog({ kind: 'xmlClose', docId });
      return false;
    }
    // The files as a save of the question alone would write them, read before another file opens.
    const path = pathOfDoc(docId);
    const files = new Map(
      packageDataWithMedia(
        createPackageData([textFile(path, itemToXml(item))]),
        path,
        new Map([...besideOf(docId), ...media.files(docId)]),
      )
        .data.files.filter((f) => f.path !== cp.MANIFEST_PATH)
        .map((f) => [f.path, f.bytes]),
    );
    let target: StorageDocument | undefined;
    if (typeof to === 'string') {
      try {
        const opened = await (to === 'folder'
          ? platform.storage.openFolder()
          : platform.storage.openPackage());
        if (!opened) return false;
        // A file that is no package is not left open beside the question: say so instead.
        const listed = opened.data.files.some(
          (f) => f.path.split('/').pop()?.toLowerCase() === cp.MANIFEST_PATH,
        );
        if (!listed) {
          const message = i18n.t('dialog.addToPackage.notAPackage', { name: opened.document.name });
          void opened.document.close();
          announce(message);
          await platform.dialogs.message({ title: 'QTI 3 Editor', message, kind: 'warning' });
          focusDocument();
          return false;
        }
        await takeIn(opened);
      } catch (error) {
        refuseFile(error);
        return false;
      }
      // What was chosen is the package in front now.
      target = packageTargetsOf(docId).find((t) => t.storage === pkgStorage)?.storage;
    } else target = packageTargetsOf(docId).find((t) => t.storage.id === to.id)?.storage;
    if (!target) return false;
    switchPackage(target);
    openPackageList();
    let made: readonly string[] = [];
    let renamed = 0;
    const host = findHost();
    const added = packageEditOf(host, state().docs)((pkg) => {
      ({ made, renamed } = pasteQuestions(
        pkg,
        { items: [path], files },
        packageT('tree.copySuffix'),
        false,
        host.chosenFiles?.(),
      ));
    }, `add-to-package:${path}`);
    const [newPath] = made;
    if (!added || newPath === undefined) return false;
    await target.flushRecovery();
    // With every name kept, the tab goes over to the package as it is, undo history and all. Under
    // new names an earlier step would point at files of others: the question is opened afresh.
    const keeps = newPath === docId && renamed === 0;
    const mine = state()
      .docs.map((d) => d.id)
      .filter((id) => storages.get(id) === source && !(keeps && id === docId));
    stashed.delete(source);
    madeLoose.delete(docId);
    for (const id of mine) await closeNow(id, { keepStorage: true });
    if (keeps) {
      media.forget(docId); // the chosen media are files of the package now
      titleAsked.add(docId);
      attach(docId, target);
    }
    await source.close();
    const summary = state().pkg?.items.find((i) => i.id === newPath);
    if (keeps) {
      state().activate(docId);
      page.refresh(docId);
      focusView('page', docId);
    } else if (summary) {
      openItem(summary);
      const opened = activeDoc(state());
      if (opened) {
        const text = i18n.t('dialog.addToPackage.noUndo');
        state().set({ statusNote: { docId: opened.id, edits: opened.edits, text } });
        announce(text);
      }
    }
    announce(
      i18n.t('dialog.addToPackage.added', {
        title: summary?.title ?? newPath,
        name: state().pkg?.name ?? target.name,
      }),
    );
    return true;
  }

  /**
   * ADR 0057 (aanvulling): with a package open, a new document ("New in this package", File › New,
   * a new test) is a document of that package: its file and its resource go in at once (one change,
   * so the package is dirty), and it shares the storage of the package; Ctrl+S writes it there
   * without a dialog. With a manifest that cannot be read only the file goes in. False without an
   * open package.
   */
  function joinOpenPackage(
    id: string,
    add: (pkg: cp.QtiPackage) => void,
    bytes: Uint8Array,
  ): boolean {
    const storage = pkgStorage;
    if (!storage || !pkgData) return false;
    const opened = cp.openPackageData(pkgData).opened?.package;
    let files = new Map<string, Uint8Array | null>([[id, bytes]]);
    if (opened) {
      add(opened);
      const written = cp.toPackageData(opened, { finalize: false }).data.files;
      files = new Map(
        written
          .filter((f) => f.path === id || f.path === 'imsmanifest.xml')
          .map((f) => [f.path, f.bytes]),
      );
    }
    attach(id, storage);
    // One step of the package (ADR 0062 G8): Ctrl+Z in the packing list or the sheet takes the new
    // file and its resource out again, once its tab is closed (stepPackage guards that). When the
    // manifest changed since (the sheet, another new file), stepPackage refuses: "changed after".
    const before = new Map<string, Uint8Array | null>();
    for (const path of files.keys())
      before.set(path, pkgData.files.find((f) => f.path === path)?.bytes ?? null);
    setPackageFiles(files, id, `new-in-package-${id}`);
    usePackageStore
      .getState()
      .push({ before, after: files, at: id, key: `new-in-package-${id}`, origin: 'list' });
    return true;
  }

  // ---- 8 test ----
  let testCounter = 0;
  /** Puts a new test (one part, one empty section) in a new tab, in the outline (ADR 0046). */
  function newTest(): string {
    testCounter += 1;
    const test = createNewTest(testCounter);
    // ADR 0057: its path in a package. In an open package it follows from the title, like a new
    // question ("new-test.xml", walkthrough 23 Dec K3); a loose test keeps qe-test.xml.
    const inPackage = pkgStorage !== null && pkgData !== null;
    const stem = slugOf(getAttribute(test.root, 'title') ?? '', 'test');
    const id = state().newItem({ id: freeDocPath(inPackage ? `${stem}.xml` : TEST_FILE) });
    const title = registerTest(id, test, id);
    state().update(id, (d) => {
      d.attrs.title = title;
      d.view = 'test';
    });
    const xml = testOutline.writeTestDocument(test);
    const identifier = getAttribute(test.root, 'identifier');
    const joined = joinOpenPackage(
      id,
      (pkg) => cp.addTest(pkg, xml, { path: id, ...(identifier ? { identifier } : {}) }),
      cp.textToBytes(xml),
    ); // doorloop 4.8
    if (!joined) attach(id, platform.storage.create(suggestedNameFor(id)));
    focusView('test', id);
    return id;
  }

  /**
   * The name of an open question for the teacher (documentTitle.ts): its title, else its first
   * line of text, else "Untitled item"; `null` when the document has no page (a test, a shared text).
   */
  const itemNameOf = (docId: string): string | null => {
    const item = page.currentItem(docId);
    return item ? itemName(item) : null;
  };

  /** The text of a file of the open package (`null` when there is no such file). */
  const packageText = (path: string): string | null => {
    // Without a package the unsaved questions are it: a test reads them under their own name.
    if (!pkgData && isLooseItem(path)) {
      const item = page.currentItem(path);
      return item ? itemToXml(item) : null;
    }
    const file = pkgData?.files.find((f) => f.path === path);
    return file ? cp.bytesToText(file.bytes) : null;
  };

  /** The name of the package a tab belongs to ('' without one). */
  const tabPackageName = (docId: string): string => storages.get(docId)?.name ?? '';

  /** Runs a page command on the active document, showing the page first. */
  function runPage(id: PageCommandId, args?: Record<string, unknown>) {
    // An open flow plane (text of instructions, test feedback, shared text) takes the command.
    const plane = flowPlane.current();
    if (plane) {
      const result = plane.editor.run(id, args);
      plane.editor.focus();
      return result;
    }
    const current = doc();
    // ---- 8 test, 9 shared ---- no page
    if (
      !current ||
      current.view === 'test' ||
      current.view === 'shared' ||
      current.view === 'sharedText' ||
      current.view === 'package'
    )
      return null; // ---- 10 package ----
    if (current.view !== 'page') {
      state().update(current.id, (d) => {
        d.view = 'page';
      });
    }
    const result = page.run(current.id, id, args);
    // An inline object opens its popover with the focus in it; the page must not take it back.
    // A block object puts the focus on its first control (the prompt); the page must not take it back.
    const inObject = document.activeElement?.closest('[data-qe-object]') != null;
    if (!document.querySelector('.qe-popover') && !inObject) focusView('page', current.id);
    return result;
  }

  function insertChoice(): void {
    if (!doc() && !flowPlane.current()) {
      newQuestion('multipleChoice');
      return;
    }
    runPage('insert.choice');
  }

  /** What the history of the package needs (ADR 0062 §2b, G9). */
  const packageHistoryHost: PackageHistoryHost = {
    fileNow: (path) => pkgData?.files.find((f) => f.path === path)?.bytes ?? null,
    openTabOf: (path) => {
      const open = state().docs.find(
        (d) => storages.get(d.id) === pkgStorage && pathOfDoc(d.id) === path,
      );
      return open ? open.attrs.title || open.id : null;
    },
    write: setPackageFiles,
    announce,
    stepOpenDoc, // ---- ADR 0062 §2d ----
    titleOf: (change) =>
      state().docs.find((d) => d.id === change.docId)?.attrs.title || titleFromPath(change.path),
  };

  // ---- ADR 0062 §2d ---- a step of the package that changes questions open in a tab
  let openChanges = 0;
  const sameBytes = (a: Uint8Array | null, b: Uint8Array | null): boolean =>
    a === b || (a !== null && b !== null && a.length === b.length && a.every((x, i) => x === b[i]));
  /** Views of a tab that are a question: its page and the other views of the same question. */
  const QUESTION_VIEWS: ReadonlySet<string> = new Set([
    'page',
    'structure',
    'xml',
    'scoring',
    'preview',
  ]);
  /**
   * The file of a question open in a tab of the open package, as that tab has it now. Null for a
   * tab that cannot take a change of the package as a step of its page (see `takesPackageChange`).
   */
  function openFile(docId: string): Uint8Array | null {
    const d = state().docs.find((x) => x.id === docId);
    if (d?.view === 'test' && storages.get(docId) === pkgStorage) {
      // With its text plane open the page of that plane holds the tree: the old rule.
      if (useTestStore.getState().docs[docId]?.textPlane) return null;
      const file = testFileOf(docId, true);
      return file ? textFile(pathOfDoc(docId), file.xml).bytes : null;
    }
    if (d?.view === 'sharedText' && storages.get(docId) === pkgStorage) {
      // A shared text writes into the file itself; what was typed a moment ago is in it first.
      pendingWrites.flush();
      return pkgData?.files.find((f) => f.path === pathOfDoc(docId))?.bytes ?? null;
    }
    if (!d || !QUESTION_VIEWS.has(d.view) || storages.get(docId) !== pkgStorage) return null;
    if (!page.takesPackageChange(docId)) return null;
    const item = page.currentItem(docId);
    return item ? textFile(pathOfDoc(docId), itemToXml(item)).bytes : null;
  }
  /** Puts `next` in the tab of a test as one step of its history. */
  function commitTest(docId: string, next: testOutline.TestDocument, key: string): void {
    const tests = useTestStore.getState();
    tests.commit(docId, next, tests.docs[docId]?.selected ?? 'root', key);
    state().update(
      docId,
      (d) => {
        d.attrs.title = getAttribute(next.root, 'title') ?? '';
      },
      key,
    );
  }
  /** Makes the question of `docId` `item`, as one step of its page; returns the step's mark. */
  function changeOpenQuestion(docId: string, item: ItemDocument, key: string): object | null {
    const before = page.historyMark(docId);
    page.replaceItem(docId, () => item, key);
    const after = page.historyMark(docId);
    // No new history state: the change was not a step of the page (only attributes, ADR 0062 G1).
    return after !== before ? after : null;
  }
  function prepareOpenChange(
    docId: string,
    bytes: Uint8Array,
    key: string,
  ): (() => OpenDocChange) | null {
    const before = openFile(docId);
    if (state().docs.find((x) => x.id === docId)?.view === 'test') {
      const next = tryReadTest(cp.bytesToText(bytes));
      if (!before || !next) return null;
      return () => {
        commitTest(docId, next, `package-${key}`);
        const after = openFile(docId) ?? bytes;
        return { docId, path: pathOfDoc(docId), before, after, mark: next };
      };
    }
    if (state().docs.find((x) => x.id === docId)?.view === 'sharedText') {
      if (!before) return null;
      // The tab takes the file, and reads its page from it again (as one step of the package).
      return () => {
        setPackageFiles(new Map([[pathOfDoc(docId), bytes]]), docId, `package-${key}`);
        sharedReload.bump(docId);
        return { docId, path: pathOfDoc(docId), before, after: bytes, mark: null };
      };
    }
    const item = tryParseItem(cp.bytesToText(bytes));
    if (!before || !item) return null;
    return () => {
      const mark = changeOpenQuestion(docId, item, `package-${key}`);
      // As the tab writes it: that is what a later undo compares with.
      const after = openFile(docId) ?? bytes;
      return { docId, path: pathOfDoc(docId), before, after, mark };
    };
  }
  /**
   * Undo (or redo) of a package step for one question that was open in a tab (ADR 0062 §2d). Only
   * when the question is still as the step left it (§1.4). When its page still has that step on
   * top, this is one undo of the page; otherwise the file is put back as a new change. A tab that
   * was closed since: its file in the package is put back. Null when it changed since.
   */
  function stepOpenDoc(change: OpenDocChange, direction: 'undo' | 'redo'): OpenDocChange | null {
    const expected = direction === 'undo' ? change.after : change.before;
    const target = direction === 'undo' ? change.before : change.after;
    const { docId } = change;
    const shared = state().docs.find((d) => d.id === docId);
    if (shared?.view === 'test' && storages.get(docId) === pkgStorage) {
      if (!sameBytes(openFile(docId), expected)) return null;
      // The package's step is still on top of the test's history: that is one undo there.
      const tests = useTestStore.getState();
      if (tests.docs[docId]?.doc === change.mark) {
        if (!tests.step(docId, direction)) return null;
        state().update(docId, () => undefined, packageChangeKey(direction));
        return { ...change, mark: useTestStore.getState().docs[docId]?.doc ?? null };
      }
      const next = tryReadTest(cp.bytesToText(target));
      if (!next) return null;
      commitTest(docId, next, packageChangeKey(direction));
      return { ...change, mark: next };
    }
    if (shared?.view === 'sharedText' && storages.get(docId) === pkgStorage) {
      // A shared text in a tab: its file goes back (or on) as it was, and the tab reads it again.
      if (!sameBytes(openFile(docId), expected)) return null;
      setPackageFiles(new Map([[change.path, target]]), docId, packageChangeKey(direction));
      sharedReload.bump(docId);
      return change;
    }
    if (!state().docs.some((d) => d.id === docId) || !page.has(docId)) {
      if (packageHistoryHost.openTabOf(change.path) !== null) return null;
      if (!sameBytes(packageHistoryHost.fileNow(change.path), expected)) return null;
      setPackageFiles(
        new Map([[change.path, target]]),
        packageTabId(),
        packageChangeKey(direction),
      );
      return { ...change, mark: null };
    }
    if (!sameBytes(openFile(docId), expected)) return null;
    openChanges += 1;
    const key = `package-${direction}-${String(openChanges)}`;
    const item = tryParseItem(cp.bytesToText(target));
    if (change.mark !== null && page.historyMark(docId) === change.mark) {
      if (!page.stepItem(docId, direction)) return null;
      return { ...change, mark: page.historyMark(docId) };
    }
    if (!item) return null;
    return { ...change, mark: changeOpenQuestion(docId, item, key) };
  }

  /** Is there a step for `undoRedo` to take? Follows the same order of histories. */
  function canUndoRedo(direction: 'undo' | 'redo'): boolean {
    // A flow plane does not tell the shell about its edits, so it is not asked.
    if (flowPlane.current()) return true;
    const current = doc();
    if (!current) return false;
    if (current.view === 'shared' || current.view === 'package')
      return usePackageStore.getState().list[direction].length > 0;
    if (current.view === 'test')
      return (useTestStore.getState().docs[current.id]?.[direction].length ?? 0) > 0;
    if (current.view === 'page' || current.view === 'scoring')
      return page.canStepItem(current.id, direction);
    return false;
  }

  /** Only the page knows what its steps were; elsewhere the label stays Undo and Redo. */
  function undoesTyping(direction: 'undo' | 'redo'): boolean {
    const current = doc();
    if (flowPlane.current() || !current) return false;
    if (current.view !== 'page' && current.view !== 'scoring') return false;
    return page.typingStep(current.id, direction);
  }

  function undoRedo(direction: 'undo' | 'redo'): void {
    // An open flow plane (text of instructions or test feedback) has its own undo.
    const plane = flowPlane.current();
    if (plane) {
      plane.editor.focus();
      const { view } = plane.editor;
      const done = (direction === 'undo' ? undo : redo)(view.state, view.dispatch);
      if (done || !plane.thenPage) return;
      // What is still in the pop-up goes into the item first.
      pendingWrites.flush();
    }
    const current = doc();
    // ---- 9 shared, 10 package ---- the package sheet and the packing list share the history
    // of the package (ADR 0062 §2b)
    if (current?.view === 'shared' || current?.view === 'package') {
      const from = current.view === 'shared' ? 'sheet' : 'list';
      if (stepPackage(direction, from, current.id, packageHistoryHost))
        focusView(current.view, current.id);
      return;
    }
    // ---- 8 test ---- the outline has its own history
    if (current?.view === 'test') {
      const done = stepTest(journal, current.id, direction); // ---- ADR 0062 §2c ----
      announce(
        editorT(
          done
            ? `testView.${direction === 'undo' ? 'undone' : 'redone'}`
            : 'testView.nothingToUndo',
        ),
      );
      if (done) focusView('test', current.id);
      return;
    }
    // ---- 4 scoring ---- the scoring view has its own history (rules and declarations)
    if (current?.view === 'scoring') {
      const head = editorT(
        direction === 'undo' ? 'editor.page.undo.undone' : 'editor.page.undo.redone',
      );
      announce(
        page.stepItem(current.id, direction)
          ? editorT('page.undo.scoring', { head })
          : editorT(direction === 'undo' ? 'page.undo.nothingToUndo' : 'page.undo.nothingToRedo'),
      );
      useRevision.getState().bump();
      return;
    }
    const editor = current ? page.editor(current.id) : null;
    if (!editor) return;
    // From a pop-up the focus stays there.
    if (!plane) editor.focus();
    const { view } = editor;
    const run = direction === 'undo' ? undo : redo;
    // The editor says what it undid; when there is nothing, this says so.
    if (!run(view.state, view.dispatch))
      announce(
        editorT(direction === 'undo' ? 'page.undo.nothingToUndo' : 'page.undo.nothingToRedo'),
      );
  }

  /** Properties or Accessibility of what is selected on the page, with the focus in the panel. */
  function openProperties(tab: 'properties' | 'accessibility'): void {
    state().set({ propsTab: tab });
    state().setPanel('properties', true);
    services.regions.enter('properties');
    // The tab Accessibility starts at its first section (properties-opbouw T4).
    if (tab === 'accessibility')
      focusSoon(() =>
        document.querySelector<HTMLElement>('section[data-section-id^="a11y-"] > h3 > button'),
      );
  }

  function setInterfaceScale(scale: number): void {
    const clamped = Math.min(2, Math.max(1, Math.round(scale * 100) / 100));
    state().set({ interfaceScale: clamped });
    flags.setNumber('interfaceScale', clamped);
  }

  function setView(view: View): void {
    const current = doc();
    if (!current) return;
    state().update(current.id, (d) => {
      d.view = view;
      // The scenario stays as the author left it for this item; the sitting starts again.
      if (view === 'preview') d.preview = { ...d.preview, run: 0, changed: false };
    });
    focusView(view, current.id);
    // A screen reader user cannot see the view change: say it (the preview announces its own start).
    if (
      current.view !== view &&
      (view === 'page' || view === 'structure' || view === 'xml' || view === 'scoring')
    )
      announce(editorT(`view.announce.${view}`));
  }

  /** Try it: the same sitting from the start (Shift+F5). */
  function startAgain(): void {
    const current = doc();
    if (current?.view !== 'preview') return;
    state().update(current.id, (d) => {
      d.preview.run += 1;
      d.preview.changed = false;
    });
  }

  // ---- Find and Replace (docs/ontwerpen/find-replace, ADR 0061) ----
  /** What the package said while Find edited it (a tab that cannot take the change): the bar shows it. */
  let findNote = '';
  const find = createFindActions({
    store,
    doc,
    editor: (id) => page.editor(id),
    item: (id) => page.currentItem(id),
    replaceItem: (id, edit, key, undoName) =>
      page.replaceItem(id, edit, key, undoName !== undefined ? { undoName } : {}),
    announce: (text) => {
      announce(text);
    },
    focusDocument: () => {
      focusDocument();
    },
    packageHost: () => (pkgData ? findHost() : null),
    packageEdit: (run, key) => {
      findNote = '';
      return packageEditOf(findHost(), state().docs)(run, key);
    },
    packageNote: () => findNote,
    openPath: (path) => {
      const summary = state().pkg?.items.find((i) => i.id === path);
      if (summary) openItem(summary);
    },
    showPackagePanel: () => {
      state().setPanel('package', true);
    },
    pageMark: (id) => page.historyMark(id),
    undoPage: (id) => {
      const view = page.editor(id)?.view;
      return view ? undo(view.state, view.dispatch) : false;
    },
    packageTop: () => usePackageStore.getState().list.undo.at(-1) ?? null,
    undoPackage: () => stepPackage('undo', 'list', packageTabId(), packageHistoryHost),
  });
  /** The open package as Find in the whole package edits it (ADR 0062 §2d, G10). */
  function findHost(): PackageEditHost {
    return {
      packageData,
      announce: (text) => {
        findNote = text;
        announce(text);
      },
      setPackageFiles,
      inOpenPackage: (docId) => storages.get(docId) === pkgStorage,
      pathOfDoc,
      packageTabId,
      openFile,
      prepareOpenChange,
    };
  }

  /** View › Show hidden (Ctrl+Shift+8, ADR 0052): the page keeps what the situation hides, marked. */
  function toggleShowHidden(): void {
    const current = doc();
    if (current?.view !== 'page') return;
    const on = !current.page.showHidden;
    state().update(current.id, (d) => {
      d.page.showHidden = on;
    });
    announce(
      editorT(
        !on
          ? 'page.showHidden.off'
          : current.page.situation.kind === 'author'
            ? 'page.showHidden.nothing'
            : 'page.showHidden.on',
      ),
    );
  }

  function backToEditing(): void {
    const current = doc();
    if (current?.view === 'preview') setView('page');
  }

  function activate(id: string): void {
    state().activate(id);
    // A click on the tab in front also brings its package back: another package may have been opened
    // since (it has no tab of its own until a file of it is opened), and the panel shows that one.
    ensurePackageOf(id);
    if (id === START_ID) focusStartTile();
    else
      focusSoon(
        () => (services.cursor.restore(id) ? (document.activeElement as HTMLElement) : null),
        focusDocument,
      );
  }

  // ---- storage documents (one per tab, or the package's, shared by its items) ----
  const storages = new Map<string, StorageDocument>();
  const seenEdits = new Map<string, number>();
  const unsubscribers = new Map<string, () => void>();
  let pkgData: PackageData | null = null;

  // ---- media ---- pictures chosen as files (user test #6): kept per document until it is closed.
  const media = createMediaShelf();
  // ---- beside ---- the files next to a loose .xml, read when it opened (besideFiles.ts, step 28).
  const besides = new WeakMap<StorageDocument, BesideFiles>();
  const besideOf = (docId: string): ReadonlyMap<string, Uint8Array> => {
    const storage = storages.get(docId);
    return (storage && besides.get(storage)?.found) ?? new Map<string, Uint8Array>();
  };
  // ---- tabs per package ---- every package has a key; a file with the same path in two packages is
  // two tabs: the second gets the id `<path>@<key>`, and `pathOfDoc` gives the path again.
  const pkgKeys = new WeakMap<StorageDocument, number>();
  let pkgKeyCounter = 0;
  const pkgKeyOf = (storage: StorageDocument | null): number => {
    if (!storage) return 0;
    let key = pkgKeys.get(storage);
    if (key === undefined) {
      pkgKeyCounter += 1;
      key = pkgKeyCounter;
      pkgKeys.set(storage, key);
    }
    return key;
  };
  const docPaths = new Map<string, string>();
  /** The path in the package of a document (its id, unless the id was made unique). */
  const pathOfDoc = (docId: string): string => docPaths.get(docId) ?? docId;
  /** The tab id of a file of the open package: the path, or `<path>@<key>` when another package has it. */
  function docIdForPath(path: string): string {
    const taken = (id: string): boolean => {
      const other = state().docs.some((d) => d.id === id);
      return other && storages.get(id) !== pkgStorage;
    };
    if (!taken(path)) return path;
    const own = `${path}@${String(pkgKeyOf(pkgStorage))}`;
    docPaths.set(own, path);
    return own;
  }
  /** The tab of the packing list or the package sheet of the open package. */
  const packageTabId = (): string => `${PACKAGE_TAB_ID}:${String(pkgKeyOf(pkgStorage))}`;
  /**
   * ---- 9 shared ---- The questions of the open package that are open in a tab, by their path in
   * the package: an edit of the package sheet goes into their tab (ADR 0050, walkthrough B1).
   */
  const openItemTabs = (): ReadonlyMap<string, string> => {
    const open = new Map<string, string>();
    for (const d of state().docs) {
      const path = pathOfDoc(d.id);
      if (storages.get(d.id) === pkgStorage && !open.has(path) && page.currentItem(d.id))
        open.set(path, d.id);
    }
    return open;
  };
  const sharedTabId = (): string => `${SHARED_SHEET_ID}:${String(pkgKeyOf(pkgStorage))}`;
  /**
   * The files of the package a document is in: none for a document with a storage of its own, next to
   * an open package (ADR 0057, aanvulling 2026-12-24). It is saved as itself and its own files.
   */
  const filesAround = (docId: string): PackageData['files'] =>
    storages.has(docId) && storages.get(docId) !== pkgStorage ? [] : (pkgData?.files ?? []);
  /** The package path of the item of a document: its path in the package, or the loose item file. */
  const itemPathOf = (docId: string): string =>
    filesAround(docId).some((f) => f.path === pathOfDoc(docId)) ? pathOfDoc(docId) : ITEM_FILE;
  /** "Choose file…": the picture becomes `images/<name>` next to the item; returns the `src`. */
  async function addMedia(docId: string, file: File, folder?: string): Promise<string> {
    const bytes = new Uint8Array(await file.arrayBuffer());
    // A file next to a loose .xml keeps its name: a chosen one with that name is another file.
    const taken = [...(pkgData?.files ?? []).map((f) => f.path), ...besideOf(docId).keys()];
    // Module paths are relative to the root of the package (impl§3.7.12.2), pictures to the item.
    const from = folder === 'modules' ? '' : itemPathOf(docId);
    return media.add(docId, from, file.name, bytes, taken, folder);
  }
  /** What the page, Try it and the preview load for an address in the item (one resolver). */
  const resolveMedia = createMediaResolver(() => {
    const id = state().activeId;
    if (!id) return null;
    const chosen = media.files(id);
    const beside = besideOf(id);
    return {
      itemPath: itemPathOf(id),
      file: (path) =>
        chosen.get(path) ?? pkgData?.files.find((f) => f.path === path)?.bytes ?? beside.get(path),
    };
  });
  setMediaResolver(resolveMedia);
  /** The package file a PCI module path of the shown item names: what a player can load, and its text. */
  function moduleFile(href: string): { url: string; text: () => string } | undefined {
    const id = state().activeId;
    if (!id) return undefined;
    const itemPath = itemPathOf(id);
    const chosen = media.files(id);
    const beside = besideOf(id);
    const bytesOf = (path: string) =>
      chosen.get(path) ?? pkgData?.files.find((f) => f.path === path)?.bytes ?? beside.get(path);
    const found = cp.resolveModulePath(itemPath, href, (p) => bytesOf(p) !== undefined);
    const bytes = found && bytesOf(found.path);
    if (!found || !bytes) return undefined;
    const address = cp.relativeReference(itemPath, found.path);
    const url = resolveMedia(address);
    return url === address ? undefined : { url, text: () => cp.bytesToText(bytes) };
  }
  /**
   * The other scripts of the package, for the module file `href`: by their path relative to the
   * folder of that file, without `.js`, as a module names its neighbours (ADR 0071).
   */
  function moduleScripts(href: string): Array<{ path: string; text: () => string }> {
    const id = state().activeId;
    if (!id) return [];
    const itemPath = itemPathOf(id);
    const chosen = media.files(id);
    const files = new Map<string, Uint8Array>(besideOf(id));
    for (const f of pkgData?.files ?? []) files.set(f.path, f.bytes);
    for (const [path, bytes] of chosen) files.set(path, bytes);
    const found = cp.resolveModulePath(itemPath, href, (p) => files.has(p));
    if (!found || !files.has(found.path)) return [];
    return [...files]
      .filter(([path]) => path !== found.path && /\.js$/i.test(path))
      .map(([path, bytes]) => ({
        path: decodeURIComponent(cp.relativeReference(found.path, path)).replace(/\.js$/i, ''),
        text: () => cp.bytesToText(bytes),
      }));
  }
  /** The files to save for a document, with the pictures that were chosen (manifest by qti-model). */
  const dataOf = (docId: string): PackageData => {
    ensurePackageOf(docId);
    // The files next to a loose .xml go along too; Save to the .xml leaves them out again (singleXmlOf).
    const files = new Map([...besideOf(docId), ...media.files(docId)]);
    return packageDataWithMedia(itemDataOf(docId), itemPathOf(docId), files).data;
  };

  const followTitle = (data: PackageData, path: string, title: string | undefined): PackageData =>
    followTitleIn(pkgData, data, path, title);
  const followAllTitles = (data: PackageData): PackageData => followAllTitlesIn(pkgData, data);
  /**
   * What Save writes: in a package the package is the file, so every open tab of that package is
   * written into it, not only the active one (walkthrough B2). A document that is not in a package
   * is saved alone.
   */
  function packageDataOf(docId: string): PackageData {
    const storage = storages.get(docId);
    const files = new Map(dataOf(docId).files.map((f) => [f.path, f]));
    for (const d of state().docs) {
      if (d.id === docId || !storage || storages.get(d.id) !== storage) continue;
      for (const f of dataOf(d.id).files) {
        if (pathOfDoc(d.id) === f.path || !files.has(f.path)) files.set(f.path, f);
      }
    }
    const written = createPackageData([...files.values()]);
    // The manifest is the one of the active tab: the label of every changed title follows (ADR 0013).
    return followAllTitles(written);
  }
  /** The tabs that share one storage document: the open tabs of one package. */
  const tabsOf = (storage: StorageDocument): string[] =>
    state()
      .docs.map((d) => d.id)
      .filter((id) => storages.get(id) === storage);
  /** The number of steps a tab has made since its package was last saved (`Doc.edits` at that time). */
  const savedEdits = new Map<string, number>();
  /** The packages made from a QTI 2.x file that have not been saved yet: every tab of one is unsaved. */
  const convertedStorages = new WeakSet<StorageDocument>();
  /** The opened 2.x files behind the conversions that are not saved yet, by their storage id. */
  const conversions = new Map<string, { original: StorageDocument; made: StorageDocument }>();
  /**
   * What the dot of a tab and the close question count. A tab of a package counts its own steps
   * since the last save: the save of another tab writes the whole package, but until then a tab
   * with its own work is not clean just because the storage is (walkthrough B2).
   */
  /** Opened from a recovery copy and not saved since (ADR 0013). */
  const restoredStorages = new Set<StorageDocument>();
  function changesOf(docId: string, storage: StorageDocument): number {
    const total = storage.changesSinceSave;
    if (total === 0) return 0;
    if (tabsOf(storage).length < 2 && storage !== pkgStorage) return total;
    // A converted file has never been saved, and what came back after a crash is not in its file:
    // every tab of them says so until a save.
    if (convertedStorages.has(storage) || restoredStorages.has(storage)) return total;
    const edits = state().docs.find((d) => d.id === docId)?.edits ?? 0;
    return Math.max(0, edits - (savedEdits.get(docId) ?? 0));
  }
  /** After a save of the package: every tab of it is saved. */
  /** The items that were saved, or asked for a title: the question is for the first save only. */
  const titleAsked = new Set<string>();
  function markPackageSaved(storage: StorageDocument): void {
    convertedStorages.delete(storage);
    restoredStorages.delete(storage);
    // Saved, the package is CP 3.0.1: the title bar no longer says Compatibility Mode (L10).
    const arrival = usePackageStore.getState().list.arrival;
    if (storage === pkgStorage && arrival?.compatibility)
      usePackageStore.getState().patch({ arrival: { ...arrival, compatibility: false } });
    for (const [id, { original, made }] of conversions)
      if (made === storage) {
        conversions.delete(id);
        void original.close();
      }
    for (const id of tabsOf(storage)) {
      titleAsked.add(id);
      savedEdits.set(id, state().docs.find((d) => d.id === id)?.edits ?? 0);
      page.markSaved(id);
      state().setStatus(id, storage.status, 0);
    }
  }

  /** The files to save for a document: the package's files with this item written into them. */
  const itemDataOf = (docId: string): PackageData => {
    pendingWrites.flush(); // ---- 9 shared ---- text typed into a shared text a moment ago
    const docPath = pathOfDoc(docId);
    const around = filesAround(docId);
    const inPackage = around.some((f) => f.path === docPath);
    // ---- 8 test ----
    // A loose test never takes the place of the test file of the open package either.
    const testFile = testFileOf(docId, inPackage || around.some((f) => f.path === TEST_FILE));
    if (testFile) {
      const rest = around.filter((f) => f.path !== testFile.path);
      const written = createPackageData([...rest, textFile(testFile.path, testFile.xml)]);
      // The manifest follows the test (ADR 0015): a fragment it includes is a dependency of its
      // resource, one it no longer includes is not. Only a package with a manifest of its own.
      const opened = inPackage ? cp.openPackageData(written).opened?.package : undefined;
      return opened ? createPackageData(cp.toPackageData(opened).data.files) : written;
    }
    const item = page.currentItem(docId);
    // ---- 9 shared ---- a document without a page (a shared text): the package as it is
    if (!item && inPackage && pkgData) return pkgData;
    // A document that has no file in its package yet never takes the place of one (ADR 0057).
    const path = inPackage ? docPath : around.some((f) => f.path === ITEM_FILE) ? docId : ITEM_FILE;
    const others = around.filter((f) => f.path !== path);
    const written = createPackageData(item ? [...others, textFile(path, itemToXml(item))] : others);
    // A renamed item: its LOM title in the manifest follows when it was the old title (ADR 0013).
    return inPackage && item ? followTitle(written, path, item.root.attributes.title) : written;
  };

  /**
   * The recovery copy of a package: the package with every open question of it written in, not
   * only the one attached last (schil.md §7). Another tab's unsaved changes are part of the work.
   */
  function snapshotOf(docId: string): PackageData {
    // Text typed into a shared text belongs to the package shown now: written before looking away.
    pendingWrites.flush();
    const storage = storages.get(docId);
    const other = storage ? stashed.get(storage) : undefined;
    if (!storage || !other) return packageDataOf(docId);
    // A copy of a package in the background reads it without showing it: the panel, the checks and
    // the saves stay with the package of the tab in front.
    const shown = [pkgStorage, pkgData, knownModules] as const;
    [pkgStorage, pkgData, knownModules] = [storage, other.data, other.modules];
    try {
      return packageDataOf(docId);
    } finally {
      [pkgStorage, pkgData, knownModules] = shown;
    }
  }
  /**
   * The tabs of a package as its recovery copy keeps them (schil.md §7, addendum): the package
   * path of each document, or a name for the packing list and the package sheet. The other views
   * of a question (structure, XML, scoring, preview) belong to its tab and come back on its page.
   */
  function recoveryTabsOf(storage: StorageDocument): RecoveryTabs {
    const refOf = (d: Doc): string =>
      d.view === 'package'
        ? PACKAGE_TAB_REF
        : d.view === 'shared'
          ? SHEET_TAB_REF
          : pathOfDoc(d.id);
    const own = state().docs.filter((d) => storages.get(d.id) === storage);
    const active = own.find((d) => d.id === state().activeId);
    const asked = own.filter((d) => titleAsked.has(d.id)).map(refOf);
    const [only, ...more] = own;
    const loose = only && more.length === 0 && isLooseItem(only.id) ? only.id : null;
    const beside = besides.get(storage);
    return {
      ...(loose === null ? {} : { loose: [...media.files(loose).keys()] }),
      // What the copy took from next to a loose .xml stays "next to it" after a crash (besideFiles.ts).
      ...(beside && beside.found.size > 0 ? { beside: [...beside.found.keys()] } : {}),
      ...(beside && beside.missing.size > 0 ? { missing: [...beside.missing] } : {}),
      open: own.map(refOf),
      active: active ? refOf(active) : null,
      ...(asked.length > 0 ? { asked } : {}),
    };
  }
  /** The key each document's XML draft is kept under now (ADR 0059, addendum 1). */
  const keptDraftKeys = new Map<string, string>();
  function attach(docId: string, storage: StorageDocument): void {
    storages.set(docId, storage);
    seenEdits.set(docId, state().docs.find((d) => d.id === docId)?.edits ?? 0);
    savedEdits.set(docId, state().docs.find((d) => d.id === docId)?.edits ?? 0);
    const push = () => {
      state().setStatus(docId, storage.status, changesOf(docId, storage));
      // A first save gives the package a target: its drafts move to the key that survives a crash.
      rekeyDraft(docId);
    };
    unsubscribers.get(docId)?.();
    unsubscribers.set(docId, storage.subscribe(push));
    storage.setSnapshotSource(() => ({
      data: snapshotOf(docId),
      tabs: recoveryTabsOf(storage),
    }));
    push();
  }

  // A change of the Item tab changes what validation sees.
  const attrsSeen = new Map<string, string>();
  store.subscribe((s) => {
    for (const d of s.docs) {
      const key = JSON.stringify(d.attrs);
      const before = attrsSeen.get(d.id);
      attrsSeen.set(d.id, key);
      if (before !== undefined && before !== key) page.refresh(d.id);
    }
  });

  // Every new undo step of a document is one `recordChange` on its storage document.
  store.subscribe((s) => {
    for (const d of s.docs) {
      const seen = seenEdits.get(d.id);
      if (seen === undefined || d.edits === seen) continue;
      seenEdits.set(d.id, d.edits);
      for (let n = seen; n < d.edits; n += 1) storages.get(d.id)?.recordChange();
    }
  });

  /** A file that is not a package says so in the app's own words (the platform's text is English only). */
  const platformErrorMessage = (error: unknown) =>
    error instanceof PlatformError && error.code === 'invalid-package'
      ? ir('notAPackage')
      : error instanceof PlatformError
        ? error.message
        : String(error);
  /** Something that cannot be opened is said on the screen and to a screen reader. */
  function refuseFile(error: unknown): void {
    void platform.dialogs.message({
      title: 'QTI 3 Editor',
      message: platformErrorMessage(error),
      kind: 'error',
    });
    announce(platformErrorMessage(error));
    focusDocument();
  }

  async function openPackage(mode: 'file' | 'folder'): Promise<void> {
    try {
      const opened = await (mode === 'folder'
        ? platform.storage.openFolder()
        : platform.storage.openPackage());
      if (!opened) {
        focusDocument();
        return;
      }
      await takeIn(opened);
    } catch (error) {
      refuseFile(error);
    }
  }

  /**
   * What the platform read, opened: QTI 2.1 and 2.2 are converted first and open as a new package
   * that has never been saved, so the first save asks where to put it and the 2.x original is never
   * written to (ADR 0063). Everything else opens as it did.
   */
  function takeIn(opened: OpenedPackage): Promise<void> | undefined {
    // One .xml: what is next to it is read first, so its page shows the pictures at once.
    const [only, ...rest] = opened.data.files;
    if (!only || rest.length > 0 || !only.path.toLowerCase().endsWith('.xml')) {
      takeInNow(opened);
      return undefined;
    }
    return readBesideFiles(opened).then((beside) => {
      if (beside) besides.set(opened.document, beside);
      takeInNow(opened);
    });
  }

  function takeInNow(opened: OpenedPackage): void {
    // A folder whose last save was cut off was put back as it was: say so, in words (ADR 0013).
    if (opened.recoveryFailed) {
      state().setDialog({ kind: 'saveNotUndone' });
      announce(ir('saveNotUndone.text'));
    }
    if (opened.recoveredSave) {
      const message = ir('saveWasUndone');
      void platform.dialogs.message({ title: 'QTI 3 Editor', message, kind: 'warning' });
      announce(message);
    }
    // A package that is open already is not opened again: two tabs of one file would overwrite each other.
    // A 2.x file that was converted and not saved yet is open too: as the package made from it.
    const same = opened.alreadyOpen?.flatMap((id) => {
      const made = conversions.get(id)?.made;
      return made && convertedStorages.has(made) ? [id, made.id] : [id];
    });
    if (same && showOpenPackage(same)) {
      void opened.document.close();
      return;
    }
    const prepared = prepareImport(
      opened.data,
      (m) => ir('marker', { text: plainOf(m) }),
      // A converted file is a new package: the pictures next to the original go into it (ADR 0063).
      besides.get(opened.document)?.found,
    );
    if (!prepared) {
      // One file that is no QTI document and no packing list, such as a fragment that an item
      // includes: there is nothing to show, so it is not opened as an empty package (L11).
      const [only, ...more] = opened.data.files;
      if (
        only &&
        more.length === 0 &&
        !/<(?:[\w-]+:)?(?:qti-assessment-[\w-]+|manifest)\b/.test(cp.bytesToText(only.bytes))
      ) {
        void opened.document.close();
        void platform.dialogs.message({
          title: 'QTI 3 Editor',
          message: ir('refused', {
            name: only.path.split('/').pop() ?? only.path,
            reason: ir('refused.notQti'),
          }),
          kind: 'error',
        });
        focusDocument();
        return;
      }
      showPackage(opened);
      return;
    }
    const source = opened.document.name;
    const sourceLocation = opened.document.location;
    // The original is not a place to save to.
    if (prepared.kind === 'refused') {
      void opened.document.close();
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: ir('refused', {
          name: source,
          reason: prepared.reason === '' ? ir('refused.unsupported') : prepared.reason,
        }),
        kind: 'error',
      });
      focusDocument();
      return;
    }
    const document = platform.storage.create(ir('suffix', { name: source }), {
      near: sourceLocation,
    });
    document.recordChange();
    convertedStorages.add(document);
    // The original stays open, never written to, until the conversion is saved: so that opening the
    // same file again is known for what it is. Without a file to know it by, it is closed at once.
    if (opened.document.targetRef === null) void opened.document.close();
    else conversions.set(opened.document.id, { original: opened.document, made: document });
    useImports.getState().set(pkgKeyOf(document), {
      source,
      sourceLocation,
      kind: prepared.kind,
      version: prepared.version,
      reports: prepared.reports,
      manifest: prepared.manifest,
      omitted: prepared.omitted,
      drafts: prepared.drafts,
    });
    // One converted item opens as that item alone, with its bar; its package is one View away.
    showPackage(
      { document, data: prepared.data },
      { list: prepared.kind !== 'item', convertedFrom: prepared.version ?? '2.x' },
    );
    const only = state().pkg?.items[0];
    if (prepared.kind === 'item' && only) openItem(only);
  }

  /**
   * Goes to the tab of an open document among `ids` (storage documents of one place): the one in front,
   * else its packing list, else its last tab. False when none of them has a tab.
   */
  function showOpenPackage(ids: readonly string[]): boolean {
    const found = state().docs.filter((d) => {
      const id = storages.get(d.id)?.id;
      return id !== undefined && ids.includes(id);
    });
    const target =
      found.find((d) => d.id === state().activeId) ??
      found.find((d) => d.view === 'package') ??
      found.at(-1);
    if (!target) return false;
    state().activate(target.id);
    ensurePackageOf(target.id);
    announce(ir('alreadyOpen', { name: storages.get(target.id)?.name ?? '' }));
    // On the tab it went to, so the author sees and hears where they are.
    focusSoon(() => document.getElementById(`qe-doctab-${target.id}`), focusDocument);
    return true;
  }

  /** Files dropped on the window (web): the same way in as File > Open. */
  async function openDropped(files: readonly File[]): Promise<void> {
    try {
      const opened = await platform.storage.openFiles(files);
      if (opened) await takeIn(opened);
      else focusDocument();
    } catch (error) {
      refuseFile(error);
    }
  }

  /** "Save report…": the save dialog of the platform with the types the request offers (.txt and .json). */
  async function saveReport(request: SaveTextRequest): Promise<void> {
    try {
      const outcome = await platform.files.saveText(request);
      if (outcome.kind === 'saved')
        announce(ir('saved', { name: outcome.location.split(/[\\/]/).pop() ?? outcome.location }));
      else if (outcome.kind === 'downloaded') announce(ir('saved', { name: outcome.fileName }));
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
    }
  }

  /** The key of the package a document belongs to, and its path in it (for the import report). */
  function importContextOf(docId: string): { key: number; path: string } | null {
    const storage = storages.get(docId);
    if (!storage) return null;
    const key = pkgKeyOf(storage);
    return useImports.getState().byKey[key] ? { key, path: pathOfDoc(docId) } : null;
  }

  /** The file kind a first Save as offers: a converted item stays a single file, as Word keeps .doc a document. */
  function suggestedFormat(docId: string): 'zip' | 'xml' {
    const context = importContextOf(docId);
    const item = context && useImports.getState().byKey[context.key]?.kind === 'item';
    // With a picture or another file beside it the question does not fit in one .xml.
    return item && singleXmlOf(packageDataOf(docId), docId) ? 'xml' : 'zip';
  }

  /** "Show on the page" of an import report: the item opens on its page and the marker is selected. */
  function showImportMarker(path: string, label: string | null): void {
    const summary = state().pkg?.items.find((i) => i.id === path);
    if (summary) openItem(summary);
    const id = docIdForPath(path);
    if (state().docs.find((d) => d.id === id)?.view !== 'page')
      state().update(id, (d) => {
        d.view = 'page';
      });
    const go = (): HTMLElement | null => {
      const editor = page.editor(id);
      if (!editor) return null;
      const markers = page.importMarkers(id);
      const marker =
        (label === null ? undefined : markers.find((m) => m.text.startsWith(label))) ?? markers[0];
      if (!marker) {
        announce(ir('gone'));
        return editor.view.dom;
      }
      selectInPage(id, marker.pos);
      return editor.view.dom;
    };
    if (page.editor(id)) go();
    else focusSoon(go, focusDocument);
  }

  /** "Show the original" of a marker: what stood there in the QTI 2.x file, read only. */
  function showImportOriginal(docId: string, pos: number): void {
    const marker = page.importMarkers(docId).find((m) => m.pos === pos);
    if (marker?.original) state().setDialog({ kind: 'importOriginal', text: marker.original });
  }

  /** "Take away the marker": the part is gone from the page, with Undo. */
  function removeImportMarker(docId: string, pos: number): void {
    if (page.removeNodeAt(docId, pos)) {
      announce(ir('marker.removed'));
      focusDocument();
    }
  }

  /**
   * File > New > Empty package: a package without questions, never saved, shown in the packing
   * list. New questions saved into it join it (like into any open package).
   */
  function newPackage(): void {
    const data = createPackageData(cp.toPackageData(cp.createEmptyPackage()).data.files);
    showPackage(
      { document: platform.storage.create(packageT('newPackageName')), data },
      { made: true },
    );
    openPackageList();
  }

  // ---- 3c pci ----
  /** Modules and question types the items of the open package use (for the insert dialog). */
  let knownModules: KnownModule[] = [];
  function scanModules(data: PackageData): KnownModule[] {
    const found = new Map<string, KnownModule>();
    for (const file of data.files) {
      if (!file.path.endsWith('.xml')) continue;
      const text = cp.bytesToText(file.bytes);
      const paths = new Map<string, string>();
      for (const tag of text.matchAll(/<qti-interaction-module\b[^>]*>/g)) {
        const id = /\sid\s*=\s*"([^"]*)"/.exec(tag[0])?.[1];
        const href = /\sprimary-path\s*=\s*"([^"]*)"/.exec(tag[0])?.[1];
        const path =
          href === undefined
            ? undefined
            : cp.resolveModulePath(file.path, href, (p) => data.files.some((f) => f.path === p))
                ?.path;
        if (id && path) paths.set(id, path);
      }
      for (const tag of text.matchAll(/<qti-portable-custom-interaction\b[^>]*>/g)) {
        const attr = (name: string) =>
          new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(tag[0]);
        const module = attr('module');
        const type = attr('custom-interaction-type-identifier');
        const id = module?.[1] ?? module?.[2] ?? '';
        const uri = type?.[1] ?? type?.[2] ?? '';
        const path = paths.get(id);
        if (id && uri) found.set(`${id}|${uri}`, { id, type: uri, ...(path ? { path } : {}) });
      }
    }
    return [...found.values()];
  }
  function refreshPackageContext(): void {
    const active = state().activeId;
    // ---- media ---- a module file that was chosen is in the package as far as the page goes.
    const chosen = active ? [...media.files(active).keys()] : [];
    setPackageContext({
      files: pkgData ? [...pkgData.files.map((f) => f.path), ...chosen] : null,
      itemPath: pkgData?.files.some((f) => f.path === active) ? active : null,
      modules: knownModules,
    });
  }
  store.subscribe((s, before) => {
    if (s.activeId !== before.activeId) refreshPackageContext();
  });
  // A run of typing is one change (one undo step), but the recovery copy must follow its text: any
  // other change of a document is news for the copy too (schil.md §7).
  store.subscribe((s, before) => {
    if (s.docs === before.docs) return;
    const previous = new Map(before.docs.map((d) => [d.id, d]));
    for (const d of s.docs) {
      const old = previous.get(d.id);
      // A new step is counted by `recordChange`.
      if (old && old !== d && old.edits === d.edits) storages.get(d.id)?.recordLayout();
    }
  });
  // A recovery copy keeps the tabs of its package: an opened, closed or activated tab is news for it.
  store.subscribe((s, before) => {
    if (s.activeId === before.activeId && s.docs.length === before.docs.length) return;
    for (const storage of new Set(storages.values())) storage.recordLayout();
  });
  // The bar after "Export for delivery" is about the tab it was made in: another tab in front puts it
  // away, so it does not stand above a tab or a package it is not about (walkthrough 2026-12-25c, L6).
  store.subscribe((s, before) => {
    if (s.activeId !== before.activeId && s.exportDone !== null) s.set({ exportDone: null });
  });

  useMediaStore.subscribe(refreshPackageContext);

  let pkgStorage: StorageDocument | null = null;

  // ---- open like Word ---- every opened file is a package of its own; the panel shows the package of
  // the tab in front. The packages of the other tabs wait here with what the panel needs.
  interface StashedPackage {
    readonly data: PackageData;
    readonly modules: KnownModule[];
    readonly summary: PackageSummary | null;
    readonly sheets: ReturnType<typeof usePackageStore.getState>;
    readonly sharedSheet: ReturnType<typeof useSheetStore.getState>;
  }
  const stashed = new Map<StorageDocument, StashedPackage>();
  function stashCurrentPackage(except?: StorageDocument): void {
    if (!pkgStorage || !pkgData || pkgStorage === except) return;
    stashed.set(pkgStorage, {
      data: pkgData,
      modules: knownModules,
      summary: state().pkg,
      sheets: usePackageStore.getState(),
      sharedSheet: useSheetStore.getState(),
    });
  }
  /** Makes the package of `storage` the one the panel and the saves work on. */
  function switchPackage(storage: StorageDocument): void {
    if (storage === pkgStorage) return;
    const other = stashed.get(storage);
    if (!other) return;
    stashCurrentPackage(storage);
    stashed.delete(storage);
    pkgStorage = storage;
    pkgData = other.data;
    knownModules = other.modules;
    usePackageStore.setState(other.sheets, true);
    useSheetStore.setState(other.sharedSheet, true);
    state().setPackage(other.summary);
    refreshPackageContext();
  }
  /** The package a document belongs to becomes the current one (before its files are read). */
  function ensurePackageOf(docId: string): void {
    const storage = storages.get(docId);
    if (storage && stashed.has(storage)) switchPackage(storage);
  }
  store.subscribe((s, before) => {
    if (s.activeId !== before.activeId) ensurePackageOf(s.activeId);
  });

  async function refreshRecent(): Promise<void> {
    if (!platform.storage.capabilities.recent) return;
    try {
      state().setRecent([...(await platform.storage.recent())]);
    } catch {
      // The list is a convenience: a failing one stays as it was.
    }
  }
  async function openRecent(id: string): Promise<void> {
    try {
      await takeIn(await platform.storage.openRecent(id));
    } catch (error) {
      // The file is gone or may not be read now: the entry leaves the list and the author is told.
      void platform.storage.forgetRecent(id).then(refreshRecent);
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
      focusDocument();
    }
  }

  /**
   * Opens the tabs a recovery copy names, in their order, and makes the one that was active the
   * active tab again (schil.md §7, addendum). A tab whose file is gone is left out. Returns false
   * when none could be opened: the package then opens as any package does.
   */
  function reopenTabs(tabs: RecoveryTabs): boolean {
    const openRef = (ref: string): boolean => {
      if (ref === PACKAGE_TAB_REF) openPackageList();
      else if (ref === SHEET_TAB_REF) openSharedSheet();
      else {
        const summary = state().pkg?.items.find((i) => i.id === ref);
        if (summary) openItem(summary);
        // a section file that was open as a tab of its own
        else if (pkgData?.files.some((f) => f.path === ref)) openSectionFile(ref);
        else return false;
      }
      return true;
    };
    const opened = tabs.open.filter(openRef);
    if (opened.length === 0) return false;
    if (tabs.active !== null && opened.includes(tabs.active)) openRef(tabs.active);
    return true;
  }

  function showPackage(
    opened: OpenedPackage,
    opts: { made?: boolean; list?: boolean; convertedFrom?: string; restored?: boolean } = {},
  ): void {
    stashCurrentPackage(opened.document);
    void refreshRecent();
    pkgStorage = opened.document;
    pkgData = opened.data;
    // A window that crashed a moment ago only counts as gone after a while: look again now.
    void loadRecoveredDrafts().catch(() => undefined);
    rememberSaved(pkgStorage, pkgData);
    // ---- 10 package ---- what arrived is reported once, and stays on the packing list
    // A package made here has not arrived from anywhere: no arrival report.
    const built = opts.made ? null : buildArrivalReport(opened.data.files, opened.document.name);
    // What was converted is QTI 3.0.1 already: the report must not say it "was made for" that.
    const arrival =
      built && opts.convertedFrom ? { ...built, convertedFrom: opts.convertedFrom } : built;
    usePackageStore.getState().reset(arrival);
    // Several files without a readable packing list: what can be read is shown, and the teacher is told why
    // there is no packing list (impl§6.1) instead of finding out when something does not work.
    if (!opts.made && opened.data.files.length > 1 && !cp.openPackageData(opened.data).opened) {
      const message = ir('noPackingList');
      void platform.dialogs.message({ title: 'QTI 3 Editor', message, kind: 'warning' });
      announce(message);
    }
    knownModules = scanModules(opened.data); // ---- 3c pci ----
    refreshPackageContext();
    state().setPackage({
      name: opened.document.name,
      where: opened.document.location ?? '',
      items: summarisePackage(opened),
    });
    // After a crash the package comes back as it was left, like a document in Word.
    if (opened.tabs && reopenTabs(opened.tabs)) return;
    const only = state().pkg?.items.length === 1 ? state().pkg?.items[0] : undefined;
    // A converted package is new and unsaved (ADR 0063): it always gets a tab, which carries the import
    // bar and is where opening the original again goes.
    if (
      opts.list !== false &&
      (opts.convertedFrom !== undefined || packageNeedsLook(opened.data.files, arrival))
    )
      openPackageList(); // ---- 10 package ----
    else if (only)
      openItem(only); // a file with one question opens as that question, like a document in Word
    else if (state().docs.length > 0 || opts.restored)
      openPackageList(); // with other tabs open, or unsaved work, the package has a tab to come back to
    else
      focusSoon(
        () => document.querySelector<HTMLElement>('[data-region="package"] [role="treeitem"]'),
        focusDocument,
      );
  }

  /**
   * PKG-04, "Use the title of the question": the name of the question in the package list becomes
   * the title of the question (the question is leading). One step of the package.
   */
  function useTitleInLabel(docId: string, from: string, to: string): boolean {
    if (!pkgData) return false;
    const opened = cp.openPackageData(pkgData).opened?.package;
    if (!opened) return false;
    cp.followItemTitle(opened, pathOfDoc(docId), from, to);
    const manifest = cp
      .toPackageData(opened, { finalize: false })
      .data.files.find((f) => f.path === 'imsmanifest.xml');
    if (!manifest || manifest.bytes === pkgData.files.find((f) => f.path === manifest.path)?.bytes)
      return false;
    setPackageFiles(new Map([[manifest.path, manifest.bytes]]), docId, `label-title-${docId}`);
    page.refresh(docId); // PKG-04 is checked on the page: look again with the new label
    return true;
  }

  // ---- 9 shared ---- the package sheet (ADR 0050)
  /** The files of the open package as they are now (with the sheet's changes), or null. */
  const packageData = (): PackageData | null => pkgData;
  /**
   * Writes files into the open package (`null` removes one) as one change of `docId`, the package
   * sheet. The sheet does not change a question that is open in a tab.
   */
  function setPackageFiles(
    files: ReadonlyMap<string, Uint8Array | null>,
    docId: string,
    changeKey: string,
  ): void {
    if (!pkgData) return;
    // A changed file keeps its place (the sheet's rows follow the order of the files); new ones
    // come last, removed ones go.
    const known = new Set(pkgData.files.map((f) => f.path));
    const kept = pkgData.files.flatMap((f) => {
      if (!files.has(f.path)) return [f];
      const bytes = files.get(f.path);
      return bytes ? [{ path: f.path, bytes }] : [];
    });
    const added = [...files].flatMap(([path, bytes]) =>
      bytes && !known.has(path) ? [{ path, bytes }] : [],
    );
    pkgData = followAllTitles(createPackageData([...kept, ...added]));
    refreshPackageContext();
    state().update(docId, () => undefined, changeKey);
    refreshPackageSummary(); // ---- 10 package ----
    // ---- 9 shared ---- the tab of a shared text follows its title (walkthrough H6)
    for (const d of state().docs) {
      const bytes = d.view === 'sharedText' ? files.get(pathOfDoc(d.id)) : undefined;
      const title = bytes ? stimulusTitle(cp.bytesToText(bytes)) : null;
      if (title !== null && title !== d.attrs.title)
        state().update(d.id, (doc) => {
          doc.attrs.title = title;
        });
    }
  }
  /** ---- 9 shared ---- The files of the open package as they were last opened or saved. */
  const savedFiles = new WeakMap<StorageDocument, ReadonlySet<string>>();
  const rememberSaved = (storage: StorageDocument | null, data: PackageData): void => {
    if (storage) savedFiles.set(storage, new Set(data.files.map((f) => f.path)));
  };
  /**
   * ---- 9 shared ---- Whether the file at `path` is in the open package as it was opened or last
   * saved; a shared text that is not yet saved takes its identifier from its title (walkthrough H6).
   */
  const isSavedFile = (path: string): boolean =>
    pkgStorage ? (savedFiles.get(pkgStorage)?.has(path) ?? false) : false;
  // ---- ADR 0062 §2c ---- the journal reads and writes the files of the open package
  let journalWrites = 0;
  journal.connect({
    read: (path, docId) =>
      media.files(docId).get(path) ??
      pkgData?.files.find((f) => f.path === path)?.bytes ??
      besideOf(docId).get(path) ??
      null,
    write: (files, docId) => {
      // A picture chosen for this question lives on the media shelf until Save, not in the package.
      const own = new Map<string, Uint8Array | null>();
      const rest = new Map<string, Uint8Array | null>();
      for (const [path, bytes] of files) (media.owns(docId, path) ? own : rest).set(path, bytes);
      for (const [path, bytes] of own) media.set(docId, path, bytes);
      if (rest.size === 0) return;
      // Every restore is a change of its own: a counter, not the time (two in one millisecond).
      journalWrites += 1;
      setPackageFiles(rest, docId, `journal-${String(journalWrites)}`);
    },
    // After the page has said "Undone.": what stayed as it was is what the author must hear.
    skipped: (paths) => {
      window.setTimeout(() => {
        announce(sharedT('undo.skipped', { files: paths.join(', ') }));
      }, 0);
    },
    // The manifest as Save leaves it (finalised) is still the manifest the action wrote.
    equivalent: (path, a, b) => {
      if (path !== cp.MANIFEST_PATH || !pkgData) return false;
      const finalised = (manifest: Uint8Array): string | null => {
        const files = pkgData?.files.filter((f) => f.path !== path) ?? [];
        const opened = cp.openPackageData(createPackageData([...files, { path, bytes: manifest }]))
          .opened?.package;
        const out = opened
          ? cp.toPackageData(opened).data.files.find((f) => f.path === path)
          : undefined;
        return out ? cp.bytesToText(out.bytes) : null;
      };
      try {
        const left = finalised(a);
        return left !== null && left === finalised(b);
      } catch {
        return false;
      }
    },
    openTabOf: (path, docId) => {
      const open = state().docs.find(
        (d) => d.id !== docId && storages.get(d.id) === pkgStorage && pathOfDoc(d.id) === path,
      );
      return open ? open.attrs.title || titleFromPath(path) : null;
    },
    openInTab: (title) => {
      window.setTimeout(() => {
        announce(packageT('undo.openInTab', { title }));
      }, 0);
    },
  });
  /**
   * ADR 0062 §2c: an action in the tab `docId` also changed these files of the package. The tab
   * gets one step for it, so Ctrl+Z there puts the files back (and Ctrl+Y brings them again). Call
   * it after the files are written. False when the tab has no page to hold the step.
   * `markId`: the action made its step of the page already, with this journal mark in it (from
   * `undoJournal.newId()`, given to `editItem`, `replaceItem` or `runPage`); without one the files
   * get a step of their own.
   */
  function recordFiles(docId: string, patch: FilesPatch, markId?: string): boolean {
    const id = markId ?? page.markStep(docId);
    return id !== null && journal.record(docId, id, patch);
  }
  /**
   * Runs a change of a page whose picture was put on the media shelf by the same dialog (`files`:
   * the shelf before and after): one step of that page, with the file tied to it (ADR 0062 §2c,
   * G8). `change` gets the journal mark to put in its step; without files it gets none.
   */
  function runWithFiles(
    docId: string,
    files: FilesPatch | null,
    change: (opts: { markId?: string }) => CommandResult | null,
  ): CommandResult | null {
    if (!files || (files.before.size === 0 && files.after.size === 0)) return change({});
    const markId = journal.newId();
    const result = change({ markId });
    if (result?.ok) recordFiles(docId, files, markId);
    return result;
  }
  const runPageWithFiles = (
    docId: string,
    id: PageCommandId,
    args: Record<string, unknown>,
    files: FilesPatch | null,
  ): CommandResult | null => runWithFiles(docId, files, (opts) => page.run(docId, id, args, opts));
  /** ---- 10 package ---- The tree of the package panel follows a rename, a move or a new file. */
  function refreshPackageSummary(): void {
    const summary = state().pkg;
    if (summary && pkgData)
      state().setPackage({ ...summary, items: summarisePackage({ data: pkgData }) });
  }
  /** ---- 10 package ---- View › Packing list (Ctrl+Shift+P): one tab for the open package. */
  /** The open item as a line of the packing list: its path (the id of its tab) and its resource. */
  function itemLine(): { path: string; resource: string } | null {
    const id = doc()?.id;
    const pkg = pkgData ? cp.openPackageData(pkgData).opened?.package : undefined;
    const resource = id && pkg ? indexPackage(pkg).byPath.get(id)?.resource : undefined;
    return id && resource ? { path: id, resource } : null;
  }
  /** Opens the packing list at the label of the open item (Item > Metadata, Mark as draft). */
  function showItemLabel(
    then?: (path: string, resource: string) => void,
    target = '[data-label-owner]',
  ): void {
    const line = itemLine();
    if (!line) {
      announce(packageT(pkgData ? 'noItemLine' : 'noPackage'));
      return;
    }
    openPackageList();
    const list = usePackageStore.getState();
    list.patch({ open: { ...list.list.open, [line.path]: true }, row: line.path });
    then?.(line.path, line.resource);
    focusSoon(
      () =>
        document.querySelector<HTMLElement>(
          `[data-line-card="${CSS.escape(line.path)}"] ${target}`,
        ),
      undefined,
    );
  }
  /** Item > Metadata: the label of the open item, in the packing list. */
  function openItemMetadata(): void {
    showItemLabel();
  }
  /** Item > Set label status to draft: `lifeCycle/status` of the open item (not the editor's to-do notes). */
  function markItemLabelDraft(): void {
    showItemLabel((path, resource) => {
      const changed = packageEditOf(
        {
          packageData,
          announce,
          setPackageFiles,
          inOpenPackage: (docId) => storages.get(docId) === pkgStorage,
          pathOfDoc,
          packageTabId,
        },
        state().docs,
      )((pkg) => {
        cp.markAsDraft(pkg, [{ resource }]);
      }, `label.status:${resource}`);
      announce(packageT(changed ? 'draftMarked' : 'draftAlready', { path }));
    }, '[data-control-id="label.status"]');
  }
  function openPackageList(): void {
    // Before the first save: what is in the unsaved package, and Save as (ux P1-2).
    if (!pkgData && !state().docs.some((d) => !isPackageView(d.view))) {
      announce(packageT('noPackage'));
      return;
    }
    const tabId = packageTabId();
    const fresh = !state().docs.some((d) => d.id === tabId);
    if (!fresh) state().activate(tabId);
    else {
      state().newItem({ id: tabId, title: packageT('tabTitle') });
      state().update(tabId, (d) => {
        d.view = 'package';
      });
      if (pkgStorage) attach(tabId, pkgStorage);
    }
    focusView('package', tabId, fresh);
  }
  /** View › *Package sheet* (Ctrl+Shift+K): one tab for the open package. */
  function openSharedSheet(): void {
    // Before the first save the open items form an unsaved package: the sheet shows what is in it
    // and Save as (ux P1-2). Without any open item there is no package at all.
    if (!pkgData && !state().docs.some((d) => !isPackageView(d.view))) {
      announce(sharedT('noPackage'));
      return;
    }
    const tabId = sharedTabId();
    if (state().docs.some((d) => d.id === tabId)) state().activate(tabId);
    else {
      state().newItem({ id: tabId, title: sharedT('title') });
      state().update(tabId, (d) => {
        d.view = 'shared';
      });
      if (pkgStorage) attach(tabId, pkgStorage);
    }
    focusView('shared', tabId);
  }

  /** "Open the file": a section file of the package opens as a tab of its own (ontwerpvraag 12.2). */
  function openSectionFile(path: string): void {
    if (!pkgData?.files.some((f) => f.path === path)) return;
    openItem({
      id: path,
      title: titleFromPath(path),
      folder: treeFolder(path),
      draft: false,
      kind: 'test',
    });
  }

  /** "Show where it is used": a test opens with the section ref of the file selected. */
  function openTestAtSectionFile(testPath: string, filePath: string): void {
    const summary = state().pkg?.items.find((i) => i.id === testPath);
    if (!summary) return;
    openItem(summary);
    selectSectionRef(docIdForPath(testPath), filePath);
  }

  /** The tests of the open package that refer to a section file (package paths and titles). */
  function sectionFileUsers(path: string): { path: string; title: string }[] {
    const out: { path: string; title: string }[] = [];
    for (const item of state().pkg?.items ?? []) {
      if (item.kind !== 'test') continue;
      const text = packageText(item.id);
      if (text === null) continue;
      try {
        const refs = cp.documentReferences(parseDocument(text), item.id);
        if (refs.documents.includes(path)) out.push({ path: item.id, title: item.title });
      } catch {
        // an unreadable test refers to nothing we can show
      }
    }
    return out;
  }

  function openItem(summary: PackageItemSummary): void {
    // The same path in another package is a tab of its own.
    const item = { ...summary, id: docIdForPath(summary.id) };
    const existed = state().docs.some((d) => d.id === item.id);
    if (!existed) {
      const file = pkgData?.files.find((f) => f.path === summary.id);
      const source = file ? cp.bytesToText(file.bytes) : null;
      // ---- 8 test ---- a test opens in the outline
      const test = source ? tryReadTest(source) : null;
      if (test) {
        state().openSummary(item, { title: registerTest(item.id, test, summary.id) });
        state().update(item.id, (d) => {
          d.view = 'test';
        });
        if (pkgStorage) attach(item.id, pkgStorage);
        focusView('test', item.id);
        return;
      }
      // ---- 9 shared ---- a shared text opens on a page of its own (ux P1-2)
      // ADR 0019 point 3: an included file has the same page as a shared text.
      if (item.kind === 'stimulus' || item.kind === 'fragment') {
        const title = source ? stimulusTitle(source) : null;
        state().openSummary(item, { title: title ?? item.title });
        state().update(item.id, (d) => {
          d.view = 'sharedText';
        });
        if (pkgStorage) attach(item.id, pkgStorage);
        focusView('sharedText', item.id);
        return;
      }
      const parsed = source ? tryParseItem(source) : null;
      const base = emptyAttrs();
      const attrs = { ...base, ...(parsed ? attrsFromItem(parsed) : { title: item.title }) };
      itemCounter += 1;
      state().openSummary(item, attrs);
      page.register(
        item.id,
        parsed ?? newItemDocument(`item-${String(itemCounter)}`, attrs),
        null,
        parsed ? source : null, // ---- 3c pci ----
      );
      if (pkgStorage) attach(item.id, pkgStorage);
    } else state().openSummary(item);
    focusView('page', item.id);
  }

  /**
   * The recovered entries, each of a loose question called by its first line of text instead of the
   * "Untitled item" it was created with (the recovery copy keeps that name). Reading only: the entry
   * stays where it is until the author opens or discards it.
   */
  async function nameRecovered(entries: readonly RecoverySummary[]): Promise<RecoverySummary[]> {
    return Promise.all(
      entries.map(async (entry) => {
        const loose = entry.title === UNTITLED_ITEM;
        const isPackage = entry.format === 'zip' || entry.format === 'folder';
        if (!loose && !isPackage) return entry;
        try {
          const full = await platform.recovery.load(entry.id);
          if (!full) return entry;
          if (loose) {
            const file = full.data.files.find((f) => f.path === ITEM_FILE);
            const name = file ? untitledItemName(file.bytes) : '';
            return name && name !== UNTITLED_ITEM ? { ...entry, title: name } : entry;
          }
          // A package: the heading names the questions that were open, the one in front first, with
          // the package they are in (K5). One name alone would read as the only work that is kept.
          const open = full.tabs ? [full.tabs.active, ...full.tabs.open] : [];
          const names = [...new Set(open)].flatMap((path) => {
            const file = full.data.files.find((f) => f.path === path);
            const found = file ? untitledItemName(file.bytes) : '';
            return found ? [found] : [];
          });
          const name =
            names.length > 3
              ? i18n.t('start.recoveredMore', {
                  names: names.slice(0, 2).join(', '),
                  count: names.length - 2,
                })
              : names.join(', ');
          return name
            ? { ...entry, title: i18n.t('start.recoveredIn', { name, package: entry.title }) }
            : entry;
        } catch {
          return entry;
        }
      }),
    );
  }

  function showRecoveredPackage(restored: OpenedPackage, entry: RecoverySummary): void {
    showPackage(restored, { restored: true });
    const pkg = state().pkg;
    if (!pkg) return;
    // Who had a first save before the crash is not asked for a name again.
    for (const ref of restored.tabs?.asked ?? []) titleAsked.add(docIdForPath(ref));
    // Never saved: called after its question, as Start offered it.
    if (restored.document.location === null && restored.document.name === UNTITLED_ITEM)
      state().setPackage({ ...pkg, name: entry.title });
  }

  /** What Start offers as one: opened one after the other, in the order they were worked on. */
  async function openRecoveredGroup(entries: readonly RecoverySummary[]): Promise<void> {
    for (const entry of entries) await openRecovered(entry);
  }

  async function openRecovered(entry: RecoverySummary): Promise<void> {
    try {
      const restored = await platform.storage.restore(entry.id);
      state().setRecovered(state().recovered.filter((e) => e.id !== entry.id));
      if (!restored) {
        // Another window opened or discarded it after this Start tab was shown (ADR 0013).
        void platform.dialogs.message({ title: 'QTI 3 Editor', message: ir('recoveryTaken') });
        focusStartTile();
        return;
      }
      restoredStorages.add(restored.document);
      const kept = restoredBeside(restored);
      if (kept) besides.set(restored.document, kept);
      // A copy with a packing list is a package, whatever its files are called.
      const listed = restored.data.files.some((f) => f.path === cp.MANIFEST_PATH);
      // ---- 8 test ----
      const loose = restored.tabs?.loose;
      const testFile = listed ? undefined : restored.data.files.find((f) => f.path === TEST_FILE);
      const test = testFile ? tryReadTest(cp.bytesToText(testFile.bytes)) : null;
      if (test) {
        const id = state().openFromAttrs({});
        state().update(id, (d) => {
          d.attrs.title = registerTest(id, test, TEST_FILE);
          d.view = 'test';
        });
        attach(id, restored.document);
        focusView('test', id);
        return;
      }
      // A loose item opens as that item. A package opens with all its items, even when its first
      // question happens to be called ITEM_FILE too.
      // A new item with a picture was written as a package of one: it comes back as the item it was.
      const file =
        listed && !loose ? undefined : restored.data.files.find((f) => f.path === ITEM_FILE);
      const source = file ? cp.bytesToText(file.bytes) : '';
      const parsed = file ? tryParseItem(source) : null;
      if (!parsed) {
        showRecoveredPackage(restored, entry);
        return;
      }
      const attrs = attrsFromItem(parsed);
      const id = state().openFromAttrs(
        attrs,
        freeDocPath(`${slugOf(attrs.title?.trim() ?? '')}.xml`),
      );
      madeLoose.add(id);
      for (const f of restored.data.files)
        if (loose?.includes(f.path)) media.set(id, f.path, f.bytes); // ---- media ----
      page.register(id, parsed, null, source); // ---- 3c pci ----
      attach(id, restored.document);
      focusView('page', id);
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
      focusStartTile();
    }
  }

  async function discardRecovered(entry: RecoverySummary): Promise<void> {
    await platform.recovery.discard(entry.id);
    dropDraftsOfCopy(entry.id);
    state().setRecovered(state().recovered.filter((e) => e.id !== entry.id));
    focusStartTile();
  }

  // ---- saving ----
  /**
   * What the Save dialog offers as the name: the file it was saved as, else the name of the question
   * as the package tree shows it (title, else first line of text), made fit for a file name.
   */
  const suggestedName = (d: Doc) => {
    const stored = storages.get(d.id)?.name;
    if (stored !== undefined && stored !== UNTITLED_ITEM) return stored;
    const named = fileNameFrom(itemNameOf(d.id) ?? d.attrs.title);
    return named || stored || UNTITLED_ITEM;
  };

  /** Handles what `save` and `saveAs` report. `needs-save-as` opens the Save package dialog. */
  function afterSave(outcome: SaveOutcome): boolean {
    if (outcome.kind === 'needs-save-as') {
      askSaveAs();
      return false;
    }
    if (outcome.kind === 'saved' || outcome.kind === 'downloaded') {
      // The file is now one of the recent ones: Start shows it when the author closes the document.
      void refreshRecent();
      return true;
    }
    return false;
  }

  // ---- ADR 0057 aanvulling ---- the first save of new items makes the open package
  /** "question.xml", else "question-2.xml"...: an id of a new item that is also a free package path. */
  function freeDocPath(base: string): string {
    const taken = new Set([
      ...state().docs.map((d) => d.id),
      ...(pkgData?.files ?? []).map((f) => f.path),
    ]);
    if (!taken.has(base)) return base;
    for (let n = 2; ; n += 1) {
      const id = base.replace(/\.xml$/, `-${String(n)}.xml`);
      if (!taken.has(id)) return id;
    }
  }
  /** An open item in no package: a page of its own and a storage of its own. */
  const isLooseItem = (id: string): boolean => {
    const d = state().docs.find((x) => x.id === id);
    return (
      d !== undefined &&
      d.view !== 'test' &&
      d.view !== 'shared' &&
      d.view !== 'sharedText' &&
      d.view !== 'package' &&
      madeLoose.has(id) &&
      page.currentItem(id) !== null &&
      storages.has(id) &&
      storages.get(id) !== pkgStorage
    );
  };
  /** A new test made while there is no package: it belongs to the unsaved questions. */
  const isLooseTest = (id: string): boolean =>
    /^qe-test(?:-\d+)?\.xml$/.test(id) &&
    isTestTab(id) &&
    storages.has(id) &&
    storages.get(id) !== pkgStorage;
  const looseItemIds = (): string[] =>
    state()
      .docs.map((d) => d.id)
      .filter(isLooseItem);
  /** The questions of the package that has not been saved yet, for "Add items" (none with a package). */
  const looseItems = (): { id: string; title: string }[] =>
    pkgData ? [] : looseItemIds().map((id) => ({ id, title: itemNameOf(id) ?? '' }));
  /** The files of the package that has not been saved yet, for a test that plays its questions. */
  const looseData = (): PackageData | null => {
    const ids = pkgData ? [] : looseItemIds();
    return ids.length > 0 ? newPackageData(ids) : null;
  };

  /**
   * The items that form the new package when `docId` is saved first: without an open package, the
   * item and every other open item that is in no package (the tree shows them as one unsaved
   * package). Each is stored under its id. Null when the save makes no package (an XML file).
   */
  function newPackageOf(docId: string, format: PackageFormat | null): string[] | null {
    if (format === 'xml') return null;
    // Next to an open package, a new document makes a package of itself alone: saving it never takes
    // that package or another new document along (ADR 0057, aanvulling 2026-12-24).
    if (pkgData) {
      const storage = storages.get(docId);
      const alone =
        (isLooseItem(docId) || isLooseTest(docId)) && !!storage && !stashed.has(storage);
      return alone ? [docId] : null;
    }
    const items = looseItemIds();
    // The new tests go along (walkthrough step 11), after the questions: the first one names the package.
    const tests = state()
      .docs.map((d) => d.id)
      .filter(isLooseTest);
    if (!isLooseItem(docId) && !(isLooseTest(docId) && items.length > 0)) return null;
    return [...items, ...tests];
  }
  /**
   * The unsaved package as the first save would write it, its new tests included: what "to do" is
   * counted on before anything was saved. Null with a package, or without a new document.
   */
  const unsavedData = (): PackageData | null => {
    if (pkgData) return null;
    const tests = state()
      .docs.map((d) => d.id)
      .filter(isLooseTest);
    const ids = [...looseItemIds(), ...tests];
    return ids.length > 0 ? newPackageData(ids) : null;
  };
  /** The files of the new package: the items with their chosen media, and a manifest. */
  function newPackageData(ids: readonly string[], name?: string): PackageData {
    // Listed one by one: files without a packing list are no package, and only a single one can
    // be read as one (`openPackageData`).
    const listed = cp.createEmptyPackage();
    for (const id of ids) {
      const test = testFileOf(id, true);
      if (test) {
        const identifier = test.path.replace(/\.xml$/i, '');
        cp.addTest(listed, test.xml, { path: test.path, identifier });
        continue;
      }
      const item = page.currentItem(id);
      if (!item) continue;
      const resource = cp.addItem(listed, item, { path: id });
      // As a save of the item writes it.
      listed.files.set(resource.href ?? id, cp.textToBytes(itemToXml(item)));
    }
    let data = createPackageData(cp.toPackageData(listed).data.files);
    for (const id of ids) data = packageDataWithMedia(data, id, media.files(id)).data;
    const opened = cp.openPackageData(data).opened?.package;
    if (!opened) return data;
    // The package is named after what the teacher called it (or the first question), not "PKG-qe-item".
    const first = ids[0];
    const firstItem = first === undefined ? null : page.currentItem(first);
    const named =
      (first === undefined
        ? ''
        : state()
            .docs.find((d) => d.id === first)
            ?.attrs.title.trim()) ||
      (firstItem ? itemName(firstItem) : '') ||
      name ||
      '';
    cp.setPackageProperties(opened, { identifier: `PKG-${slugOf(named, 'package')}` });
    return createPackageData(cp.toPackageData(opened).data.files);
  }
  /** What a package is called: the file or folder it was saved as, else the name it was made with. */
  const packageNameOf = (storage: StorageDocument): string => {
    const base = (storage.location ?? '').split(/[\\/]/).filter(Boolean).pop() ?? '';
    const name = base.replace(/\.(zip|xml)$/i, '');
    return name === '' ? storage.name : name;
  };
  /** After the save: the saved package is the open package; its items share its storage. */
  function adoptPackage(ids: readonly string[], storage: StorageDocument, data: PackageData): void {
    stashCurrentPackage(storage);
    // The packing list and the sheet of the package that was in front stay with that package.
    if (pkgStorage && pkgStorage !== storage) {
      usePackageStore.getState().reset(null);
      resetSheet();
    }
    pkgStorage = storage;
    pkgData = data;
    rememberSaved(storage, data);
    knownModules = scanModules(data); // ---- 3c pci ----
    for (const id of ids) {
      const own = storages.get(id);
      if (own && own !== storage) {
        attach(id, storage);
        void own.close();
      }
      media.forget(id); // the chosen media are files of the package now
      page.markSaved(id);
    }
    refreshPackageContext();
    state().setPackage({
      name: packageNameOf(storage),
      where: storage.location ?? '',
      items: summarisePackage({ data }),
    });
    // The sheet and the packing list of the unsaved package are now those of this package (ux P1-2).
    for (const [unsaved, id] of [
      [`${SHARED_SHEET_ID}:0`, sharedTabId()],
      [`${PACKAGE_TAB_ID}:0`, packageTabId()],
    ] as const) {
      if (!state().docs.some((d) => d.id === unsaved)) continue;
      state().set({
        docs: state().docs.map((d) => (d.id === unsaved ? { ...d, id } : d)),
        ...(state().activeId === unsaved ? { activeId: id } : {}),
      });
      attach(id, storage);
    }
  }
  /** A save through the storage of the open package: the package is now what was saved. */
  function savedInPackage(storage: StorageDocument, data: PackageData): void {
    if (storage !== pkgStorage || !pkgData) return;
    pkgData = data;
    // The chosen media are files of the package now: Ctrl+Z of their step takes them out of the
    // package, not only off the shelf (ADR 0062 §2c, G8).
    for (const id of tabsOf(storage)) media.forget(id);
    rememberSaved(storage, data);
    refreshPackageContext();
    refreshPackageSummary();
    // The first save of a new package gave it a name and a place: the panel says so at once.
    const summary = state().pkg;
    if (summary)
      state().setPackage({
        ...summary,
        name: packageNameOf(storage),
        where: storage.location ?? '',
      });
  }

  /**
   * The one file of a package that holds one question and nothing besides its packing list: what
   * "This item only (.xml)" writes (a converted item has a packing list, the .xml has not).
   */
  function singleXmlOf(data: PackageData, docId?: string): PackageData | null {
    // The files next to a loose .xml are there already: the .xml is written alone (besideFiles.ts).
    const beside = docId === undefined ? new Map<string, Uint8Array>() : besideOf(docId);
    const rest = data.files.filter((f) => f.path !== 'imsmanifest.xml' && !beside.has(f.path));
    return rest.length === 1 && rest[0]?.path.toLowerCase().endsWith('.xml')
      ? createPackageData(rest)
      : null;
  }
  const dataFor = (format: PackageFormat | null, data: PackageData, docId: string): PackageData =>
    format === 'xml' ? (singleXmlOf(data, docId) ?? data) : data;

  /**
   * A question with a picture or file of its own does not fit in one .xml: say so and ask where to
   * save the package. True when nothing may be written.
   */
  async function askZipInstead(format: PackageFormat | null, data: PackageData): Promise<boolean> {
    if (format !== 'xml' || data.files.length <= 1) return false;
    const message = ir('saveAsZipNeeded');
    announce(message);
    await platform.dialogs.message({ title: 'QTI 3 Editor', message });
    askSaveAs('zip');
    return true;
  }

  async function runSave(docId: string): Promise<boolean> {
    const storage = storages.get(docId);
    if (!storage) return false;
    try {
      const fresh = storage.status.kind === 'never' || storage.status.kind === 'kept-never';
      const group = fresh ? newPackageOf(docId, null) : null;
      const data = group
        ? newPackageData(group)
        : dataFor(storage.format, packageDataOf(docId), docId);
      if (!group && (await askZipInstead(storage.format, data))) return false;
      const ok = afterSave(await storage.save(data));
      if (ok && group) adoptPackage(group, storage, data);
      else if (ok) savedInPackage(storage, data);
      if (ok) markPackageSaved(storage);
      return ok;
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
      return false;
    }
  }

  /** The last Save as that started; closing the window waits for it (the dialog is gone before it ends). */
  let lastSaveAs: Promise<boolean> | null = null;
  function performSaveAs(docId: string, name: string, format: PackageFormat): Promise<boolean> {
    lastSaveAs = writeAs(docId, name, format);
    return lastSaveAs;
  }

  async function writeAs(docId: string, name: string, format: PackageFormat): Promise<boolean> {
    const storage = storages.get(docId);
    if (!storage) return false;
    try {
      const group = newPackageOf(docId, format);
      const data = group
        ? newPackageData(group, name)
        : dataFor(format, packageDataOf(docId), docId);
      if (!group && (await askZipInstead(format, data))) return false;
      const outcome = await storage.saveAs({ name, format }, data);
      const ok = outcome.kind === 'saved' || outcome.kind === 'downloaded';
      if (ok) void refreshRecent(); // Save as does not go through `afterSave`
      if (ok && group) adoptPackage(group, storage, data);
      else if (ok) savedInPackage(storage, data);
      if (ok) markPackageSaved(storage);
      return ok;
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
      return false;
    }
  }

  /** The Save button of "Name this item": the title is the item's, then the save goes on. */
  function saveItemTitled(title: string): void {
    const current = doc();
    const clean = title.trim();
    if (!current || clean === '') return;
    setAttrs(current.id, { title: clean }, 'attr-title');
    void save();
  }

  /**
   * Sets attributes of the item (title, language, ...). For an item with a page that is a step of
   * its history (ADR 0062); for the rest (a test, a shared text) the document is changed as it was.
   */
  function setAttrs(docId: string, patch: Partial<ItemAttributes>, changeKey: string): void {
    if (page.setAttrs(docId, patch, changeKey)) return;
    state().update(
      docId,
      (d) => {
        Object.assign(d.attrs, patch);
      },
      changeKey,
    );
  }

  async function save(): Promise<void> {
    const current = doc();
    if (!current) return;
    // The first save of an item that has no title and belongs to an open package asks for one, as the
    // export does (walkthrough H8):
    // otherwise the package lists "Untitled item" until the author finds the field in Properties.
    if (
      current.view === 'page' &&
      current.attrs.title.trim() === '' &&
      page.currentItem(current.id) !== null &&
      pkgData !== null &&
      storages.get(current.id) === pkgStorage &&
      !titleAsked.has(current.id)
    ) {
      titleAsked.add(current.id); // once: an author who leaves it empty is not asked at every save
      state().setDialog({ kind: 'saveTitle' });
      return;
    }
    const status = storages.get(current.id)?.status;
    if (
      !env.canSaveInPlace &&
      status?.kind === 'kept-never' &&
      !flags.get(FLAG_SKIP_DOWNLOAD_EXPLAIN)
    ) {
      state().setDialog({ kind: 'download' });
      return;
    }
    // ---- 3c pci ---- a file with a custom question: show what changes first (overige.md 6.3).
    const diff = page.pciDiff(current.id);
    if (diff) {
      if (diff.identical) {
        announce(editorT('page.props.pci.saveNothing', { name: suggestedName(current) }));
        return;
      }
      state().setDialog({ kind: 'pciSave', docId: current.id });
      return;
    }
    if (await runSave(current.id)) {
      page.markSaved(current.id);
      focusDocument();
    }
  }

  /** The Save button of the difference dialog (overige.md 6.3). */
  async function confirmPciSave(docId: string): Promise<boolean> {
    const diff = page.pciDiff(docId);
    const ok = await runSave(docId);
    if (ok) {
      page.markSaved(docId);
      focusDocument();
    }
    return ok && diff !== null;
  }

  /**
   * The gate of "Export for delivery" and "Check package" (ADR 0013, ADR 0030): an error of the validation
   * layer, ALT-01 among them, stops the export and a dialog lists what to fix first. Saving is not
   * stopped. Returns true when the export may go on. The export commands call this before they write.
   */
  function guardExport(): boolean {
    const current = doc();
    if (!current) return false;
    // The page says "To do" while the author works; an export asks for the severity that stops it.
    page.refresh(current.id, { draft: false });
    const fresh = doc();
    if (!fresh || exportBlockers(fresh.page.problems).length === 0) {
      page.refresh(current.id);
      return true;
    }
    page.holdExportGate(current.id, true);
    state().setDialog({ kind: 'exportBlocked' });
    return false;
  }

  /**
   * The errors that stop an export, split into what the author's changes made and what was wrong
   * when the item arrived (ADR 0013, supplement of 2026-12-05). The list itself is the page's own.
   */
  function exportErrors(): { fresh: Problem[]; inherited: Problem[] } {
    const current = doc();
    if (!current) return { fresh: [], inherited: [] };
    const errors = problemsOf(current).filter((p) => p.severity === 'error');
    const left = new Map<string, number>();
    for (const p of page.newInvalid(current.id)) left.set(p.ruleId, (left.get(p.ruleId) ?? 0) + 1);
    const fresh: Problem[] = [];
    const inherited: Problem[] = [];
    for (const p of errors) {
      const n = left.get(p.ruleId) ?? 0;
      if (n > 0) {
        left.set(p.ruleId, n - 1);
        fresh.push(p);
      } else inherited.push(p);
    }
    return { fresh, inherited };
  }

  /** "Export item…": the item as XML, after the gate of {@link guardExport} (ADR 0013). */
  function exportItem(): void {
    const current = doc();
    if (!current || !guardExport()) return;
    // An item without a title is not written with `title=""`: the author names it first (like the
    // file name in Word); the title is the item's from then on.
    if (current.attrs.title.trim() === '') {
      state().setDialog({ kind: 'exportTitle' });
      return;
    }
    const item = page.currentItem(current.id);
    if (!item) return;
    const name = suggestedNameFor(current.id).replaceAll(/[^\w.-]+/g, '-') || 'item';
    const url = URL.createObjectURL(
      new Blob([itemToXml(item)], { type: 'application/xml;charset=utf-8' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.xml`;
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    announce(editorT('page.export.itemDone', { name: `${name}.xml` }));
  }

  /**
   * The files of the open package as "Export for delivery" writes them: the package with every
   * open question and test written into it, or the package that the first save of loose items makes.
   */
  function deliveryData(): PackageData | null {
    const current = doc();
    if (!current) return null;
    const loose = newPackageOf(current.id, null);
    if (loose) return newPackageData(loose);
    // Only the tabs of this package: another open package is not part of it.
    return packageDataOf(current.id);
  }

  /**
   * "Export for delivery…" and the button "Check and save as zip…" of the packing list (ADR 0013,
   * ADR 0030, ADR 0051): one function. The package goes through the gate of the validation layer
   * (every error of it, ALT-01 among them, stops it and the dialog lists them); then it is written
   * as a new zip with its manifest at a place the author chooses (`exportCopy`); the working
   * package is never touched. Save itself has no gate.
   */
  async function exportDelivery(): Promise<void> {
    // A package without an open tab: the packing list is its tab.
    if (!doc() && pkgData) openPackageList();
    const current = doc();
    if (!current) return;
    const data = deliveryData();
    if (!data) return;
    const blockers = deliveryBlockers(data);
    if (blockers.length > 0) {
      state().setDialog({ kind: 'exportBlocked', entries: blockers });
      return;
    }
    // An export is always a new file (ADR 0013): the author chooses where it goes, and the working package is
    // not written, not rebound and not marked saved.
    const storage = storages.get(current.id) ?? pkgStorage;
    if (!storage) return;
    try {
      const outcome = await storage.exportCopy({ name: `${storage.name}-delivery` }, data);
      if (outcome.kind === 'exported') {
        state().set({ exportDone: { fileName: outcome.fileName, path: outcome.location } });
        announce(
          editorT('page.export.deliveryDone', {
            name: outcome.fileName,
            place: outcome.location,
          }),
        );
      } else if (outcome.kind === 'downloaded') {
        state().set({ exportDone: { fileName: outcome.fileName, path: null } });
        announce(editorT('page.export.deliveryDownloaded', { name: outcome.fileName }));
      } else if (outcome.kind === 'in-use')
        void platform.dialogs.message({
          title: 'QTI 3 Editor',
          message: editorT('page.export.deliveryInUse', { name: outcome.fileName }),
          kind: 'warning',
        });
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
    }
  }

  /** "Show in folder" in the bar after an export (desktop). */
  async function showExportedFile(): Promise<void> {
    const path = state().exportDone?.path;
    if (!path) return;
    try {
      await platform.lifecycle.showInFolder(path);
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
    }
  }

  function dismissExportDone(): void {
    state().set({ exportDone: null });
    focusDocument();
  }

  /** The "Name this item" dialog: the title goes into the item, then the export goes on. */
  function exportItemTitled(title: string): void {
    const current = doc();
    const clean = title.trim();
    if (!current || clean === '') return;
    setAttrs(current.id, { title: clean }, 'attr-title');
    exportItem();
  }

  /**
   * Save as from the sheet of an unsaved package (ux P1-2): its first item saves, and with it every
   * open item that is in no package (ADR 0057, aanvulling 2026-12-12).
   */
  function saveUnsavedPackage(): void {
    const first = state().docs.find((d) => !isPackageView(d.view) && d.view !== 'test');
    if (!first) return;
    state().activate(first.id);
    if (env.canSaveInPlace) saveAs();
    else void save();
  }

  function saveAs(format?: PackageFormat): void {
    if (doc() && env.canSaveInPlace) askSaveAs(format);
  }

  /**
   * Asks for the name and place of the active document. On the desktop the system's own window asks
   * both, once; in the browser the app's dialog comes first (name and form), then the browser's.
   */
  function askSaveAs(format?: PackageFormat): void {
    const current = doc();
    if (!current) return;
    if (env.runtime !== 'tauri') {
      state().setDialog({ kind: 'save' });
      return;
    }
    void performSaveAs(
      current.id,
      suggestedName(current),
      format ?? suggestedFormat(current.id),
    ).then(() => {
      focusDocument();
    });
  }

  /** Whether the document can be saved as one .xml: one question, not a test with its questions. */
  function singleXmlAllowed(docId: string): boolean {
    const target = state().docs.find((d) => d.id === docId);
    if (target?.view === 'test' && looseItems().length > 0) return false;
    const pkg = state().pkg;
    return !pkg || pkg.items.length <= 1;
  }

  /** The same, looking at the files too: for the save dialog, not for a menu that redraws often. */
  const singleXmlFits = (docId: string): boolean =>
    singleXmlAllowed(docId) && singleXmlOf(packageDataOf(docId), docId) !== null;

  // ---- close the window or exit ---- one question for all the work of this window: Save / Don't save / Cancel.
  let windowClose: { finish: (ok: boolean) => void; busy: boolean } | null = null;

  /** The close guard of the platform: resolves true when the window may close (saved or not wanted), false on Cancel. */
  function confirmWindowClose(): Promise<boolean> {
    if (windowClose) return Promise.resolve(false);
    return new Promise<boolean>((resolve) => {
      const pending = {
        busy: false,
        finish: (ok: boolean) => {
          unsubscribe();
          windowClose = null;
          resolve(ok);
        },
      };
      windowClose = pending;
      // Another dialog taking the place of this one counts as Cancel, unless a Save is on its way.
      const unsubscribe = store.subscribe((s) => {
        if (!pending.busy && s.dialog?.kind !== 'closeWindow') pending.finish(false);
      });
      state().setDialog({ kind: 'closeWindow' });
    });
  }

  const unsaved = (d: Doc): boolean => d.changes > 0 || hasXmlDraft(d.id);
  /** The names of what closing this window would lose, as their tabs show them. */
  const unsavedNames = (): string[] => {
    const docs = state().docs;
    const nameOf = (d: Doc): string =>
      itemNameOf(d.id) ?? (d.attrs.title || editorT('doc.untitledItem'));
    // Two packing lists (or package sheets) are told apart by their package, as on their tabs
    // (desktop walkthrough 2026-12-25, L4).
    return docs
      .filter(unsaved)
      .map((d) =>
        (d.view === 'package' || d.view === 'shared') &&
        docs.filter((other) => other.view === d.view).length > 1
          ? i18n.t('doc.tabOfPackage', { title: nameOf(d), name: tabPackageName(d.id) })
          : nameOf(d),
      );
  };
  /** Anything in this window that closing it would lose. */
  const hasUnsavedWork = (): boolean => state().docs.some(unsaved);

  /** The window goes and the author did not want this work kept: no recovery copy stays behind. */
  async function discardUnsaved(): Promise<void> {
    const left = new Set<StorageDocument>();
    for (const d of state().docs.filter(unsaved)) {
      discardXmlDraft(d.id);
      const storage = storages.get(d.id);
      if (storage) left.add(storage);
    }
    for (const storage of left) await storage.close();
  }

  /** Saves a document by the ordinary route; when it has no place yet, waits for the Save as dialog to end. */
  async function saveForClose(docId: string): Promise<boolean> {
    state().activate(docId);
    lastSaveAs = null;
    let ok = await runSave(docId);
    if (!ok) {
      if (state().dialog?.kind === 'save') {
        await new Promise<void>((done) => {
          const off = store.subscribe((s) => {
            if (s.dialog?.kind !== 'save') {
              off();
              done();
            }
          });
        });
      }
      // No Save as started, or Cancel in the system's window: not saved.
      ok = await ((lastSaveAs as Promise<boolean> | null) ?? Promise.resolve(false));
    }
    return ok;
  }

  async function answerWindowClose(answer: 'save' | 'dont-save' | 'cancel'): Promise<void> {
    const pending = windowClose;
    if (!pending || pending.busy) return; // the dialog reports its own closing after a button: ignore it
    if (answer === 'cancel') {
      if (state().dialog?.kind === 'closeWindow') state().setDialog(null);
      pending.finish(false);
      return;
    }
    if (answer === 'dont-save') {
      pending.busy = true; // the dialog that closes now is not a Cancel
      state().setDialog(null);
      pending.finish(true);
      return;
    }
    pending.busy = true;
    state().setDialog(null);
    // Whatever goes wrong while saving, the question is answered: an exit must not wait for ever.
    let saved = false;
    try {
      saved = await saveAllForClose();
    } finally {
      pending.busy = false;
      pending.finish(saved);
    }
  }

  async function saveAllForClose(): Promise<boolean> {
    // XML typed in the XML view goes into its question first, as part of saving it.
    for (const d of state().docs.filter((x) => hasXmlDraft(x.id))) {
      state().activate(d.id);
      if (applyXmlDraft(page, d.id) === 'blocked') {
        announce(editorT('xmlEdit.closeBlocked'));
        setView('xml');
        return false;
      }
    }
    for (;;) {
      const next = state().docs.find((d) => d.changes > 0);
      if (!next) return true;
      if (!(await saveForClose(next.id))) return false;
    }
  }

  function requestClose(docId: string): void {
    const target = state().docs.find((d) => d.id === docId);
    if (!target) return;
    if (hasXmlDraft(docId)) {
      // XML typed in the XML view and not applied: Apply / Discard / Cancel (ADR 0059).
      state().activate(docId);
      state().setDialog({ kind: 'xmlClose', docId });
    } else if (target.changes > 0) {
      state().activate(docId);
      state().setDialog({ kind: 'closeConfirm', docId });
    } else void closeNow(docId);
  }

  /**
   * File > Close package: the package in front closes with all its tabs. With unsaved changes the author is
   * asked once for the whole package, as Word asks for a document.
   */
  function requestClosePackage(): void {
    if (!pkgStorage) return;
    const storage = pkgStorage;
    const mine = state().docs.filter((d) => storages.get(d.id) === storage);
    const open = mine.find((d) => d.changes > 0 || hasXmlDraft(d.id));
    if (open) {
      state().activate(open.id);
      state().setDialog({ kind: 'closePackage' });
    } else void closePackageNow();
  }

  async function closePackageNow(opts: { keepRecovery?: boolean } = {}): Promise<void> {
    const storage = pkgStorage;
    if (!storage) return;
    const ids = state()
      .docs.filter((d) => storages.get(d.id) === storage)
      .map((d) => d.id);
    for (const id of ids) await closeNow(id, { ...opts, keepStorage: true });
    stashed.delete(storage);
    if (pkgStorage === storage) {
      pkgStorage = null;
      pkgData = null;
      knownModules = [];
      state().setPackage(null);
      resetPackageList();
      refreshPackageContext();
    }
    await storage.close(opts.keepRecovery ? { keepRecovery: true } : {});
    if (state().docs.length === 0) focusStartTile();
  }

  /** What the Close package dialog says about: the name of the package in front and its unsaved changes. */
  function packageToClose(): { name: string; changes: number; docId: string | null } {
    const storage = pkgStorage;
    const mine = state().docs.filter((d) => storage !== null && storages.get(d.id) === storage);
    return {
      name: state().pkg?.name ?? '',
      changes: mine.reduce((sum, d) => sum + d.changes, 0),
      docId: mine.find((d) => d.changes > 0)?.id ?? mine[0]?.id ?? null,
    };
  }

  async function closeNow(
    docId: string,
    opts: { keepRecovery?: boolean; keepStorage?: boolean } = {},
  ): Promise<void> {
    ensurePackageOf(docId); // the sheet and list of its package are reset, not those of another
    const storage = storages.get(docId);
    storages.delete(docId);
    unsubscribers.get(docId)?.();
    unsubscribers.delete(docId);
    seenEdits.delete(docId);
    savedEdits.delete(docId);
    services.cursor.forget(docId);
    page.forget(docId);
    journal.forget(docId); // ---- ADR 0062 §2c ----
    media.forget(docId); // ---- media ----
    useScoringStore.getState().forget(docId); // ---- 4 scoring ----
    useTestStore.getState().forget(docId); // ---- 8 test ----
    docPaths.delete(docId);
    if (docId.startsWith(SHARED_SHEET_ID)) resetSheet(); // ---- 9 shared ----
    if (docId.startsWith(PACKAGE_TAB_ID)) resetPackageList(); // ---- 10 package ----
    state().closeDoc(docId);
    // Items of a package share its storage document, which stays open with the package.
    if (storage && storage !== pkgStorage && !opts.keepStorage)
      await storage.close(opts.keepRecovery ? { keepRecovery: true } : {});
    const remaining = doc();
    if (remaining)
      focusSoon(
        () =>
          services.cursor.restore(remaining.id) ? (document.activeElement as HTMLElement) : null,
        focusDocument,
      );
    else focusStartTile();
  }

  // ---- problems ----
  const problemsOf = (d: Doc | null): Problem[] => (d ? computeProblems(d) : []);

  function describeTarget(problem: Problem): void {
    state().set({ problemDescription: problem.message });
    // After focus moved: the target is described by the problem it resolves.
    window.setTimeout(() => {
      // The page may be gone by now (a closed window, or a test that ended).
      if (typeof document === 'undefined') return;
      const target = document.activeElement;
      if (target instanceof HTMLElement && target !== document.body) {
        target.setAttribute('aria-describedby', 'qe-problem-description');
        target.addEventListener(
          'blur',
          () => {
            target.removeAttribute('aria-describedby');
          },
          { once: true },
        );
      }
    }, 120);
  }

  /** Puts the selection of the page on the node a problem belongs to, and the focus in the page. */
  function selectInPage(docId: string, pos: number, focus = true): void {
    const editor = page.editor(docId);
    if (!editor) return;
    const { view } = editor;
    const node = view.state.doc.nodeAt(pos);
    const tr = view.state.tr;
    if (node && (node.isAtom || node.type.spec.selectable) && !node.isTextblock) {
      tr.setSelection(NodeSelection.create(view.state.doc, pos));
    } else if (pos <= view.state.doc.content.size) {
      tr.setSelection(
        TextSelection.near(view.state.doc.resolve(Math.min(pos + 1, view.state.doc.content.size))),
      );
    }
    view.dispatch(tr.scrollIntoView());
    if (focus) editor.focus();
  }

  /**
   * `module`: the control of Properties to stand on, for a note that is solved there. `act`: the
   * author picked this problem (not F8 or Check walking past): a question in the text opens.
   */
  function goToProblem(problem: Problem, module?: string, act = false): void {
    const current = doc();
    if (!current) return;
    describeTarget(problem);
    if (current.view !== 'page')
      state().update(current.id, (d) => {
        d.view = 'page';
      });
    const id = current.id;
    const open = (): HTMLElement | null => {
      const editor = page.editor(id);
      if (!editor) return null;
      if (problem.pos !== null) selectInPage(id, problem.pos, !module);
      const at = act && !problem.controlId ? problem.pos : null;
      if (at !== null && editor.view.state.doc.nodeAt(at)?.type.name === 'interaction_inline') {
        openChipAt(editor.view.nodeDOM(at));
        // The focus is in the popover now: that is the target, the page does not take it back.
        return document.activeElement as HTMLElement | null;
      }
      const control = module ?? problem.controlId;
      if (control) {
        state().set({ propsTab: module ? 'properties' : 'accessibility' });
        state().setPanel('properties', true);
        focusSoon(() => openedControlEl(control), focusDocument);
      }
      return editor.view.dom;
    };
    if (page.editor(id)) open();
    else focusSoon(open, focusDocument);
  }

  /**
   * The XML view with the caret on the element of a problem (ADR 0059), for a problem that no
   * button of the margin solves.
   */
  function showInXml(problem: validation.Problem): void {
    const current = doc();
    if (!current) return;
    // The editor of the view takes it from here when it is there.
    revealInXml(current.id, problem);
    // A test and a shared text have their XML in the dialog (ADR 0059).
    if (current.view === 'test' || current.view === 'sharedText')
      state().setDialog({ kind: 'editXml', docId: current.id });
    else setView('xml');
  }

  /**
   * The page shows the first place where the value of a template variable is filled in (ADR 0054
   * section 1): the first formula with its name or the first object setting with it as value.
   */
  function goToTemplateUse(name: string, flag: 'mathVariable' | 'paramVariable'): void {
    const current = doc();
    if (!current) return;
    const id = current.id;
    if (current.view !== 'page')
      state().update(id, (d) => {
        d.view = 'page';
      });
    const open = (): HTMLElement | null => {
      const editor = page.editor(id);
      if (!editor) return null;
      const pos = firstTemplateUse(editor.view.state.doc, name, flag);
      if (pos !== null) selectInPage(id, pos);
      else editor.focus();
      return editor.view.dom;
    };
    if (page.editor(id)) open();
    else focusSoon(open, focusDocument);
  }

  function check(): void {
    const checked = doc();
    if (checked) page.refresh(checked.id);
    const list = problemsOf(doc());
    state().setPanel('problems', true);
    const first = list[0];
    const current = doc();
    // Away from a question the status bar and "Not right yet" count the whole package, and Check
    // says the same numbers (walkthrough NL 26 Dec, M1).
    const pkg =
      current && packagePageScope(current.view)
        ? countedPackageNow(
            {
              packageData,
              unsavedData,
              inOpenPackage: (id) => storages.get(id) === pkgStorage,
              pathOfDoc,
              openFile,
            },
            state().docs,
          )
        : null;
    const { errors, warnings, notes, todo } = pkg
      ? attentionOf(pkg.pkg, pkg.index)
      : {
          ...countBySeverity(list),
          notes: list.filter((p) => p.severity === 'note').length,
        };
    const tips = notes - todo;
    announce(
      errors + warnings + notes === 0
        ? i18n.t('announce.checkNone')
        : i18n.t('announce.checkDone', {
            summary: [
              errors > 0 ? i18n.t('status.errors', { count: errors }) : '',
              warnings > 0 ? i18n.t('status.warnings', { count: warnings }) : '',
              todo > 0 ? i18n.t('status.todo', { count: todo }) : '',
              tips > 0 ? i18n.t('status.tips', { count: tips }) : '',
            ]
              .filter(Boolean)
              .join(', '),
          }),
    );
    if (current && first) {
      state().update(current.id, (d) => {
        d.problemCursor = 0;
      });
      goToProblem(first);
    } else {
      focusSoon(
        () => document.querySelector<HTMLElement>('[data-region="problems"]'),
        focusDocument,
      );
    }
  }

  function stepProblem(direction: 1 | -1): void {
    const current = doc();
    // ---- 10 package ---- the reports of "Not right yet" on the packing list
    if (current?.view === 'package') {
      stepPackageProblem(direction, announce);
      return;
    }
    // The check of a page runs a moment after the last change (the pause of typing): F8 right after
    // an insertion would meet the list of before and do nothing, so check now, as Check does.
    if (current) page.refresh(current.id);
    const list = problemsOf(doc());
    if (!current || list.length === 0) return;
    state().setPanel('problems', true);
    const next = (((current.problemCursor + direction) % list.length) + list.length) % list.length;
    state().update(current.id, (d) => {
      d.problemCursor = next;
    });
    const target = list[next];
    if (target) {
      // The note in the margin gets the focus (Tab goes on to its solution); the page shows the
      // place. A problem that is solved in a field of the panel goes to that field, and without
      // a margin (another view) the page itself gets the focus, as before.
      const findNote = (): HTMLElement | null =>
        document.querySelector<HTMLElement>(`[data-note="${CSS.escape(target.id)}"]`);
      if (current.view === 'page' && !target.controlId) {
        if (target.pos !== null) selectInPage(current.id, target.pos, false);
        // The panel was opened just now and the margin draws its notes a moment later: wait for the
        // note instead of leaving the focus on the page.
        focusSoon(
          () => {
            const el = findNote();
            el?.scrollIntoView({ block: 'nearest' });
            return el;
          },
          () => {
            goToProblem(target);
            return true;
          },
        );
      } else goToProblem(target);
      announce(
        i18n.t('announce.problem', {
          severity: i18n.t(severityKey(target)),
          n: next + 1,
          total: list.length,
          message: target.message,
        }),
        150,
      );
    }
  }

  /**
   * After a fix in the margin the focus is on the note at `index` (the one that followed the
   * solved note): the next F8 goes on from there, not from the first (ADR 0052, decision 3).
   */
  function afterProblemSolved(index: number): void {
    const current = doc();
    if (!current) return;
    state().update(current.id, (d) => {
      d.problemCursor = index;
    });
  }

  // ---- ADR 0059: XML typed in the XML view and not applied is kept apart from the package ----
  /**
   * What a document is called in the draft channel of the recovery store (ADR 0059, addendum 1),
   * so that the draft is found again after a crash:
   * - `t:<targetRef>:<docId>` once the package is saved somewhere: the same file opened again has
   *   the same target reference, while the storage id is new at every open;
   * - `r:<storage id>:<docId>` before that: a recovery copy is restored under the same id;
   * - `n:<docId>` without a storage: nothing can find it again.
   */
  function draftKey(docId: string): string {
    const storage = storages.get(docId);
    if (!storage) return `n:${docId}`;
    return storage.targetRef === null
      ? `r:${storage.id}:${docId}`
      : `t:${storage.targetRef}:${docId}`;
  }
  /** The keys a document's draft may have been kept under, the most likely first. */
  function draftKeys(docId: string): string[] {
    const storage = storages.get(docId);
    if (!storage) return [draftKey(docId)];
    const keys = [`r:${storage.id}:${docId}`, `${storage.id}:${docId}`]; // the second: before 1
    return storage.targetRef === null ? keys : [`t:${storage.targetRef}:${docId}`, ...keys];
  }
  /** Moves the kept draft of `docId` to its key of now (after the first save it has a target). */
  function rekeyDraft(docId: string): void {
    const before = keptDraftKeys.get(docId);
    const key = draftKey(docId);
    const draft = useXmlDrafts.getState().drafts[docId];
    if (before === undefined || before === key || !draft) return;
    keptDraftKeys.set(docId, key);
    const title = state().docs.find((d) => d.id === docId)?.attrs.title ?? '';
    void platform.recovery
      .saveDraft({ docKey: key, title, text: draft.text, base: draft.base })
      .then(() => platform.recovery.clearDraft(before))
      .catch(() => undefined);
  }
  /** Drafts a crash or a closed window left behind, until the author is asked about them. */
  const recoveredDrafts = new Map<string, XmlDraftEntry>();
  /** Kept a month at most: the file it belongs to may never be opened again. */
  const SAVED_DRAFT_DAYS = 30;
  /**
   * Reads the drafts nobody works on, and removes the ones nothing can find again: a draft without
   * a storage, or of a package that was never saved and has no recovery copy any more.
   */
  async function loadRecoveredDrafts(): Promise<void> {
    const [drafts, copies] = await Promise.all([
      platform.recovery.loadDrafts(),
      platform.recovery.list(),
    ]);
    const ids = new Set(copies.map((c) => c.id));
    const oldest = Date.now() - SAVED_DRAFT_DAYS * 24 * 60 * 60 * 1000;
    for (const draft of drafts) {
      if (recoveredDrafts.has(draft.docKey)) continue;
      const key = draft.docKey;
      const id = /^(?:r:)?([^:]+):/.exec(key)?.[1];
      const orphan = key.startsWith('t:')
        ? draft.savedAt.getTime() < oldest
        : key.startsWith('n:') || id === undefined || !ids.has(id);
      // A draft of this window is never removed here: it is the one the author is typing.
      if (orphan && !isOwnDraft(key)) {
        void platform.recovery.clearDraft(key).catch(() => undefined);
        continue;
      }
      recoveredDrafts.set(key, draft);
    }
  }
  /** Whether a document of this window keeps its draft under `key` now. */
  function isOwnDraft(key: string): boolean {
    for (const own of keptDraftKeys.values()) if (own === key) return true;
    return false;
  }
  void loadRecoveredDrafts().catch(() => undefined);
  useXmlDrafts.subscribe((now, before) => {
    for (const [docId, draft] of Object.entries(now.drafts)) {
      if (before.drafts[docId] === draft) continue;
      const key = draftKey(docId);
      const old = keptDraftKeys.get(docId);
      keptDraftKeys.set(docId, key);
      const title = state().docs.find((d) => d.id === docId)?.attrs.title ?? '';
      void platform.recovery
        .saveDraft({ docKey: key, title, text: draft.text, base: draft.base })
        .catch(() => undefined);
      if (old !== undefined && old !== key)
        void platform.recovery.clearDraft(old).catch(() => undefined);
    }
    for (const docId of Object.keys(before.drafts))
      if (!(docId in now.drafts)) {
        const key = keptDraftKeys.get(docId) ?? draftKey(docId);
        keptDraftKeys.delete(docId);
        void platform.recovery.clearDraft(key).catch(() => undefined);
      }
  });
  /** The draft kept for this document from an earlier session, if there is one. */
  function recoveredDraft(docId: string): XmlDraftEntry | null {
    for (const key of draftKeys(docId)) {
      const draft = recoveredDrafts.get(key);
      if (draft) return draft;
    }
    return null;
  }
  /** Forgets it for good (the author restored it or threw it away). */
  function dropRecoveredDraft(docId: string): void {
    for (const key of draftKeys(docId)) {
      if (!recoveredDrafts.delete(key)) continue;
      void platform.recovery.clearDraft(key).catch(() => undefined);
    }
  }
  /** The drafts of a recovery copy the author threw away go with it. */
  function dropDraftsOfCopy(id: string): void {
    for (const key of [...recoveredDrafts.keys()]) {
      if (!key.startsWith(`r:${id}:`) && !key.startsWith(`${id}:`)) continue;
      recoveredDrafts.delete(key);
      void platform.recovery.clearDraft(key).catch(() => undefined);
    }
  }

  function goToFirstOfRule(ruleId: string): void {
    const first = problemsOf(doc()).find((p) => p.ruleId === ruleId);
    if (first) goToProblem(first);
  }

  function goToFirstOfSeverity(severity: 'error' | 'warning'): void {
    const first = problemsOf(doc()).find((p) => p.severity === severity);
    state().setPanel('problems', true);
    if (first) goToProblem(first);
  }

  function setPanel(name: 'package' | 'properties' | 'problems', open: boolean): void {
    state().setPanel(name, open);
    if (!open) focusDocument();
  }

  return {
    recoveredDraft,
    dropRecoveredDraft,
    focusDocument,
    focusStartTile,
    focusView,
    newItem,
    newTest, // ---- 8 test ----
    packageText,
    tabPackageName,
    looseItems,
    looseData, // ---- 8 test ----
    unsavedData,
    itemNameOf, // ---- 10 package ----
    nameRecovered,
    isTestTab, // ---- 8 test ----
    packageData, // ---- 9 shared ----
    useTitleInLabel,
    pathOfDoc,
    inOpenPackage: (docId: string): boolean => storages.get(docId) === pkgStorage,
    openFile, // ---- ADR 0062 §2d ----
    prepareOpenChange,
    openItemTabs, // ---- 9 shared ----
    recordFiles, // ---- ADR 0062 §2c ----
    runPageWithFiles,
    runWithFiles,
    undoJournal: journal, // ---- ADR 0062 §2c ---- for a page outside the page host
    isSavedFile, // ---- 9 shared ----
    packageTabId,
    sharedTabId,
    setPackageFiles, // ---- 9 shared ----
    openSharedSheet, // ---- 9 shared ----
    openPackageList, // ---- 10 package ----
    openItemMetadata,
    newPackage,
    newQuestion, // toetsflow-walkthrough 13
    markItemLabelDraft,
    insertChoice,
    page,
    runPage,
    openProperties,
    undoRedo,
    canUndoRedo,
    undoesTyping,
    setInterfaceScale,
    announce,
    setView,
    backToEditing,
    startAgain,
    toggleShowHidden,
    find,
    activate,
    openPackage,
    openDropped,
    saveReport,
    takeIn,
    importContextOf,
    suggestedFormat,
    singleXmlAllowed,
    singleXmlFits,
    canAddToPackage,
    packageTargets,
    addToPackage,
    refuseFile,
    showImportMarker,
    showImportOriginal,
    removeImportMarker,
    openItem,
    openSectionFile,
    openTestAtSectionFile,
    sectionFileUsers,
    openRecovered,
    openRecoveredGroup,
    openRecent,
    refreshRecent,
    discardRecovered,
    runSave,
    confirmPciSave,
    pciDiff: (docId: string) => page.pciDiff(docId),
    performSaveAs,
    addMedia, // ---- media ----
    mediaFiles: (docId: string) => media.files(docId), // ---- media ----
    chosenFiles: () => media.all(),
    resolveMedia, // ---- media ----
    moduleFile,
    moduleScripts,
    /** The media files of the opened package (the Media group counts these and the chosen ones). */
    packageMedia: (): string[] => (pkgData?.files ?? []).map((f) => f.path).filter(isMediaPath),
    attach,
    showPackage,
    deliveryData, // the files a save of the open package writes (round trip test)
    storages,
    save,
    saveAs,
    saveUnsavedPackage, // ux P1-2
    guardExport,
    exportErrors,
    exportItem,
    exportDelivery,
    showExportedFile,
    dismissExportDone,
    exportItemTitled,
    setAttrs,
    saveItemTitled,
    requestClose,
    requestClosePackage,
    confirmWindowClose,
    hasUnsavedWork,
    unsavedNames,
    discardUnsaved,
    answerWindowClose,
    closePackageNow,
    packageToClose,
    closeNow,
    suggestedName,
    problemsOf,
    goToProblem,
    showInXml,
    check,
    stepProblem,
    afterProblemSolved,
    goToFirstOfSeverity,
    goToFirstOfRule,
    goToTemplateUse,
    setPanel,
  };
}

export type ShellController = ReturnType<typeof createController>;
