import type { cp } from '@qti3-editor/qti-model';

/**
 * The contract between the package list (ADR 0051, `package/`) and the label (`package/label/`).
 *
 * `edit(run, key)` applies `run` to a fresh copy of the open package, writes the files that changed
 * back as one undo step of the package tab, and returns whether anything changed. `key` names the
 * step for undo coalescing (for example `label.title:RES-1`). The label never keeps its own copy of
 * the package: it reads `pkg` (the current state) on every render and edits only through `edit`.
 */
export type PackageEdit = (run: (pkg: cp.QtiPackage) => void, key: string) => boolean;

/** Who a label belongs to: a resource (by identifier) or the package itself (`'manifest'`). */
export type LabelOwner = cp.MetadataOwner;
