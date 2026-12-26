import { testOutline } from '@qti3-editor/editor';
import { getAttribute, isElement, type XmlElement } from '@qti3-editor/qti-model';
import { editorT } from '../editorTexts';
import { quoted } from '@qti3-editor/editor';
import type { Attention, AttentionList } from '../package/attention';
import { plainParams } from '../plainParams';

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
 * What the status bar counts outside this test: the status bar counts the errors, warnings and to-dos
 * of the whole package (what export checks), the Problems panel of a test lists the test's own. The
 * difference is said under the list (hand tests 2026-12-23 and 2026-12-25), so Check never says less
 * than the bar.
 */
export function problemsElsewhere(
  counts: { readonly errors: number; readonly warnings: number; readonly todo?: number } | null,
  own: readonly Attention[],
): number {
  const mine = own.filter((e) => e.severity !== 'note' || e.todo === true).length;
  const all = counts ? counts.errors + counts.warnings + (counts.todo ?? 0) : 0;
  return Math.max(0, all - mine);
}

/** The element of the outline a report is about and its row key, or `null` (a section file). */
function findPlace(
  root: XmlElement,
  at: NonNullable<Attention['at']>,
): { readonly key: string; readonly el: XmlElement } | null {
  const wanted = KIND[at.kind];
  if (!wanted) return null;
  const walk = (el: XmlElement, path: number[]): { key: string; el: XmlElement } | null => {
    if (
      testOutline.kindOf(el) === wanted &&
      (wanted === 'test' || getAttribute(el, 'identifier') === at.identifier)
    )
      return { key: testOutline.pathKey(path), el };
    for (const [i, child] of el.children.entries()) {
      if (!isElement(child)) continue;
      const found = walk(child, [...path, i]);
      if (found !== null) return found;
    }
    return null;
  };
  return walk(root, []);
}

/** The row key of the place a report is about, or `null` when the test has no such place (a section file). */
export function rowKeyOfPlace(root: XmlElement, at: NonNullable<Attention['at']>): string | null {
  return findPlace(root, at)?.key ?? null;
}

/**
 * The place of a report in teacher words, as the notes under the outline say it ("In: section
 * “Section A”"), not its kind and identifier ("section section-1", walkthrough 2026-12-25 L-n5);
 * `null` when the outline has no such place.
 */
export function placeInTest(root: XmlElement, at: NonNullable<Attention['at']>): string | null {
  const found = findPlace(root, at);
  if (!found) return null;
  const name = found.el.name;
  const place = editorT('page.problem.place', {
    element: plainParams({ element: name }, false)['element'] ?? name,
  });
  const title = getAttribute(found.el, 'title')?.trim();
  return title ? `${place} ${quoted(editorT, title)}` : place;
}
