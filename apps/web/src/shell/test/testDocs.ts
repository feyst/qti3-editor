import { testOutline } from '@qti3-editor/editor';
import { getAttribute } from '@qti3-editor/qti-model';
import { useTestStore, TEST_FILE } from './state';
import { tt } from './texts';

/**
 * What the shell controller needs to open, save and undo a test tab (ADR 0046). The controller
 * keeps the tabs and the storage; the test itself lives in `useTestStore`.
 */

/** A new test document, numbered after the tests opened in this session. */
export function createNewTest(n: number): testOutline.TestDocument {
  return testOutline.newTestDocument({
    identifier: `test-${String(n)}`,
    title: n === 1 ? tt('newTitle') : `${tt('newTitle')} ${String(n)}`,
    toolName: 'QTI 3 Editor',
    toolVersion: '0.0.0',
  });
}

/** Puts a test in the store for a tab; returns its title. */
export function registerTest(id: string, doc: testOutline.TestDocument, filePath: string): string {
  useTestStore.getState().open(id, doc, filePath);
  return getAttribute(doc.root, 'title') ?? '';
}

/** Parses the XML when it is a test (`null` otherwise, or when it cannot be read). */
export function tryReadTest(xml: string): testOutline.TestDocument | null {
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
    xml: testOutline.writeTestDocument(state.doc),
  };
}

export { TEST_FILE };
