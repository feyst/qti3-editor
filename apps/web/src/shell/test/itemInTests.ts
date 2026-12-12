import { testOutline } from '@qti3-editor/editor';
import { getAttribute, isElement, type XmlElement } from '@qti3-editor/qti-model';
import { testValuesOf, type TestValue } from './format';

/** A test that can hold an item: open in a tab (with its unsaved changes) or a file of the package. */
export interface TestSource {
  doc: testOutline.TestDocument;
  /** Path of the test in the package; the hrefs of its item refs are relative to it. */
  filePath: string;
}

const parsed = new Map<string, testOutline.TestDocument | null>();
/** A package file read as a test, remembered per text; null when it is not a test. */
function asTest(text: string): testOutline.TestDocument | null {
  if (!parsed.has(text)) {
    let doc: testOutline.TestDocument | null = null;
    if (text.includes('qti-assessment-test')) {
      try {
        doc = testOutline.readTestDocument(text);
      } catch {
        doc = null;
      }
    }
    parsed.set(text, doc);
  }
  return parsed.get(text) ?? null;
}

/**
 * The tests of the package: the open ones as they are now, then the test files that are not open.
 * `files` and `text` come from the shell controller (`packageData`, `packageText`), `openTests` from
 * the test store.
 */
export function testSources(
  files: readonly string[],
  text: (path: string) => string | null,
  openTests: Readonly<Record<string, TestSource>>,
): TestSource[] {
  const open = Object.values(openTests).map((d) => ({
    doc: d.doc,
    filePath: d.filePath,
  }));
  const openPaths = new Set(open.map((o) => o.filePath));
  const closed = files
    .filter((p) => p.endsWith('.xml') && !openPaths.has(p))
    .map((p) => {
      const t = text(p);
      const doc = t === null ? null : asTest(t);
      return doc ? { doc, filePath: p } : null;
    })
    .filter((s): s is TestSource => s !== null);
  return [...open, ...closed];
}

const sections = new Map<string, XmlElement | null>();
/** A section file, remembered per text; null when it is not one. */
function asSection(text: string): XmlElement | null {
  if (!sections.has(text)) sections.set(text, testOutline.readSectionFile(text));
  return sections.get(text) ?? null;
}

/**
 * Every item ref of a test with the package path of its item, also those in section files
 * (qti-assessment-section-ref, info§5.16): an href in a section file is relative to that file. A
 * section file that refers back to itself (or a missing one) is skipped.
 */
export function itemRefsOf(
  test: TestSource,
  text: (path: string) => string | null,
): { itemPath: string; el: XmlElement }[] {
  const out: { itemPath: string; el: XmlElement }[] = [];
  const visit = (el: XmlElement, base: string, seen: ReadonlySet<string>) => {
    for (const c of el.children) {
      if (!isElement(c)) continue;
      const kind = testOutline.kindOf(c);
      const href = getAttribute(c, 'href');
      if (kind === 'itemRef' && href !== undefined)
        out.push({ itemPath: testOutline.resolveHref(base, href), el: c });
      else if (kind === 'sectionRef' && href !== undefined) {
        const path = testOutline.resolveHref(base, href);
        const t = seen.has(path) ? null : text(path);
        const section = t === null ? null : asSection(t);
        if (section) visit(section, path, new Set([...seen, path]));
      } else if (kind === 'part' || kind === 'section') visit(c, base, seen);
    }
  };
  visit(test.doc.root, test.filePath, new Set());
  return out;
}

/**
 * The template values the tests give the item at `itemPath` (ADR 0054 section 2: Draws says the
 * test overrides the start value). One entry per variable, from the first test that sets it.
 */
export function testValuesForItem(
  itemPath: string,
  tests: readonly TestSource[],
  text: (path: string) => string | null,
): Map<string, TestValue> {
  const out = new Map<string, TestValue>();
  for (const t of tests)
    for (const ref of itemRefsOf(t, text))
      if (ref.itemPath === itemPath)
        for (const v of testValuesOf(ref.el)) if (!out.has(v.identifier)) out.set(v.identifier, v);
  return out;
}
