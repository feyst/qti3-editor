import { parseItem, type ItemDocument, type XmlElement } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { createPageEditor } from '../../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../../src/view/types';

// jsdom has no layout: ProseMirror asks ranges and elements for their rectangles when it scrolls.
const noRects = () => [] as unknown as DOMRectList;
Range.prototype.getClientRects = noRects;
Range.prototype.getBoundingClientRect = () => new DOMRect();
Element.prototype.getClientRects = noRects;

export const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

export const itemXml = (body: string, declarations = '') => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.imsglobal.org/xsd/imsqtiasi_v3p0 https://purl.imsglobal.org/spec/qti/v3p0/schema/xsd/imsqti_asiv3p0p1_v1p0.xsd" identifier="i" title="t" time-dependent="false" xml:lang="en">
${declarations}
<qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;

export function editor(item: ItemDocument = parseItem(itemXml('<p>The leaves are green</p>'))) {
  const announced: string[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: (x) => announced.push(x),
    status: () => undefined,
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: () => undefined,
    requestBlockMenu: () => undefined,
    requestLeave: () => undefined,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item,
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, mount, announced };
}

export type Page = ReturnType<typeof editor>['page'];

/** Selects the first occurrence of `word` in the text of the document. */
export function selectWord(page: Page, word: string, nth = 0): void {
  const { doc } = page.view.state;
  let found = -1;
  let seen = 0;
  doc.descendants((n, pos) => {
    if (found >= 0 || !n.isText) return true;
    let from = 0;
    for (;;) {
      const at = (n.text ?? '').indexOf(word, from);
      if (at < 0) break;
      if (seen === nth) {
        found = pos + at;
        return false;
      }
      seen += 1;
      from = at + 1;
    }
    return true;
  });
  if (found < 0) throw new Error(`word "${word}" not found`);
  page.view.dispatch(
    page.view.state.tr.setSelection(TextSelection.create(doc, found, found + word.length)),
  );
}

export const declarationOf = (item: ItemDocument): XmlElement | undefined =>
  item.root.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-declaration',
  );

export const correctValues = (decl: XmlElement | undefined): string[] =>
  (decl?.children ?? [])
    .filter((c): c is XmlElement => c.kind === 'element' && c.name === 'qti-correct-response')
    .flatMap((c) => c.children)
    .filter((c): c is XmlElement => c.kind === 'element')
    .map((v) => v.children.map((x) => (x.kind === 'text' ? x.value : '')).join(''));

export function nodesOf(page: Page, type: string) {
  const out: { pos: number; attrs: Record<string, unknown>; text: string }[] = [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === type) out.push({ pos, attrs: n.attrs, text: n.textContent });
    return true;
  });
  return out;
}
