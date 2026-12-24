// Runs before every test file. jsdom is one per worker (`isolate: false`): what a file leaves in the
// document (a mounted editor, a popover) would be found by the queries of the next one. Each file
// ends with an empty document and empty storage.
import { afterAll, vi } from 'vitest';

if (typeof document !== 'undefined') {
  afterAll(async () => {
    vi.useRealTimers();
    for (const node of [document.documentElement, document.head, document.body]) {
      for (const name of node.getAttributeNames()) node.removeAttribute(name);
    }
    document.head.replaceChildren();
    document.body.replaceChildren();
    document.title = '';
    localStorage.clear();
    sessionStorage.clear();
    // The views that are still alive read the selection that just went, on a timer of 20 ms: it
    // runs now, while there is still a document.
    await new Promise((done) => setTimeout(done, 30));
  });
}
