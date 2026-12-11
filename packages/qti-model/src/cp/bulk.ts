import { parseItem } from '../item';
import { getResources, type PackageMessage } from './manifest';
import {
  readLomRecords,
  setLom,
  type LomFields,
  type LomPatch,
  type MetadataOwner,
} from './metadata';
import {
  baseOf,
  bytesToText,
  refreshItemMetadata,
  resolvePackagePath,
  type QtiPackage,
} from './package';
import { deriveQtiMetadata, readQtiMetadata, type ManualMetadata } from './qti-metadata';
import { QTI_METADATA_NAMESPACE } from './namespaces';
import type { XmlElement } from '../xml/nodes';

/**
 * Setting one value on many resources at once (ADR 0051: "Set for 200 rows", Ctrl+D "same as
 * above"). Pure model operations: the caller chooses the rows. Nothing is changed for a row that
 * already has the value, and a row that cannot take it (unknown resource, LOM only in an external
 * file, item that does not parse) is reported and left alone; the other rows are still set. Every
 * row is written the way the single-row call writes it (ADR 0015: per item; ADR 0038: no language
 * is filled in).
 *
 * Nothing is overwritten without the caller asking for it (ADR 0050, "nothing is overwritten
 * without you"): a field that already holds another, non-empty value is kept unless
 * `overwrite: true`. Such rows are listed in `kept` with the fields that were left.
 */
export interface BulkOptions {
  /** Replace values that differ (the author chose "Make the same"). Default `false`. */
  readonly overwrite?: boolean;
}

export interface BulkResult {
  /** Rows that changed, in the order given. */
  readonly changed: string[];
  /** Rows that already had the value. */
  readonly unchanged: string[];
  /** Rows where a differing value was left as it was (only without `overwrite`), with the fields. */
  readonly kept: ReadonlyArray<{ readonly row: string; readonly fields: string[] }>;
  /** Rows that could not be set, with what went wrong. */
  readonly failed: ReadonlyArray<{ readonly row: string; readonly messages: PackageMessage[] }>;
}

const isEmpty = (v: unknown): boolean =>
  v === undefined ||
  v === null ||
  v === '' ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'object' && !Array.isArray(v) && Object.values(v).every(isEmpty));

const equal = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const rowName = (owner: MetadataOwner): string =>
  owner === 'manifest'
    ? ''
    : owner.file === undefined
      ? owner.resource
      : `${owner.resource}:${owner.file}`;

/** Sets the same {@link LomPatch} on every owner (md§2.7; impl§6.4). */
export function setLomForRows(
  pkg: QtiPackage,
  owners: readonly MetadataOwner[],
  patch: LomPatch,
  options: BulkOptions = {},
): BulkResult {
  const changed: string[] = [];
  const unchanged: string[] = [];
  const kept: Array<{ row: string; fields: string[] }> = [];
  const failed: Array<{ row: string; messages: PackageMessage[] }> = [];
  for (const owner of owners) {
    const records = readLomRecords(pkg, owner);
    const before = JSON.stringify(records);
    let own: LomPatch = patch;
    if (options.overwrite !== true) {
      const current: Partial<LomFields> =
        records.find((r) => r.source === 'manifest')?.fields ?? {};
      const left = Object.keys(patch).filter((k) => {
        const have = current[k as keyof LomFields];
        return !isEmpty(have) && !equal(have, patch[k as keyof LomPatch]);
      });
      if (left.length > 0) {
        kept.push({ row: rowName(owner), fields: left });
        own = Object.fromEntries(Object.entries(patch).filter(([k]) => !left.includes(k)));
      }
    }
    const messages = setLom(pkg, owner, own);
    const errors = messages.filter((m) => m.severity === 'error');
    if (errors.length > 0) failed.push({ row: rowName(owner), messages: errors });
    else if (JSON.stringify(readLomRecords(pkg, owner)) !== before) changed.push(rowName(owner));
    else if (!kept.some((k) => k.row === rowName(owner))) unchanged.push(rowName(owner));
  }
  return { changed, unchanged, kept, failed };
}

/**
 * Sets the manual QTI metadata (`toolVendor`, `scoringMode`, md§2.3) on the resources given by
 * identifier. The item of each resource is read from the package, its derived metadata is
 * regenerated and the manual values are applied as in {@link refreshItemMetadata}.
 */
