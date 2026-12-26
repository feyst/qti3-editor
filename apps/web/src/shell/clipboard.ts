import { NodeSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';

/** A paste event with this content, so that a paste from the menu takes the way of Ctrl+V. */
function pasteEvent(html: string, text: string): ClipboardEvent {
  const clipboardData = new DataTransfer();
  if (html) clipboardData.setData('text/html', html);
  clipboardData.setData('text/plain', text);
  return new ClipboardEvent('paste', { clipboardData, cancelable: true });
}

/** Paste from the system clipboard (Edit > Paste); rejects when the browser does not allow reading it. */
export async function pasteFromClipboard(view: EditorView, plain: boolean): Promise<void> {
  const clipboard = navigator.clipboard as Clipboard | undefined;
  if (!clipboard) throw new Error('no clipboard');
  if (!plain && 'read' in clipboard) {
    for (const entry of await clipboard.read()) {
      if (entry.types.includes('text/html')) {
        const html = await (await entry.getType('text/html')).text();
        const text = entry.types.includes('text/plain')
          ? await (await entry.getType('text/plain')).text()
          : '';
        view.pasteHTML(html, pasteEvent(html, text));
        return;
      }
    }
  }
  const text = await clipboard.readText();
  view.pasteText(text, pasteEvent('', text));
}

/**
 * Cut or copy from a menu. With a whole object selected (a question, a picture, a formula) the focus is
 * on its frame, and the browser sends the event of `execCommand` to a place in it that the page leaves
 * to the controls there. The object then goes to the clipboard here.
 */
export function cutOrCopy(view: EditorView | null, verb: 'cut' | 'copy'): void {
  const onEvent = (event: ClipboardEvent) => {
    if (!view || !event.clipboardData || !(view.state.selection instanceof NodeSelection)) return;
    const { dom, text } = view.serializeForClipboard(view.state.selection.content());
    event.preventDefault();
    event.stopPropagation();
    event.clipboardData.clearData();
    event.clipboardData.setData('text/html', dom.innerHTML);
    event.clipboardData.setData('text/plain', text);
    if (verb === 'cut')
      view.dispatch(view.state.tr.deleteSelection().scrollIntoView().setMeta('uiEvent', 'cut'));
  };
  document.addEventListener(verb, onEvent, true);
  // eslint-disable-next-line @typescript-eslint/no-deprecated -- the only way to cut and copy from a menu item
  document.execCommand(verb);
  document.removeEventListener(verb, onEvent, true);
}
