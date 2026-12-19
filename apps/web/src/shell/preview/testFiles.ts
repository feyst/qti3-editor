import { testOutline, withComputedMaximum } from '@qti3-editor/editor';
import { parseDocument, type XmlElement } from '@qti3-editor/qti-model';

/**
 * The files a test needs to run, read from the open package: its items and its section files, by
 * the `href` the test (or the section file) writes. Shared by the preview of a test and *Run to
 * the end* (ADR 0046 beslispunt 1: the model's own test session runs it).
 */
export interface TestFiles {
  /** Items by href, for the test session (with the maximum the editor computes, ADR 0029 §3). */
  items: Record<string, XmlElement>;
  /** Section files by href (`qti-assessment-section-ref`, info§7.5). */
  sections: Record<string, XmlElement>;
  /** Per item href: the item as written in the package, and its path there. */
  itemFiles: Record<string, { xml: string; path: string }>;
  /** Hrefs that could not be read. */
  missing: string[];
}

export function testFiles(
  doc: testOutline.TestDocument,
  filePath: string,
  packageText: (path: string) => string | null,
): TestFiles {
  const out: TestFiles = { items: {}, sections: {}, itemFiles: {}, missing: [] };
  const readItem = (href: string, path: string) => {
    const text = packageText(path);
    if (text === null) {
      out.missing.push(href);
      return;
    }
    out.items[href] = withComputedMaximum(parseDocument(text).root);
    out.itemFiles[href] = { xml: text, path };
  };
  for (const row of testOutline.outlineRows(doc, { show: 'all', collapsed: new Set() })) {
    if (!row.href) continue;
    const path = testOutline.resolveHref(filePath, row.href);
    try {
      if (row.kind !== 'sectionRef') {
        readItem(row.href, path);
        continue;
      }
      const text = packageText(path);
      if (text === null) throw new Error('missing');
      const root = parseDocument(text).root;
      out.sections[row.href] = root;
      // The questions of a section file: their hrefs are relative to that file (info§7.5).
      for (const r of testOutline.outlineRows(
        { ...doc, root },
        { show: 'all', collapsed: new Set() },
      )) {
        if (r.kind !== 'itemRef' || !r.href) continue;
        readItem(r.href, testOutline.resolveHref(path, r.href));
      }
    } catch {
      out.missing.push(row.href);
    }
  }
  return out;
}
