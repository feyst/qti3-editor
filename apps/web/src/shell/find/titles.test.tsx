// @vitest-environment jsdom
// Replace all changes a title like any other words, and the name in the packing list follows it
// before any save (Dutch walkthrough, M2: testen.md step 16).
import '../editorTexts';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { attentionOf } from '../package/attention';
import { indexPackage } from '../package/lines';
import { withLiveTests } from '../package/liveTests';
import { createTestRuntime } from '../testing';

beforeAll(() => {
  Element.prototype.scrollIntoView = () => undefined;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => new DOMRect();
});
afterEach(() => {
  document.body.replaceChildren();
});

const TITLE = 'Rivers of the Netherlands';

/** A saved package with one question; its title and its first line have the same words. */
async function setup() {
  const { runtime, controller } = createTestRuntime();
  const c = runtime.controller;
  const id = c.newItem();
  const host = document.createElement('div');
  document.body.appendChild(host);
  c.page.mount(id, host);
  const editor = c.page.editor(id);
  if (!editor) throw new Error('no editor');
  editor.view.dispatch(editor.view.state.tr.insertText(TITLE, 1));
  c.setAttrs(id, { title: TITLE }, 'attr-title');
  controller.nextPick('/Documents/rivers.zip');
  await c.performSaveAs(id, 'rivers', 'zip');
  c.find.open(true);
  c.find.change({ query: 'Netherlands' });
  c.find.setReplacement('Holland');
  const title = () => runtime.store.getState().docs.find((d) => d.id === id)?.attrs.title;
  /** The reports of the packing list, with the question as its tab has it now. */
  const packingList = () => {
    const data = c.packageData();
    const bytes = c.openFile(id);
    if (!data || !bytes) throw new Error('no package');
    const pkg = withLiveTests(data, new Map([[c.pathOfDoc(id), bytes]]));
    if (!pkg) throw new Error('no package');
    return attentionOf(pkg, indexPackage(pkg));
  };
  return { c, title, packingList };
}

describe('Replace all and the title of a question', () => {
  it('[cp-3.0.1] Replace all on a title gives no name error in the packing list before a save', async () => {
    const t = await setup();
    t.c.find.replace(true);
    expect(t.title()).toBe('Rivers of the Holland');
    expect(t.packingList().errors).toBe(0);
  });
});
