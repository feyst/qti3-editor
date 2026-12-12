import type { EditorView } from '@tiptap/pm/view';

/** Paste from the system clipboard (Edit > Paste); rejects when the browser does not allow reading it. */
export async function pasteFromClipboard(view: EditorView, plain: boolean): Promise<void> {
  const clipboard = navigator.clipboard as Clipboard | undefined;
  if (!clipboard) throw new Error('no clipboard');
  if (!plain && 'read' in clipboard) {
    for (const entry of await clipboard.read()) {
      if (entry.types.includes('text/html')) {
        view.pasteHTML(await (await entry.getType('text/html')).text());
        return;
      }
    }
  }
  view.pasteText(await clipboard.readText());
}
