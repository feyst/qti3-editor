import type { XmlDocument } from '../xml/nodes';
import { parseXml } from '../xml/parse';
import { materialsOf, usedBy, type UsedByPackage, type UsedByTarget } from './used-by';
import { bytesToText, documentReferences } from './package';

/**
 * Filtering the register by use and the counts next to each view (ADR 0050 package sheet, ADR 0051
 * register: "views with counts"). Built on {@link usedBy}, so every view gives the same number as the
 * sharing sheet does.
 */

const ITEM_ROOT = 'qti-assessment-item';
const STIMULUS_ROOT = 'qti-assessment-stimulus';

/** "Show items that use X": the items that use the target and those that do not (package order). */
export interface ItemsUsing {
  readonly items: readonly string[];
  readonly count: number;
  readonly without: readonly string[];
  readonly withoutCount: number;
}

export function itemsUsing(pkg: UsedByPackage, target: UsedByTarget): ItemsUsing {
  const docs = parsed(pkg);
  const all = [...docs].filter(([, d]) => d.root.name === ITEM_ROOT).map(([p]) => p);
  const using = usedBy({ documents: docs }, target).items;
  const set = new Set(using);
  const without = all.filter((p) => !set.has(p));
  return { items: using, count: using.length, without, withoutCount: without.length };
}

export type UsageViewKind = 'all' | 'shared-text' | 'no-shared-text' | 'material' | 'media';

export interface UsageView {
  /** Stable key: `all`, `no-shared-text`, `shared-text:<path>`, `material:<element>`, `media:<path>`. */
  readonly id: string;
  readonly kind: UsageViewKind;
  /** The path or material the view is about (absent for `all` and `no-shared-text`). */
  readonly target?: string;
  /** The item paths of the view, in package order. */
  readonly items: readonly string[];
  readonly count: number;
}

/**
 * The views of the register with their counts, computed from one parse of the package: all items,
 * items without a shared text, each shared text, each companion material and each file that an item
 * points at (images, stylesheets...). A view with no items is left out, except `all`.
 */
export function usageViews(pkg: UsedByPackage): UsageView[] {
  const docs = parsed(pkg);
  const source = { documents: docs };
  const items = [...docs].filter(([, d]) => d.root.name === ITEM_ROOT);
  const views: UsageView[] = [];
  const add = (
    id: string,
    kind: UsageViewKind,
    paths: readonly string[],
    target?: string,
  ): void => {
    if (kind !== 'all' && paths.length === 0) return;
    views.push({
      id,
      kind,
      ...(target === undefined ? {} : { target }),
      items: paths,
      count: paths.length,
    });
  };
  add(
    'all',
    'all',
    items.map(([p]) => p),
  );

  const stimuli = [...docs].filter(([, d]) => d.root.name === STIMULUS_ROOT).map(([p]) => p);
  const linked = new Set<string>();
  for (const s of stimuli) for (const p of usedBy(source, s).items) linked.add(p);
  add(
    'no-shared-text',
    'no-shared-text',
    items.map(([p]) => p).filter((p) => !linked.has(p)),
  );
  for (const s of stimuli) add(`shared-text:${s}`, 'shared-text', usedBy(source, s).items, s);

  const materials: string[] = [];
  for (const [, d] of items)
    for (const m of materialsOf(d)) if (!materials.includes(m)) materials.push(m);
  for (const m of materials)
    add(`material:${m}`, 'material', usedBy(source, { material: m }).items, m);

  const media: string[] = [];
  const holders: Array<[string, XmlDocument]> = [...items];
  for (const s of stimuli) {
    const d = docs.get(s);
    if (d) holders.push([s, d]);
  }
  for (const [p, d] of holders)
    for (const m of documentReferences(d, p).media) if (!media.includes(m)) media.push(m);
  for (const m of media) add(`media:${m}`, 'media', usedBy(source, m).items, m);
  return views;
}

function parsed(pkg: UsedByPackage): ReadonlyMap<string, XmlDocument> {
  if ('documents' in pkg) return pkg.documents;
  const out = new Map<string, XmlDocument>();
  for (const [path, bytes] of pkg.files) {
    if (!path.endsWith('.xml')) continue;
    try {
      out.set(path, parseXml(bytesToText(bytes)));
    } catch {
      // unreadable XML is the validator's concern
    }
  }
  return out;
}
