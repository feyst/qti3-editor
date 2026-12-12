import type { ExtraSetting } from '@qti3-editor/editor';
import { QTI_ASI_NAMESPACE } from '@qti3-editor/qti-model';

const NAME = /^[A-Za-z_][\w.-]*$/;
const URI = /^[a-z][\w+.-]*:\S+$/i;
/** Namespaces a setting from another tool may not use: QTI itself, `xml` and `xmlns`. */
const RESERVED = new Set([
  QTI_ASI_NAMESPACE,
  'http://www.w3.org/XML/1998/namespace',
  'http://www.w3.org/2000/xmlns/',
]);

/** Whether a row is a valid attribute from another namespace: a namespace (or a kept prefix) and a name. */
export function foreignRowValid(e: ExtraSetting): boolean {
  const nsOk = e.ns ? URI.test(e.ns) && !RESERVED.has(e.ns) : e.prefix !== '';
  return nsOk && NAME.test(e.name);
}

/** The index of the first valid row that repeats an earlier one, or `-1`. */
export function foreignRowRepeated(rows: readonly ExtraSetting[]): number {
  const seen = new Set<string>();
  for (const [i, e] of rows.entries()) {
    const key = `${e.ns || e.prefix} ${e.name}`;
    if (seen.has(key)) return i;
    seen.add(key);
  }
  return -1;
}

/** Whether every row is valid and none repeats. */
export const foreignRowsValid = (rows: readonly ExtraSetting[]): boolean =>
  rows.every(foreignRowValid) && foreignRowRepeated(rows) < 0;
