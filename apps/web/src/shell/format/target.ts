import type { PageEditor } from '@qti3-editor/editor';
import { useShell } from '../context';
import { afterDialogFrame } from '../focus';
import type { Doc } from '../store';

/** The editor a dialog of the page writes into, and how that dialog goes away. */
export interface FormatTarget {
  editor: () => PageEditor | null | undefined;
  close: () => void;
}

/** The page of a document, or a flow plane (pop-up, shared text, text of a test) that gives its own. */
export type FormatWhere = { doc: Doc; target?: never } | { doc?: never; target: FormatTarget };

export function useFormatTarget({ doc, target }: FormatWhere): FormatTarget {
  const { controller } = useShell();
  if (target) return target;
  return {
    editor: () => controller.page.editor(doc.id),
    close: () => {
      controller.page.closeDialog(doc.id);
      afterDialogFrame(() => {
        controller.focusDocument();
      });
    },
  };
}
