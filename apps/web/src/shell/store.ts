import { appTool } from './appTool';
import { flags } from './flags';
import { NO_FIND, type FindState } from './find/model';
import { createStore, type StoreApi } from 'zustand/vanilla';
import type {
  DialogRequest,
  PageProblem,
  PageSelectionInfo,
  PasteReportState,
  Situation,
} from '@qti3-editor/editor';
import { AUTHOR } from '@qti3-editor/editor';
import type { ModelPath } from '@qti3-editor/qti-model';
import type { RecentEntry, RecoverySummary, SaveStatus } from '@qti3-editor/platform';
import { defaultScenario, type Scenario } from './preview/sitting';
import { contentLanguage } from './contentLanguage';

export interface PackageItemSummary {
  readonly id: string;
  readonly title: string;
  /** Folder from the manifest path. */
  readonly folder: string;
  readonly draft: boolean;
  /** The `identifier` of the document's root element, when it has one. */
  readonly identifier?: string;
  /** What the document is (ux P1-2); without it, an item. */
  readonly kind?: 'item' | 'stimulus' | 'test' | 'fragment';
}

export interface PackageSummary {
  readonly name: string;
  readonly where: string;
  readonly items: readonly PackageItemSummary[];
}

export type View =
  | 'page'
  | 'structure'
  | 'xml'
  | 'scoring'
  | 'preview'
  | 'test' // ---- 8 test ----
  | 'shared' // ---- 9 shared: the package sheet ----
  | 'sharedText' // ---- 9 shared: a shared text of its own (ux P1-2) ----
  | 'package'; // ---- 10 package: the packing list ----
export type PropsTab = 'properties' | 'item' | 'accessibility';
export const START_ID = 'start';

/** Attributes of `qti-assessment-item` the shell sets; keys are the XSD attribute names. */
export interface ItemAttributes {
  title: string;
  label: string;
  'xml:lang': string;
  adaptive: boolean;
  'time-dependent': boolean;
  'tool-name': string;
  'tool-version': string;
}

/** What the preview and the Result panel need from a multiple choice question in the item. */
export interface ChoiceQuestion {
  /** `response-identifier` of the interaction (the preview scores this response). */
  responseId: string;
  prompt: string;
  answers: { id: string; text: string }[];
  /** Identifier of the correct `qti-simple-choice`, or `null` when none is set. */
  correctId: string | null;
}

/** UI state of the page view of one document (the ProseMirror state itself lives in the controller). */
export interface PageUi {
  situation: Situation;
  situations: Situation[];
  margin: boolean;
  /** Show hidden (¶, ADR 0052): what the situation hides stays on the page, marked. */
  showHidden: boolean;
  /** What the cursor is on; `null` until the page reported it. */
  selection: PageSelectionInfo | null;
  /** Validation problems of the item as it would be saved, mapped to places in the page. */
  problems: PageProblem[];
  /** Validation threw: the problem list is unknown, not empty. */
  checkFailed: boolean;
  pasteReport: PasteReportState | null;
  /** A formula or picture dialog the page asked for. */
  dialog: DialogRequest | null;
}

export function emptyPageUi(): PageUi {
  return {
    situation: AUTHOR,
    situations: [AUTHOR],
    margin: false,
    showHidden: false,
    selection: null,
    problems: [],
    checkFailed: false,
    pasteReport: null,
    dialog: null,
  };
}

export type Selection = { kind: 'item' } | { kind: 'page' } | { kind: 'structure'; node: string };

export interface Doc {
  id: string;
  attrs: ItemAttributes;
  /** Item setting (ADR 0019 point 6): the level Heading 1 is written as, `h1` or `h2` (the default). Not in the XML. */
  topHeading: 1 | 2;
  view: View;
  selection: Selection;
  /** Undo steps made in this session (a run of typing in one field is one). */
  edits: number;
  /** Undo steps since the last save or download, as the platform counts them. */
  changes: number;
  /** Save state as the platform reports it; drives the status bar. */
  status: SaveStatus;
  lastChangeKey: string | null;
  page: PageUi;
  /**
   * Try it: the scenario of the sitting, a counter that starts it again, and whether the last
   * start came from a change of the scenario (ADR 0052).
   */
  preview: { scenario: Scenario; run: number; changed: boolean };
  problemCursor: number;
}

