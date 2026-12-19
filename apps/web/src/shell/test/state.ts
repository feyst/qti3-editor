import { testOutline } from '@qti3-editor/editor';
import type { rp } from '@qti3-editor/qti-model';
import { create } from 'zustand';
import { PRESETS, type SimProfile } from '../a11y/simulate';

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
  /** The sheet below the outline (kaart.md: Outline · Test score · Rules). */
  sheet: TestSheet;
  /** Preview of the test (Ctrl+F2, ADR 0052 aanvulling 2026-12-19); `null` while editing. */
  preview: TestPreviewState | null;
  /** The jump or condition dialog, when open. */
  ruleDialog: RuleDialogState | null;
  /** The last *Run to the end* of the preview: the Rules and Test score sheets show its values. */
  tryRun: TryRunState | null;
  /** Draw number of the preview (W27). */
  trySeed: number;
  /** *Edit rules myself…* was chosen: the Rules sheet decides, Test score sets only weights. */
  ownRules: boolean;
  /** The selected rule on the Rules sheet (`RulePos` joined with dots), or ''. */
  ruleSelected: string;
  /** The dialog of the Rules sheet, when open. */
  ownRuleDialog: OwnRuleDialogState | null;
  /** The selected variable on Rules › Variables (`kind:identifier`), or ''. */
  variableSelected: string;
  /** Test › *Style sheets…* is open. */
  stylesheetsOpen: boolean;
  /** *Variable names…* or *Template values…* of the selected item is open (ADR 0054 section 2). */
  itemLinks: 'names' | 'values' | null;
  /** Path key of a section switched to *Chosen by an adaptive engine* before its engine is set. */
  adaptivePending: string | null;
  /** The text of instructions or test feedback, open in place of the sheet. */
  textPlane: TextPlaneState | null;
}

/**
 * The text plane of the test tab (ADR 0046 aanvulling 2026-12-05): the text of instructions or of
 * a test feedback, edited on a page without questions. Every change is written back under `key`,
 * so one opening is one undo step of the test.
 */
export type TextPlaneState = (
  | { kind: 'instructions'; /** Path key of the rubric block. */ path: string }
  | { kind: 'feedback'; identifier: string }
) & {
  /** The change key of this opening. */
  key: string;
};

export interface OwnRuleDialogState {
  /** add: a new rule after the selection; edit: the selected rule or branch; else-if: a branch. */
  mode: 'add' | 'edit' | 'else-if';
  /** The selected rule or branch (`RulePos` joined with dots), or '' for the end. */
  at: string;
}

export type TestSheet = 'outline' | 'score' | 'rules';

/** Preview settings of a test (woordenlijst W4): who answers, the clock and what the margin shows. */
export interface TestPreviewState {
  /** Starts the preview again (Start again, a changed setting). */
  run: number;
  /** `self`: the author answers in the player; otherwise *Run to the end* answers every question. */
  answers: 'self' | TryAnswers;
  /** The run of *Run to the end* that the preview shows now; 0: none yet. */
  ran: number;
  /** The clock of the time limits runs, or stands still. */
  clock: 'runs' | 'still';
  showPoints: boolean;
  showNotDrawn: boolean;
  /** Student needs (ADR 0043, ADR 0052): what the question offers for them shows below it. */
  supports: SimProfile;
}

export const defaultTestPreview = (): TestPreviewState => ({
  run: 0,
  answers: 'self',
  ran: 0,
  clock: 'runs',
  showPoints: true,
  showNotDrawn: true,
  supports: PRESETS.nothing,
});
export type TryAnswers = 'right' | 'wrong' | 'firstWrong' | 'blank';

export interface RuleDialogState {
  /** Path key of the part, section or item ref the rule belongs to. */
  owner: string;
  /** Index among the owner's rules; past the end adds one. */
  index: number;
  kind: testOutline.RuleKind;
}

export interface TryRunState {
  /** The test the run was made from: a later edit makes it stale. */
  doc: TestDocument;
  seed: number;
  answers: TryAnswers;
  run: rp.TestRun;
  /** Item hrefs that could not be read. */
  missing: string[];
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
          sheet: 'outline',
          preview: null,
          ruleDialog: null,
          tryRun: null,
          trySeed: 1,
          ownRules: false,
          ruleSelected: '',
          ownRuleDialog: null,
          variableSelected: '',
          stylesheetsOpen: false,
          itemLinks: null,
          adaptivePending: null,
          textPlane: null,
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

/** Opens the text of instructions or of a test feedback in place of the sheet. */
export function openTextPlane(
  id: string,
  target: { kind: 'instructions'; path: string } | { kind: 'feedback'; identifier: string },
): void {
  const key = `text-${String(Date.now())}-${String(Math.random())}`;
  useTestStore.getState().patch(id, { textPlane: { ...target, key } });
}
