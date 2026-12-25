import { appTool } from '../appTool';
import { testOutline } from '@qti3-editor/editor';
import { getAttribute } from '@qti3-editor/qti-model';
import { useTestStore, TEST_FILE } from './state';
import { tt } from './texts';

/**
 * What the shell controller needs to open, save and undo a test tab (ADR 0046). The controller
 * keeps the tabs and the storage; the test itself lives in `useTestStore`.
 */

// A new section is titled in the language of the app ("Sectie A"), as the test is ("Nieuwe toets").
testOutline.setSectionTitle((letter) => tt('newSectionTitle', { letter }));

/** The test score of a new test: the sum of the item scores, no weights, categories or feedback. */
export const NEW_TEST_SCORE: testOutline.TestScore = {
  kind: 'sum',
  weighted: false,
  categories: [],
  feedback: [],
};

/**
 * A new test document, numbered after the tests opened in this session. It counts from the start:
 * the test score is the sum of the item scores (ADR 0046, addendum 2026-12-12), so Try the test
 * gives a total without a visit to the Test score sheet. An opened test is not touched.
 */
export function createNewTest(n: number): testOutline.TestDocument {
  const doc = testOutline.newTestDocument({
    identifier: `test-${String(n)}`,
    title: n === 1 ? tt('newTitle') : `${tt('newTitle')} ${String(n)}`,
    toolName: appTool().name,
    toolVersion: appTool().version,
  });
  return testOutline.setScore(doc, NEW_TEST_SCORE).doc;
}

/** Puts a test in the store for a tab; returns its title. */
export function registerTest(id: string, doc: testOutline.TestDocument, filePath: string): string {
  useTestStore.getState().open(id, doc, filePath);
  return getAttribute(doc.root, 'title') ?? '';
}

/** Parses the XML when it is a test (`null` otherwise, or when it cannot be read). */
export function tryReadTest(xml: string): testOutline.TestDocument | null {
  // A section file opens like a test of one section (ontwerpvraag 12.2, "Open the file").
  if (testOutline.isSectionFileXml(xml)) {
    try {
      return testOutline.readSectionFileDocument(xml, (title) =>
        tt('sectionFile.tabTitle', { title }),
      );
    } catch {
      return null;
    }
  }
  if (!testOutline.isTestXml(xml)) return null;
  try {
    return testOutline.readTestDocument(xml);
  } catch {
    return null;
  }
}

export const isTestTab = (id: string): boolean => useTestStore.getState().docs[id] !== undefined;

/** The file of a test tab to save: its path (or `qe-test.xml`) and the XML. */
export function testFileOf(id: string, inPackage: boolean): { path: string; xml: string } | null {
  const state = useTestStore.getState().docs[id];
  if (!state) return null;
  return {
    path: inPackage ? state.filePath : TEST_FILE,
    // A section file is written back as its section (the wrapper is only the editor's).
    xml: testOutline.isSectionFileDocument(state.doc)
      ? testOutline.sectionFileXml(state.doc)
      : testOutline.writeTestDocument(state.doc),
  };
}

export { TEST_FILE };

/** Selects the row of the section ref that points at `filePath` (a package path) in a test tab. */
export function selectSectionRef(id: string, filePath: string): void {
  const state = useTestStore.getState().docs[id];
  if (!state) return;
  const row = testOutline
    .outlineRows(state.doc, { show: 'all', collapsed: new Set() })
    .find(
      (r) =>
        r.kind === 'sectionRef' &&
        r.href !== null &&
        testOutline.resolveHref(state.filePath, r.href) === filePath,
    );
  if (row) useTestStore.getState().patch(id, { selected: row.key });
}