export function setManualMetadataForRows(
  pkg: QtiPackage,
  resources: readonly string[],
  manual: ManualMetadata,
  options: BulkOptions = {},
): BulkResult {
  const root = pkg.manifest.root;
  const all = getResources(root);
  const changed: string[] = [];
  const unchanged: string[] = [];
  const kept: Array<{ row: string; fields: string[] }> = [];
  const failed: Array<{ row: string; messages: PackageMessage[] }> = [];
  const fail = (row: string, code: string, params: Record<string, string>): void => {
    failed.push({ row, messages: [{ code, severity: 'error', params }] });
  };
  for (const id of resources) {
    const res = all.find((r) => r.identifier === id);
    if (!res) {
      fail(id, 'cp.resource-unknown', { resource: id });
      continue;
    }
    const path =
      res.href === undefined
        ? undefined
        : resolvePackagePath(`${baseOf(root, res.element)}x`, res.href);
    const bytes = path === undefined ? undefined : pkg.files.get(path);
    if (path === undefined || !bytes) {
      fail(id, 'cp.file-missing', { path: path ?? res.href ?? '' });
      continue;
    }
    let item;
    try {
      item = parseItem(bytesToText(bytes));
    } catch {
      fail(id, 'cp.not-qti', { path });
      continue;
    }
    const before = JSON.stringify(res.element);
    let own = manual;
    if (options.overwrite !== true) {
      const md = res.element.children
        .filter((c): c is XmlElement => c.kind === 'element' && c.name === 'metadata')
        .flatMap((m) => m.children)
        .find(
          (c): c is XmlElement =>
            c.kind === 'element' && c.ns === QTI_METADATA_NAMESPACE && c.name === 'qtiMetadata',
        );
      const have = md ? readQtiMetadata(md) : undefined;
      const left: string[] = [];
      const next: ManualMetadata = { ...manual };
      if (
        manual.toolVendor !== undefined &&
        have?.toolVendor !== undefined &&
        have.toolVendor !== manual.toolVendor
      ) {
        left.push('toolVendor');
        delete next.toolVendor;
      }
      const haveKind = have?.portableCustomInteractionContext?.interactionKind;
      if (
        manual.interactionKind !== undefined &&
        haveKind !== undefined &&
        haveKind !== manual.interactionKind
      ) {
        left.push('interactionKind');
        delete next.interactionKind;
      }
      const sorted = (m: readonly string[]): string[] => [...m].sort();
      // modes the item itself gives are not set by anyone; the rest were set by a person
      const derived = deriveQtiMetadata(item.root).scoringMode;
      const manualModes = (have?.scoringMode ?? []).filter((m) => !derived.includes(m));
      if (
        manual.scoringMode !== undefined &&
        manualModes.length > 0 &&
        !equal(sorted(manualModes), sorted(manual.scoringMode))
      ) {
        left.push('scoringMode');
        delete next.scoringMode;
      }
      if (left.length > 0) {
        kept.push({ row: id, fields: left });
        own = next;
      }
    }
    refreshItemMetadata(pkg, id, item.root, own);
    const after = getResources(root).find((r) => r.identifier === id)?.element;
    const same = JSON.stringify(after) === before;
    if (!same) changed.push(id);
    else if (!kept.some((k) => k.row === id)) unchanged.push(id);
  }
  return { changed, unchanged, kept, failed };
}

/** One value of a field across rows, and the rows that have it. */
export interface RowValueGroup<T> {
  readonly value: T;
  readonly rows: string[];
}

/**
 * What the rows say for one LOM field, grouped by value (the "Different — keep each" display and
 * the count behind "Set for 200 rows"). `same` is true when all rows agree; a row without a LOM
 * record counts as having the empty value.
 */
export function lomValueGroups<K extends keyof LomFields>(
  pkg: QtiPackage,
  owners: readonly MetadataOwner[],
  field: K,
): { same: boolean; groups: Array<RowValueGroup<LomFields[K] | undefined>> } {
  const groups = new Map<string, RowValueGroup<LomFields[K] | undefined>>();
  for (const owner of owners) {
    const value = readLomRecords(pkg, owner).find((r) => r.source === 'manifest')?.fields[field];
    const key = JSON.stringify(value ?? null);
    const g = groups.get(key);
    if (g) g.rows.push(rowName(owner));
    else groups.set(key, { value, rows: [rowName(owner)] });
  }
  return { same: groups.size <= 1, groups: [...groups.values()] };
}
