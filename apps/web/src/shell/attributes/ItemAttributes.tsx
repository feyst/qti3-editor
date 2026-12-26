import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from '../store';
import { XmlAttributes } from './SharedAttributes';
import {
  ITEM_GENERAL,
  bodyAttrs,
  bodyElement,
  itemElement,
  withItemData,
} from './itemAttributeEdits';

/**
 * Item › Attributes (ADR 0056): the attributes of the item (`qti-assessment-item/@data-*`; title,
 * label and language stay in General) and of its body (`qti-item-body`: id, class, label,
 * `xml:lang`, dir, data-catalog-idref). The body has no `lang`, so its language is `xml:lang`
 * (ADR 0016 §1). The rows come from the XSD through `XmlAttributes`.
 */
export function ItemAttributeSections({ doc }: { doc: Doc }) {
  const { controller } = useShell();
  const item = controller.page.currentItem(doc.id);
  const editor = controller.page.editor(doc.id);
  if (!item) return null;
  return (
    <>
      <XmlAttributes
        key={`item-${doc.id}`}
        element={itemElement(item)}
        title={editorT('page.attr.item')}
        covered={(name) => ITEM_GENERAL.has(name)}
        apply={(next) => {
          controller.page.editItem(doc.id, (now) => withItemData(now, next), 'item-attributes');
        }}
      />
      {editor ? (
        <XmlAttributes
          key={`body-${doc.id}`}
          element={bodyElement(editor.view.state.doc.attrs)}
          title={editorT('page.attr.body')}
          apply={(next) => {
            const { view } = editor;
            let tr = view.state.tr;
            for (const [key, value] of Object.entries(bodyAttrs(next)))
              tr = tr.setDocAttribute(key, value);
            view.dispatch(tr);
          }}
        />
      ) : null}
    </>
  );
}
