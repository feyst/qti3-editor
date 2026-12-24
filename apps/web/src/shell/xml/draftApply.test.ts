// @vitest-environment jsdom
// XML applied to a question is one step of its page, whatever part of the item it changes
// (ADR 0059, ADR 0062 G1 to G3), and a draft that is not applied yet is kept for recovery.
import { serializeItem } from '@qti3-editor/qti-model';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { useXmlDrafts } from './draft';
import { applyXmlDraft, hasXmlDraft } from './draftApply';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  useXmlDrafts.setState({ drafts: {} });
});

const STYLESHEET = '<qti-stylesheet href="style.css" type="text/css"/>\n  <qti-item-body';
const DECLARATION =
  '<qti-outcome-declaration identifier="EXTRA" cardinality="single" base-type="float"/>\n  <qti-item-body';

function setup() {
  const { runtime } = createTestRuntime();
  const { controller, store } = runtime;
  const id = controller.newItem({ withChoice: true });
  const host = document.createElement('div');
  document.body.appendChild(host);
  controller.page.mount(id, host);
  const xml = () => {
    const item = controller.page.currentItem(id);
    return item ? serializeItem(item) : '';
  };
  const draft = (change: (text: string) => string) => {
    const base = xml();
    const text = change(base);
    expect(text).not.toBe(base);
    useXmlDrafts.getState().set(id, { text, base });
    return text;
  };
  const step = (direction: 'undo' | 'redo') => controller.page.stepItem(id, direction);
  const title = () => activeDoc(store.getState())?.attrs.title;
  return { runtime, id, xml, draft, step, title };
}

describe('XML of the XML view into the question (conf§4.2, ADR 0062)', () => {
  it.each([
    ['the title (G1)', (x: string) => x.replace(/ title="[^"]*"/, ' title="From the XML"')],
    ['a part outside the body (G2)', (x: string) => x.replace('<qti-item-body', STYLESHEET)],
    ['a new declaration (G3)', (x: string) => x.replace('<qti-item-body', DECLARATION)],
    [
      'the body and a part outside it together (G3)',
      (x: string) =>
        x.replace('<qti-item-body', DECLARATION).replace('</qti-item-body>', '<p>More</p>$&'),
    ],
  ])('a change of %s is one step: one undo takes it all back, redo brings it', (_name, change) => {
    const { runtime, id, xml, draft, step } = setup();
    const before = xml();
    draft(change);
    expect(applyXmlDraft(runtime.controller.page, id)).toBe('applied');
    expect(hasXmlDraft(id)).toBe(false);
    const after = xml();
    expect(after).not.toBe(before);
    expect(step('undo')).toBe(true);
    expect(xml()).toBe(before);
    expect(step('redo')).toBe(true);
    expect(xml()).toBe(after);
  });

  it('a draft with a mistake is not applied and stays; one without a change is dropped', () => {
    const { runtime, id, xml, draft } = setup();
    const before = xml();
    draft((x) => x.replace('</qti-item-body>', '</q>'));
    expect(applyXmlDraft(runtime.controller.page, id)).toBe('blocked');
    expect(hasXmlDraft(id)).toBe(true);
    expect(xml()).toBe(before);
    useXmlDrafts.getState().set(id, { text: before, base: before });
    expect(applyXmlDraft(runtime.controller.page, id)).toBe('unchanged');
    expect(hasXmlDraft(id)).toBe(false);
    expect(xml()).toBe(before);
  });

  it('a draft is kept for after a crash, and forgotten once it is applied', async () => {
    const { runtime, id, draft } = setup();
    const kept = () => runtime.context.platform.recovery.loadDrafts();
    const text = draft((x) => x.replace(/ title="[^"]*"/, ' title="Kept"'));
    await expect.poll(async () => (await kept()).map((d) => d.text)).toEqual([text]);
    applyXmlDraft(runtime.controller.page, id);
    await expect.poll(async () => (await kept()).length).toBe(0);
  });

  it('a title typed in the Item tab is taken back by undo on the page (ADR 0062 G1)', () => {
    const { runtime, id, step, title } = setup();
    const before = title();
    runtime.controller.page.setAttrs(id, { title: 'A new title' }, 'attr-title');
    expect(step('undo')).toBe(true);
    expect(title()).toBe(before);
    expect(step('redo')).toBe(true);
    expect(title()).toBe('A new title');
  });
});
