import { create } from 'zustand';

/**
 * The XML a author typed in View › XML and has not applied (ADR 0059, question 3): kept per
 * document, so it is still there when the author goes to the page and comes back. `base` is the
 * text of the model it was started from, to see that the model changed since.
 */
export interface XmlDraft {
  readonly text: string;
  readonly base: string;
}

interface XmlDraftStore {
  readonly drafts: Readonly<Record<string, XmlDraft>>;
  set: (docId: string, draft: XmlDraft) => void;
  clear: (docId: string) => void;
}

export const useXmlDrafts = create<XmlDraftStore>((set) => ({
  drafts: {},
  set: (docId, draft) => {
    set((s) => ({ drafts: { ...s.drafts, [docId]: draft } }));
  },
  clear: (docId) => {
    set((s) => {
      if (!(docId in s.drafts)) return s;
      return {
        drafts: Object.fromEntries(Object.entries(s.drafts).filter(([id]) => id !== docId)),
      };
    });
  },
}));
