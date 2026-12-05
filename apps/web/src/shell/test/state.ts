import { testOutline } from '@qti3-editor/editor';
import { create } from 'zustand';

type TestDocument = testOutline.TestDocument;

/** File name of a test that is not in a package (as `ITEM_FILE` for a loose item). */
export const TEST_FILE = 'qe-test.xml';

/** The test of one tab: the tree, its history and how the outline shows it. */
export interface TestDocState {
  doc: TestDocument;
  /** Path of the test in the package (or {@link TEST_FILE}); hrefs are relative to it. */
  filePath: string;
  undo: TestDocument[];
  redo: TestDocument[];
  /** Key of the last change; typing in one field is one undo step. */
  lastKey: string | null;
  /** Path key of the selected row. */
  selected: string;
  show: 'all' | 'headings';
  showSettings: boolean;
  collapsed: string[];
}

interface Store {
  docs: Record<string, TestDocState>;
  open: (id: string, doc: TestDocument, filePath: string) => void;
  patch: (id: string, change: Partial<TestDocState>) => void;
  /** Puts a new tree in place; the old one becomes an undo step unless `key` repeats the last one. */
  commit: (id: string, doc: TestDocument, selected: string, key: string) => void;
  step: (id: string, direction: 'undo' | 'redo') => boolean;
  forget: (id: string) => void;
}

export const useTestStore = create<Store>((set, get) => ({
  docs: {},
  open: (id, doc, filePath) => {
    set((s) => ({
      docs: {
        ...s.docs,
        [id]: {
          doc,
          filePath,
          undo: [],
          redo: [],
          lastKey: null,
          selected: 'root',
          show: 'all',
          showSettings: false,
          collapsed: [],
        },
      },
    }));
  },
  patch: (id, change) => {
    const current = get().docs[id];
    if (!current) return;
    set((s) => ({ docs: { ...s.docs, [id]: { ...current, ...change } } }));
  },
  commit: (id, doc, selected, key) => {
    const current = get().docs[id];
    if (!current) return;
    const merge = key === current.lastKey && current.undo.length > 0;
    set((s) => ({
      docs: {
        ...s.docs,
        [id]: {
          ...current,
          doc,
          selected,
          undo: merge ? current.undo : [...current.undo, current.doc].slice(-200),
          redo: [],
          lastKey: key,
        },
      },
    }));
  },
  step: (id, direction) => {
    const current = get().docs[id];
    if (!current) return false;
    const from = direction === 'undo' ? current.undo : current.redo;
    const doc = from[from.length - 1];
    if (!doc) return false;
    const rest = from.slice(0, -1);
    const other =
      direction === 'undo' ? [...current.redo, current.doc] : [...current.undo, current.doc];
    const valid = testOutline.elementAt(doc, testOutline.pathFromKey(current.selected));
    set((s) => ({
      docs: {
        ...s.docs,
        [id]: {
          ...current,
          doc,
          lastKey: null,
          selected: valid ? current.selected : 'root',
          collapsed: [],
          ...(direction === 'undo' ? { undo: rest, redo: other } : { redo: rest, undo: other }),
        },
      },
    }));
    return true;
  },
  forget: (id) => {
    set((s) => ({ docs: Object.fromEntries(Object.entries(s.docs).filter(([k]) => k !== id)) }));
  },
}));

export function useTestDoc(id: string): TestDocState | undefined {
  return useTestStore((s) => s.docs[id]);
}
