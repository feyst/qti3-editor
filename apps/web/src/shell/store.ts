import { createStore, type StoreApi } from 'zustand/vanilla';
import type { RecoverySummary, SaveStatus } from '@qti3-editor/platform';

export interface PackageItemSummary {
  readonly id: string;
  readonly title: string;
  /** Folder from the manifest path. */
  readonly folder: string;
  readonly draft: boolean;
}

export interface PackageSummary {
  readonly name: string;
  readonly where: string;
  readonly items: readonly PackageItemSummary[];
}

export type View = 'page' | 'structure' | 'xml' | 'preview';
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

export interface Answer {
  id: string;
  text: string;
}

/** Placeholder document model for a multiple choice question until qti-model is wired in. */
export interface ChoiceQuestion {
  prompt: string;
  answers: Answer[];
  /** Identifier of the correct `qti-simple-choice`, or `null` when none is set. */
  correctId: string | null;
  /** `qti-choice-interaction/@max-choices`. */
  maxChoices: number;
  /** `qti-choice-interaction/@min-choices`. */
  minChoices: number;
  /** `qti-choice-interaction/@shuffle`. */
  shuffle: boolean;
}

export type Selection =
  | { kind: 'item' }
  | { kind: 'text' }
  | { kind: 'question' }
  | { kind: 'answer'; id: string }
  | { kind: 'structure'; node: string };

export interface Doc {
  id: string;
  attrs: ItemAttributes;
  paragraph: string;
  question: ChoiceQuestion | null;
  view: View;
  selection: Selection;
  /** Undo steps made in this session (a run of typing in one field is one). */
  edits: number;
  /** Undo steps since the last save or download, as the platform counts them. */
  changes: number;
  /** Save state as the platform reports it; drives the status bar. */
  status: SaveStatus;
  lastChangeKey: string | null;
  /** Fields the user has left; empty ones only count as problems after that. */
  touched: Record<string, true>;
  preview: { answerId: string | null; submitted: boolean };
  problemCursor: number;
}

export type DialogState =
  | { kind: 'save' }
  | { kind: 'download' }
  | { kind: 'closeConfirm'; docId: string }
  | { kind: 'shortcuts' }
  | { kind: 'settings' }
  | { kind: 'about' };

export interface ShellState {
  docs: Doc[];
  activeId: string;
  pkg: PackageSummary | null;
  recovered: RecoverySummary[];
  panels: { package: boolean; properties: boolean; problems: boolean };
  showQtiNames: boolean;
  theme: 'system' | 'light' | 'dark';
  infobarDismissed: boolean;
  propsTab: PropsTab;
  dialog: DialogState | null;
  nextId: number;
  /** Text for the app-wide polite live region (schil.md section 10). */
  announcement: { text: string; n: number };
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
  newItem: (opts?: { withChoice?: boolean; title?: string; id?: string }) => string;
  openSummary: (item: PackageItemSummary) => string;
  openFromSnapshot: (snapshot: string, id?: string) => string | null;
  closeDoc: (id: string) => void;
  activate: (id: string) => void;
  update: (id: string, fn: (doc: Doc) => void, changeKey?: string | null) => void;
  setPackage: (pkg: PackageSummary | null) => void;
  setRecovered: (entries: RecoverySummary[]) => void;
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
    'xml:lang': 'en-GB',
    adaptive: false,
    'time-dependent': false,
    'tool-name': 'QTI 3 Editor',
    'tool-version': '0.0.0',
  };
}

export function newChoiceQuestion(): ChoiceQuestion {
  return {
    prompt: '',
    answers: [
      { id: 'A', text: '' },
      { id: 'B', text: '' },
      { id: 'C', text: '' },
    ],
    correctId: null,
    maxChoices: 1,
    minChoices: 0,
    shuffle: false,
  };
}

export function nextAnswerId(question: ChoiceQuestion): string {
  const used = new Set(question.answers.map((a) => a.id));
  for (let i = 0; i < 26; i += 1) {
    const id = String.fromCharCode(65 + i);
    if (!used.has(id)) return id;
  }
  return `A${String(question.answers.length + 1)}`;
}

function blankDoc(id: string, title = ''): Doc {
  return {
    id,
    attrs: { ...emptyAttrs(), title },
    paragraph: '',
    question: null,
    view: 'page',
    selection: { kind: 'text' },
    edits: 0,
    changes: 0,
    status: { kind: 'never' },
    lastChangeKey: null,
    touched: {},
    preview: { answerId: null, submitted: false },
    problemCursor: -1,
  };
}

export function serializeDoc(doc: Doc): string {
  const { attrs, paragraph, question } = doc;
  return JSON.stringify({ attrs, paragraph, question });
}

export function createShellStore(): ShellStore {
  return createStore<ShellState & ShellActions>()((set, get) => ({
    docs: [],
    activeId: START_ID,
    pkg: null,
    recovered: [],
    panels: { package: true, properties: true, problems: false },
    showQtiNames: false,
    theme: 'system',
    infobarDismissed: false,
    propsTab: 'properties',
    dialog: null,
    nextId: 1,
    announcement: { text: '', n: 0 },
    drawer: null,
    interfaceScale: 1,
    pageZoom: 1,
    widths: { package: 264, props: 312 },
    problemDescription: '',

    newItem(opts = {}) {
      const id = opts.id ?? `doc-${String(get().nextId)}`;
      const doc = blankDoc(id, opts.title ?? '');
      if (opts.withChoice) {
        doc.question = newChoiceQuestion();
        doc.selection = { kind: 'question' };
      }
      set((s) => ({ docs: [...s.docs, doc], activeId: id, nextId: s.nextId + 1 }));
      return id;
    },

    openSummary(item) {
      const existing = get().docs.find((d) => d.id === item.id);
      if (existing) {
        set({ activeId: existing.id });
        return existing.id;
      }
      const doc = blankDoc(item.id, item.title);
      doc.paragraph = item.title;
      set((s) => ({ docs: [...s.docs, doc], activeId: item.id }));
      return item.id;
    },

    openFromSnapshot(snapshot, wanted) {
      try {
        const data = JSON.parse(snapshot) as Pick<Doc, 'attrs' | 'paragraph' | 'question'>;
        const id = wanted ?? `doc-${String(get().nextId)}`;
        const doc = { ...blankDoc(id), ...data, id };
        set((s) => ({ docs: [...s.docs, doc], activeId: id, nextId: s.nextId + 1 }));
        return id;
      } catch {
        return null;
      }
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
    setRecovered: (recovered) => {
      set({ recovered });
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

export function activeDoc(state: ShellState): Doc | null {
  return state.docs.find((d) => d.id === state.activeId) ?? null;
}
