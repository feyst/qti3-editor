import { readStylesheets, writeStylesheets } from '@qti3-editor/qti-model';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { StylesheetsEditor } from '../test/StylesheetsDialog';

/**
 * Format › Item stylesheets… (ADR 0046 §3, ADR 0019): the same editor as Test › Style sheets…, for
 * the `qti-stylesheet` elements of the item (info§7.36). OK is one step of the item (Ctrl+Z).
 */
export function ItemStylesheetsDialog({ docId }: { docId: string }) {
  const { store, controller } = useShell();
  const item = controller.page.currentItem(docId);
  if (!item) return null;
  const close = () => {
    store.getState().setDialog(null);
    controller.focusDocument();
  };
  return (
    <StylesheetsEditor
      initial={readStylesheets(item.root)}
      text={{
        title: editorT('props.styles.item.title'),
        intro: editorT('props.styles.item.intro'),
        none: editorT('props.styles.item.none'),
      }}
      idPrefix="item.css"
      dialogId="item-stylesheets"
      onSave={(rows) => {
        controller.page.editItem(
          docId,
          (now) => ({ ...now, root: writeStylesheets(now.root, rows) }),
          'item-stylesheets',
        );
      }}
      onClose={close}
    />
  );
}
