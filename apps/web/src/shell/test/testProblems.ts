import { testOutline } from '@qti3-editor/editor';
import { getAttribute, isElement, type XmlElement } from '@qti3-editor/qti-model';
import type { Attention, AttentionList } from '../package/attention';

/**
 * The problems of the open test as the Problems panel lists them: the reports of the package
 * check (the validation layer, AUTH rules among them) that sit in this test file, each with the
 * place of the outline it is about.
 */

const KIND: Readonly<Record<string, testOutline.TestNodeKind>> = {
  test: 'test',
  part: 'part',
  section: 'section',
  'item-ref': 'itemRef',
  'section-ref': 'sectionRef',
};

export function problemsOfTest(list: AttentionList, documentPath: string): Attention[] {
  const group = list.groups.find((g) => g.scope === 'test' && g.path === documentPath);
  return group ? [...group.entries] : [];
}

/**
 * What the status bar counts outside this test: the status bar counts the errors and warnings of the
 * whole package (what export checks), the Problems panel of a test lists the test's own. The
 * difference is said under the list (hand test 2026-12-23), so Check never says less than the bar.
 */
export function problemsElsewhere(
  counts: { readonly errors: number; readonly warnings: number } | null,
  own: readonly Attention[],
): number {
  const mine = own.filter((e) => e.severity !== 'note').length;
  return Math.max(0, (counts ? counts.errors + counts.warnings : 0) - mine);
}

/** The row key of the place a report is about, or `null` when the test has no such place (a section file). */
export function rowKeyOfPlace(root: XmlElement, at: NonNullable<Attention['at']>): string | null {
  const wanted = KIND[at.kind];
  if (!wanted) return null;
  const walk = (el: XmlElement, path: number[]): string | null => {
    if (
      testOutline.kindOf(el) === wanted &&
      (wanted === 'test' || getAttribute(el, 'identifier') === at.identifier)
    )
      return testOutline.pathKey(path);
    for (const [i, child] of el.children.entries()) {
      if (!isElement(child)) continue;
      const found = walk(child, [...path, i]);
      if (found !== null) return found;
    }
    return null;
  };
  return walk(root, []);
}
