import { create } from 'zustand';
import type { ImportReport } from '@qti3-editor/qti-import';

/** What one opened package says about the QTI 2.x it was converted from. */
export interface ImportedPackage {
  /** The name of the QTI 2.x file or package. */
  readonly source: string;
  /** Where the original file is (desktop path), so the dialogs open there; `null` where unknown. */
  readonly sourceLocation?: string | null;
  readonly kind: 'item' | 'package';
  readonly version: '2.1' | '2.2' | null;
  /** The reports of the documents, by package path. */
  readonly reports: Readonly<Record<string, ImportReport>>;
  readonly manifest: ImportReport | null;
  readonly omitted: readonly string[];
  readonly drafts: readonly string[];
}

interface ImportStore {
  /** By the key of the package (`pkgKeyOf` of the controller). */
  byKey: Record<number, ImportedPackage>;
  /** The bars that were put away: `<key>:<path>`, with an empty path for the package bar. */
  dismissed: Record<string, true>;
  set: (key: number, entry: ImportedPackage) => void;
  dismiss: (key: number, path: string) => void;
}

export const barKey = (key: number, path: string): string => `${String(key)}:${path}`;

export const useImports = create<ImportStore>((set) => ({
  byKey: {},
  dismissed: {},
  set: (key, entry) => {
    set((s) => ({ byKey: { ...s.byKey, [key]: entry } }));
  },
  dismiss: (key, path) => {
    set((s) => ({ dismissed: { ...s.dismissed, [barKey(key, path)]: true } }));
  },
}));
