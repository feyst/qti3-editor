/** Small tools shared by the fix makers of `fixes.ts` and `fixes-more.ts`. */
import type { ModelMessage } from '../messages';
import type { XmlDocument, XmlElement } from '../xml/nodes';
import { qDescendants } from './context';
import type { Fix, FixContext } from './fixes';
import type { Problem } from './types';

export interface FixDef extends Fix {
  run: (el: XmlElement, doc: XmlDocument, input: string | undefined) => ModelMessage | undefined;
  /**
   * A fix over more files of the package (PKG-08): called after `run`, with `edit` giving a copy of
   * a document of the package to change (the same copy each time; what was asked for is what
   * {@link applyFix} returns as `files`).
   */
  runPackage?: (edit: (path: string) => XmlDocument | undefined) => ModelMessage | undefined;
}

export type Maker = (
  el: XmlElement,
  doc: XmlDocument,
  problem: Problem,
  context: FixContext,
) => FixDef[];

export const elements = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

export function parentOf(root: XmlElement, target: XmlElement): XmlElement | undefined {
  for (const c of elements(root)) {
    if (c === target) return root;
    const p = parentOf(c, target);
    if (p) return p;
  }
  return undefined;
}

export function remove(doc: XmlDocument, el: XmlElement): void {
  const p = parentOf(doc.root, el);
  if (p) p.children = p.children.filter((c) => c !== el);
}

/** Removes an attribute (an absent key, not `undefined`). */
export function drop(el: XmlElement, name: string): void {
  Reflect.deleteProperty(el.attributes, name);
}

export function allElements(root: XmlElement): XmlElement[] {
  return [root, ...qDescendants(root)];
}

export const def = (
  id: string,
  rule: string,
  run: FixDef['run'],
  extra: Partial<Pick<Fix, 'params' | 'input' | 'all' | 'onLabel'>> = {},
): FixDef => ({ id, labelKey: `fix.${rule}.${id}`, params: {}, ...extra, run });
