/**
 * The XML editor (CodeMirror, about a tenth of the app's code) is only needed in the XML view and the
 * "Edit XML" dialog, so it is a chunk of its own, loaded the first time one of them opens (or by the
 * idle prefetch, `lazyViews.tsx`).
 */
type XmlEditorModule = typeof import('@qti3-editor/editor/xml');

const importEditor = (): Promise<XmlEditorModule> => import('@qti3-editor/editor/xml');
let importer = importEditor;
let loading: Promise<XmlEditorModule> | null = null;
let loaded: XmlEditorModule | null = null;

export function loadXmlEditor(): Promise<XmlEditorModule> {
  loading ??= importer().then(
    (module) => (loaded = module),
    (error: unknown) => {
      // A failed load (an update replaced the files, say) is tried again next time.
      loading = null;
      throw error;
    },
  );
  return loading;
}

/**
 * Runs `start` with the editor module: at once when it is loaded, so a view mounts its editor in the
 * same render as before the split; otherwise as soon as it has loaded. A failed load is tried once
 * more; when that fails too, `failed` runs, and the view offers Try again (`LoadFailed`). The caller
 * checks whether it still wants the editor (unmounted in between).
 */
export function withXmlEditor(start: (module: XmlEditorModule) => void, failed: () => void): void {
  if (loaded) {
    start(loaded);
    return;
  }
  loadXmlEditor()
    .catch(() => loadXmlEditor())
    .then(start, failed);
}

/**
 * Forgets the loaded editor, so a test goes the way of a first open; `load` stands in for the
 * import (a failing one, say) until the next call.
 */
export function forgetXmlEditorForTests(load: () => Promise<XmlEditorModule> = importEditor): void {
  loaded = null;
  loading = null;
  importer = load;
}
