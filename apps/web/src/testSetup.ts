// Runs before every test file. The texts of the editor are registered when `shell/editorTexts` is
// loaded, and that module and the text modules it gathers import each other. Loaded first, as the app
// does, every text is there; entered through one of the others, the bundle would miss that module's
// texts for the rest of the worker (the test files of a worker share their modules).
import { afterAll } from 'vitest';
import './shell/editorTexts';
import { useMediaStore } from './shell/media';

// The store of chosen pictures is one per module graph, keyed by document id, and those ids start
// again in every test runtime: each file starts with it empty.
useMediaStore.setState({ chosen: {} });

// jsdom is one per worker too: what a file leaves in the document (a mounted editor, a dialog) would be
// found by the queries of the next one. Each file ends with an empty document and empty storage.
if (typeof document !== 'undefined') {
  // jsdom has no layout. ProseMirror can ask where the cursor is shortly after a focus, also in a test
  // that never looks at the page: without these the run fails on "getClientRects is not a function".
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () =>
    ({ x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }) as DOMRect;
  // The heavy screens load on demand in the app (shell/lazyViews.tsx). Loaded here, they render at
  // once, as they do after the app's idle prefetch, and tests can look at a dialog straight away.
  const { preloadViews } = await import('./shell/lazyViews');
  await preloadViews();
  await (await import('./shell/xml/load')).loadXmlEditor();
  const { cleanup } = await import('@testing-library/react');
  afterAll(() => {
    cleanup();
    for (const node of [document.documentElement, document.head, document.body]) {
      for (const name of node.getAttributeNames()) node.removeAttribute(name);
    }
    document.head.replaceChildren();
    document.body.replaceChildren();
    document.title = '';
    localStorage.clear();
    sessionStorage.clear();
  });
}
