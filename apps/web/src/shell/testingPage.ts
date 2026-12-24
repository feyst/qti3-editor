// For component tests that need the real page: a new item in the in-memory runtime, mounted, so
// that item steps, undo and the XML go the way they go in the app.
import { serializeItem } from '@qti3-editor/qti-model';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

export function mountNewItem() {
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem();
  const host = document.createElement('div');
  document.body.appendChild(host);
  runtime.controller.page.mount(id, host);
  const doc = () => {
    const found = activeDoc(runtime.store.getState());
    if (!found) throw new Error('no doc');
    return found;
  };
  const editor = () => {
    const found = runtime.controller.page.editor(id);
    if (!found) throw new Error('no editor');
    return found;
  };
  const xml = () => {
    const item = runtime.controller.page.currentItem(id);
    return item ? serializeItem(item, { pretty: true }) : '';
  };
  const unmount = () => {
    runtime.controller.page.unmount(id);
    host.remove();
  };
  return { runtime, wrapper, id, doc, editor, xml, unmount };
}

/** jsdom has no layout; the page asks for rectangles when it scrolls. */
export function stubLayout(): void {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
}

export async function xsdErrors(source: string): Promise<string[]> {
  const path = new URL('../../../../packages/editor/test/helpers.ts', import.meta.url).pathname;
  const mod = (await import(/* @vite-ignore */ path)) as {
    validateXsd: (
      x: Record<string, string>,
    ) => Promise<Record<string, { valid: boolean; errors: string[] }>>;
  };
  const r = (await mod.validateXsd({ x: source }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
}
