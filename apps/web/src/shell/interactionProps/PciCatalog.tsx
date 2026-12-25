import {
  readCatalogs,
  supportLabelKey,
  unlinkCatalog,
  type CatalogTarget,
  type DialogRequest,
  type PageEditor,
} from '@qti3-editor/editor';
import type { ItemDocument, XmlElement, XmlNode } from '@qti3-editor/qti-model';
import { useRef, useState } from 'react';
import { CatalogDialog } from '../a11y/CatalogDialog';
import type { CatalogHost } from '../a11y/catalogActions';
import { cardSummary } from '../a11y/CatalogSection';
import { useShellState } from '../context';
import { editorT } from '../editorTexts';
import { activeDoc } from '../store';

type Request = Extract<DialogRequest, { kind: 'catalog' }>;

const REF = 'data-catalog-idref';

const textOf = (node: XmlNode): string =>
  node.kind === 'text'
    ? node.value
    : node.kind === 'element'
      ? node.children.map(textOf).join('')
      : '';

/** The first element of the custom question that points at the catalog. */
function referrer(el: XmlElement, id: string): XmlElement | null {
  if (el.attributes[REF] === id) return el;
  for (const child of el.children) {
    const found = child.kind === 'element' ? referrer(child, id) : null;
    if (found) return found;
  }
  return null;
}

/** Without the references to a catalog that is gone (never a reference without catalog). */
function unlinked(el: XmlElement, id: string): XmlElement {
  const attributes = { ...el.attributes };
  if (attributes[REF] === id) Reflect.deleteProperty(attributes, REF);
  return {
    ...el,
    attributes,
    children: el.children.map((c) => (c.kind === 'element' ? unlinked(c, id) : c)),
  };
}

// The catalog functions read and write the `qti-catalog-info` of a root, here the interaction's.
const asItem = (root: XmlElement) => ({ root }) as unknown as ItemDocument;

/**
 * The `qti-catalog-info` of a custom question itself (info§5.26): its texts are in the markup of
 * the custom question, so the cards are changed here and the references stay where they are.
 */
export function PciCatalog({
  xml,
  editor,
  onChange,
}: {
  xml: XmlElement;
  editor: PageEditor;
  onChange: (next: XmlElement) => void;
}) {
  const [open, setOpen] = useState<{ id: string; request: Request } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const doc = useShellState(activeDoc);
  const catalogs = readCatalogs(asItem(xml));
  if (catalogs.length === 0) return null;

  const excerptOf = (id: string): string => {
    const found = referrer(xml, id);
    const text = found ? textOf(found).replace(/\s+/g, ' ').trim() : '';
    return text.length > 40 ? `${text.slice(0, 39)}…` : text;
  };
  const show = (id: string, support: string | undefined, button: HTMLElement) => {
    opener.current = button;
    const excerpt = excerptOf(id);
    const target: CatalogTarget = {
      kind: 'block',
      pos: -1,
      idBase: id,
      idref: id,
      excerpt,
      type: 'other',
      n: 0,
    };
    setOpen({
      id,
      request: { kind: 'catalog', mode: 'alternative', target, ...(support ? { support } : {}) },
    });
  };
  const host = (id: string): CatalogHost => ({
    // The text is not in the page: only the focus goes back, to the button that opened it.
    editor: {
      view: editor.view,
      focus: () => {
        opener.current?.focus();
      },
    } as unknown as PageEditor,
    fixed: id,
    item: () => asItem(xml),
    edit: (change) => {
      const next = change(asItem(xml))?.root;
      if (!next) return false;
      const gone = !readCatalogs(asItem(next)).some((c) => c.id === id);
      // The question above the custom part may point at it too.
      if (gone) unlinkCatalog(editor.view, id);
      onChange(gone ? unlinked(next, id) : next);
      return true;
    },
  });
  const kindName = (support: string): string => {
    const { key, params } = supportLabelKey(support);
    return editorT(key, params);
  };

  return (
    <div className="qe-a11y-stack" data-pci-catalog>
      <p className="qe-field-label">{editorT('page.props.pci.catalogTitle')}</p>
      {catalogs.map((catalog) => {
        const name = excerptOf(catalog.id) || catalog.id;
        return (
          <div key={catalog.id} data-catalog={catalog.id}>
            <p className="qe-hint">{editorT('page.props.pci.catalogFor', { name })}</p>
            {catalog.cards.map((card) => (
              <div key={card.support} className="qe-a11y-row">
                <span>
                  {kindName(card.support)}: {cardSummary(card)}
                </span>
                <button
                  type="button"
                  className="qe-btn qe-a11y-btn"
                  data-control-id="pci.catalog.edit"
                  aria-label={editorT('a11y.catalog.table.editNamed', {
                    kind: kindName(card.support),
                    name,
                  })}
                  onClick={(e) => {
                    show(catalog.id, card.support, e.currentTarget);
                  }}
                >
                  {editorT('a11y.catalog.table.edit')}
                </button>
              </div>
            ))}
            <button
              type="button"
              className="qe-btn qe-a11y-btn"
              data-control-id="pci.catalog.add"
              onClick={(e) => {
                show(catalog.id, undefined, e.currentTarget);
              }}
            >
              {editorT('page.props.pci.catalogAdd', { name })}
            </button>
          </div>
        );
      })}
      {open && doc && (
        <CatalogDialog
          doc={doc}
          request={open.request}
          via={{
            host: host(open.id),
            show: (request) => {
              setOpen({ id: open.id, request });
            },
            close: () => {
              setOpen(null);
            },
          }}
        />
      )}
    </div>
  );
}
