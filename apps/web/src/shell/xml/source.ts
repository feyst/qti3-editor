import { flowItem, initialDoc, JournalMarkStep, testOutline } from '@qti3-editor/editor';
import {
  getAttribute,
  isElement,
  serializeStimulus,
  parseStimulus,
  validation,
  cp,
  type ItemDocument,
  type ModelPath,
  type XmlDocument,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { closeHistory } from '@tiptap/pm/history';
import type { ShellController } from '../controller';
import { flowPlane } from '../flowPlane';
import { useRevision } from '../scoring/useScoring';
import { pendingWrites } from '../shared/pendingWrites';
import { sheetChangeKey } from '../shared/state';
import { withManifest } from '../shared/stimulusMedia';
import type { ShellStore } from '../store';
import { useTestStore } from '../test/state';

/** The XML that XML editing works on: a question, a shared text, a test or a section file. */
export interface XmlSource {
  current(): XmlDocument | null;
  /** What was wrong when it arrived; without one the check takes the current document. */
  baseline(): validation.InvalidQtiBaseline | undefined;
  /** Puts `next` in place, as one undo step. */
  replace(next: XmlDocument): void;
}

export function xmlSourceOf(
  controller: ShellController,
  store: ShellStore,
  docId: string,
): XmlSource | null {
  if (useTestStore.getState().docs[docId]) return testSource(store, docId);
  if (store.getState().docs.find((d) => d.id === docId)?.view === 'sharedText')
    return sharedTextSource(controller, docId);
  return {
    current: () => controller.page.currentItem(docId),
    baseline: () => controller.page.xmlBaseline(docId),
    replace: (next) => {
      controller.page.replaceItem(docId, () => next as ItemDocument, 'xml');
      useRevision.getState().bump(); // the scoring view reads the item again
    },
  };
}

const childNamed = (el: XmlElement | undefined, name: string): XmlElement | undefined =>
  el?.children.find((c): c is XmlElement => isElement(c) && c.name === name);

/** The section of a section file: the wrapper around it exists only in the editor. */
const sectionOf = (doc: testOutline.TestDocument): XmlElement | undefined =>
  childNamed(childNamed(doc.root, 'qti-test-part'), 'qti-assessment-section');

const testXml = (doc: testOutline.TestDocument): XmlDocument => {
  const section = testOutline.isSectionFileDocument(doc) ? sectionOf(doc) : undefined;
  return section ? { ...doc, root: section } : doc;
};

/** `doc` with `from` replaced by `to`; the elements above it are copies. */
function replaced(el: XmlElement, from: XmlElement, to: XmlElement): XmlElement {
  if (el === from) return to;
  const children = el.children.map((c) => (isElement(c) ? replaced(c, from, to) : c));
  return children.some((c, i) => c !== el.children[i]) ? { ...el, children } : el;
}

let testSteps = 0;

function testSource(store: ShellStore, docId: string): XmlSource {
  const state = () => useTestStore.getState().docs[docId];
  return {
    current: () => {
      const doc = state()?.doc;
      return doc ? testXml(doc) : null;
    },
    baseline: () => undefined,
    replace: (next) => {
      const now = state();
      if (!now) return;
      const section = testOutline.isSectionFileDocument(now.doc) ? sectionOf(now.doc) : undefined;
      const doc = section ? { ...now.doc, root: replaced(now.doc.root, section, next.root) } : next;
      testSteps += 1;
      const key = `xml-${String(testSteps)}`;
      useTestStore.getState().commit(docId, doc, now.selected, key);
      store.getState().update(
        docId,
        (d) => {
          d.attrs.title = getAttribute(doc.root, 'title') ?? '';
        },
        key,
      );
    },
  };
}

/** The selected row of a test as a place in its XML; `undefined` for the whole document. */
export function xmlTargetOfTest(docId: string): ModelPath | undefined {
  const state = useTestStore.getState().docs[docId];
  if (!state) return undefined;
  const el = testOutline.elementAt(state.doc, testOutline.pathFromKey(state.selected));
  const root = testXml(state.doc).root;
  const steps = el && el !== root ? validation.buildPaths(root).get(el) : undefined;
  return steps ? { steps } : undefined;
}

/**
 * A shared text: the whole file is written, and its page takes the new text as one step that also
 * carries the file (ADR 0062 §2c), so Ctrl+Z takes back both.
 */
function sharedTextSource(controller: ShellController, docId: string): XmlSource {
  const path = () => controller.pathOfDoc(docId);
  const bytes = (): Uint8Array | null =>
    controller.packageData()?.files.find((f) => f.path === path())?.bytes ?? null;
  return {
    current: () => {
      pendingWrites.flush(); // what was typed a moment ago is in the file first
      const file = bytes();
      return file ? parseStimulus(cp.bytesToText(file)) : null;
    },
    baseline: () => undefined,
    replace: (next) => {
      const editor = flowPlane.current()?.editor;
      const data = controller.packageData();
      const before = bytes();
      const pkg = data ? cp.openPackageData(data).opened?.package : undefined;
      if (!editor || !pkg || !before) return;
      const after = cp.textToBytes(serializeStimulus(next as ReturnType<typeof parseStimulus>));
      pkg.files.set(path(), after);
      const manifest = data?.files.find((f) => f.path === 'imsmanifest.xml')?.bytes;
      controller.setPackageFiles(
        withManifest(pkg, path(), manifest),
        path(),
        sheetChangeKey(`xml-${path()}`),
      );
      const body = childNamed(next.root, 'qti-stimulus-body');
      const page = flowItem(body?.children ?? [], getAttribute(next.root, 'xml:lang') ?? 'en');
      editor.setBaseItem(page);
      const markId = controller.undoJournal.newId();
      const { view } = editor;
      const tr = closeHistory(view.state.tr);
      const content = initialDoc(page).content;
      if (!content.eq(view.state.doc.content))
        tr.replaceWith(0, view.state.doc.content.size, content);
      tr.step(new JournalMarkStep(markId));
      view.dispatch(tr);
      pendingWrites.flush();
      const written = bytes();
      controller.undoJournal.record(docId, markId, {
        before: new Map([[path(), before]]),
        after: new Map([[path(), written]]),
      });
    },
  };
}