export type DialogState =
  | { kind: 'save' }
  | { kind: 'download' }
  // ---- a11y check ----
  /** With `entries`: the errors of a whole package (Export for delivery); without: those of the open item. */
  | { kind: 'exportBlocked'; entries?: readonly { text: string; place: string; todo?: true }[] }
  | { kind: 'exportTitle' }
  | { kind: 'saveTitle' }
  | { kind: 'addToPackage'; docId: string }
  /** Without `path`: the whole document (a test, a shared text). */
  | { kind: 'editXml'; docId: string; path?: ModelPath }
  // ---- 3c pci ----
  | { kind: 'pciSave'; docId: string }
  | { kind: 'itemStylesheets'; docId: string }
  | { kind: 'closeConfirm'; docId: string }
  | { kind: 'closePackage' }
  | { kind: 'closeWindow' }
  | { kind: 'xmlClose'; docId: string }
  | { kind: 'importOriginal'; text: string }
  /** A folder whose cut-off save could not be undone: opened read-only (ADR 0013). */
  | { kind: 'saveNotUndone' }
  | { kind: 'shortcuts' }
  | { kind: 'settings' }
  | { kind: 'about' }
  /** `installFailed`: opened again to say so, after the question about unsaved work took its place. */
  | { kind: 'updates'; installFailed?: boolean };

/** The result of an export for delivery: a file at `path` (desktop, web with a file picker) or a download. */
export interface ExportDone {
  readonly fileName: string;
  /** Where the file went; `null` for a download, where the browser decides. */
  readonly path: string | null;
}

export interface ShellState {
  docs: Doc[];
  activeId: string;
  pkg: PackageSummary | null;
  recovered: RecoverySummary[];
  /** Files opened before (Start › Recent), newest first. */
  recent: RecentEntry[];
  panels: { package: boolean; properties: boolean; problems: boolean };
  showQtiNames: boolean;
  /** Edit › Find and Replace: the bar above the page (docs/ontwerpen/find-replace). */
  find: FindState;
  /** View › Who sees what (ADR 0042): the table under the page. */
  whoSees: boolean;
  theme: 'system' | 'light' | 'dark';
  /** View > Dark page (ADR 0005): in the dark theme the page is dark too. Kept on this computer. */
  darkPage: boolean;
  infobarDismissed: boolean;
  propsTab: PropsTab;
  dialog: DialogState | null;
  nextId: number;
  /** Text for the app-wide polite live region (schil.md section 10). */
  announcement: { text: string; n: number };
  /** Something the status bar says about one document, until that document is edited. */
  statusNote: { docId: string; edits: number; text: string } | null;
  /** What "Export for delivery…" wrote, shown in a bar until it is put away (K8 of the keyboard walkthrough). */
  exportDone: ExportDone | null;
  /** Which side panel is open as a drawer in a narrow window. */
  drawer: 'package' | 'properties' | null;
  /** Interface size factor (1 to 2) and page zoom factor. */
  interfaceScale: number;
  pageZoom: number;
  /** Panel widths in px. */
  widths: { package: number; props: number };
  /** Text of the problem F8 just went to, for `aria-describedby` on the target. */
  problemDescription: string;
}

export interface ShellActions {
  newItem: (opts?: { title?: string; id?: string; attrs?: Partial<ItemAttributes> }) => string;
  openSummary: (item: PackageItemSummary, attrs?: Partial<ItemAttributes>) => string;
  openFromAttrs: (attrs: Partial<ItemAttributes>, id?: string) => string;
  closeDoc: (id: string) => void;
  activate: (id: string) => void;
  update: (id: string, fn: (doc: Doc) => void, changeKey?: string | null) => void;
  setPackage: (pkg: PackageSummary | null) => void;
  setRecovered: (entries: RecoverySummary[]) => void;
  /** Titles of work that may be from a window that just crashed: announced, not yet offered. */
  recoveryPending: readonly string[];
  setRecoveryPending: (entries: readonly RecoverySummary[]) => void;
  setRecent: (entries: RecentEntry[]) => void;
  setPanel: (name: keyof ShellState['panels'], open: boolean) => void;
  setDialog: (dialog: DialogState | null) => void;
  set: (partial: Partial<ShellState>) => void;
  setStatus: (id: string, status: SaveStatus, changes: number) => void;
}

export type ShellStore = StoreApi<ShellState & ShellActions>;

export function emptyAttrs(): ItemAttributes {
  return {
    title: '',
    label: '',
    'xml:lang': contentLanguage(),
    adaptive: false,
    'time-dependent': false,
    'tool-name': appTool().name,
    'tool-version': appTool().version,
  };
}

