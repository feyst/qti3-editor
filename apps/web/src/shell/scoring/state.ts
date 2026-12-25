import type { Answers, ScoringRule as Rule } from '@qti3-editor/editor';
import { create } from 'zustand';
import { appSayLang, type SayLang } from './model';

/** `before`: the template processing of a question that varies (ADR 0045), shown only for such an item. */
export type ScoringTab = 'points' | 'variables' | 'rules' | 'before';

export interface Student {
  name: string;
  answers: Answers;
  /** SCORE when saved (the column header says whether it still matches). */
  score: string;
}

/** UI state of the scoring view of one document; it survives switching views (not closing the tab). */
export interface ScoringDocUi {
  tab: ScoringTab;
  /** The rules with drafts; null: read from the item. */
  rules: Rule[] | null;
  /** Signature of the response processing this view last wrote (to notice changes made elsewhere). */
  writtenSig: string | null;
  /** The rules are editable (always in custom; after "Edit rules myself" otherwise). */
  editing: boolean;
  selected: string[];
  collapsed: string[];
  answers: Answers;
  students: Student[];
  lang: SayLang;
  variable: string | null;
  /** The question of the Points tab whose details are open (Properties › Points per answer… opens it). */
  question: string | null;
}

export const emptyScoringUi = (): ScoringDocUi => ({
  tab: 'points',
  rules: null,
  writtenSig: null,
  editing: false,
  selected: [],
  collapsed: [],
  answers: {},
  students: [],
  lang: appSayLang(),
  variable: null,
  question: null,
});

interface Store {
  docs: Record<string, ScoringDocUi>;
  patch: (id: string, change: Partial<ScoringDocUi>) => void;
  forget: (id: string) => void;
}

export const useScoringStore = create<Store>((set) => ({
  docs: {},
  patch: (id, change) => {
    set((s) => ({
      docs: { ...s.docs, [id]: { ...(s.docs[id] ?? emptyScoringUi()), ...change } },
    }));
  },
  forget: (id) => {
    set((s) => ({ docs: Object.fromEntries(Object.entries(s.docs).filter(([k]) => k !== id)) }));
  },
}));

export function useScoringUi(id: string): ScoringDocUi {
  return useScoringStore((s) => s.docs[id]) ?? EMPTY;
}
const EMPTY = emptyScoringUi();