function blankDoc(id: string, title = ''): Doc {
  return {
    id,
    attrs: { ...emptyAttrs(), title },
    topHeading: 2,
    view: 'page',
    selection: { kind: 'page' },
    edits: 0,
    changes: 0,
    status: { kind: 'never' },
    lastChangeKey: null,
    page: emptyPageUi(),
    preview: { scenario: defaultScenario(), run: 0, changed: false },
    problemCursor: -1,
  };
}

/** View > Theme as chosen last time on this computer. */
function keptTheme(): ShellState['theme'] {
  const kept = flags.getText('theme');
  return kept === 'light' || kept === 'dark' ? kept : 'system';
}

export function createShellStore(): ShellStore {
  return createStore<ShellState & ShellActions>()((set, get) => ({
    docs: [],
    activeId: START_ID,
    pkg: null,
    recovered: [],
    recoveryPending: [],
    recent: [],
    panels: { package: true, properties: true, problems: false },
    showQtiNames: false,
    find: NO_FIND,
    whoSees: false,
    theme: keptTheme(),
    darkPage: flags.get('darkPage'),
    infobarDismissed: false,
    propsTab: 'properties',
    dialog: null,
    nextId: 1,
    announcement: { text: '', n: 0 },
    statusNote: null,
    exportDone: null,
    drawer: null,
    interfaceScale: 1,
    pageZoom: 1,
    widths: { package: 264, props: 312 },
    problemDescription: '',

    newItem(opts = {}) {
      const id = opts.id ?? `doc-${String(get().nextId)}`;
      const doc = blankDoc(id, opts.title ?? '');
      Object.assign(doc.attrs, opts.attrs);
      set((s) => ({ docs: [...s.docs, doc], activeId: id, nextId: s.nextId + 1 }));
      return id;
    },

    openSummary(item, attrs) {
      const existing = get().docs.find((d) => d.id === item.id);
      if (existing) {
        set({ activeId: existing.id });
        return existing.id;
      }
      const doc = blankDoc(item.id, item.title);
      Object.assign(doc.attrs, attrs);
      set((s) => ({ docs: [...s.docs, doc], activeId: item.id }));
      return item.id;
    },

    openFromAttrs(attrs, wanted) {
      const id = wanted ?? `doc-${String(get().nextId)}`;
      const doc = blankDoc(id);
      Object.assign(doc.attrs, attrs);
      set((s) => ({ docs: [...s.docs, doc], activeId: id, nextId: s.nextId + 1 }));
      return id;
    },

    closeDoc(id) {
      set((s) => {
        const index = s.docs.findIndex((d) => d.id === id);
        if (index === -1) return s;
        const docs = s.docs.filter((d) => d.id !== id);
        let activeId = s.activeId;
        if (activeId === id) activeId = docs[Math.min(index, docs.length - 1)]?.id ?? START_ID;
        return { docs, activeId };
      });
    },

    activate: (id) => {
      set({ activeId: id });
    },

    update(id, fn, changeKey) {
      set((s) => ({
        docs: s.docs.map((d) => {
          if (d.id !== id) return d;
          const next = structuredClone(d);
          fn(next);
          if (changeKey !== undefined && changeKey !== null) {
            if (changeKey !== d.lastChangeKey) next.edits = d.edits + 1;
            next.lastChangeKey = changeKey;
          } else if (changeKey === null) {
            next.lastChangeKey = null;
          }
          return next;
        }),
      }));
    },

    setPackage: (pkg) => {
      set({ pkg });
    },
    setRecoveryPending: (entries) => {
      set({ recoveryPending: entries.map((e) => e.title) });
    },
    setRecovered: (recovered) => {
      set({ recovered });
    },
    setRecent: (recent) => {
      set({ recent });
    },
    setPanel(name, open) {
      set((s) => ({ panels: { ...s.panels, [name]: open } }));
    },
    setDialog: (dialog) => {
      set({ dialog });
    },
    set: (partial) => {
      set(partial);
    },

    setStatus(id, status, changes) {
      set((s) => ({ docs: s.docs.map((d) => (d.id === id ? { ...d, status, changes } : d)) }));
    },
  }));
}

/**
 * A tab that shows a whole package (the packing list, the package sheet) or a shared text of it,
 * not an item or a test of its own: it is not one of the documents of an unsaved package.
 */
export const isPackageView = (view: View): boolean =>
  view === 'shared' || view === 'package' || view === 'sharedText';

export function activeDoc(state: ShellState): Doc | null {
  return state.docs.find((d) => d.id === state.activeId) ?? null;
}
