/**
 * Loading the Citolab player once: its custom elements and its stylesheet. Shared by the item
 * preview (`index.ts`) and the test preview (`test.ts`).
 */

import { sandboxPciFrames } from './pciSandbox';

const STYLE_MARK = 'data-qti-preview-style';

let loading: Promise<void> | undefined;

/**
 * Registers the Citolab custom elements once; later calls reuse the same promise. PCI frames are
 * sandboxed right after (ADR 0071).
 */
export function loadPreviewRenderer(): Promise<void> {
  loading ??= import('@citolab/qti-components').then(() => {
    sandboxPciFrames();
  });
  return loading;
}

/**
 * What the player's stylesheet leaves to the editor. A table cell without content collapses to its
 * padding, so empty rows look like thin double lines; here they keep the height of a line of text,
 * as on the page. Style only: the QTI is not touched.
 */
const OVERLAY = `
qti-assessment-item :is(td, th):empty::after,
qti-assessment-item :is(td, th) > p:only-child:empty::after { content: '\\a0'; }
`;

/** The player's stylesheet, once per document. It is written in CSS layers, so the unlayered
 * styles of the app win over it. */
export async function ensureStyles(doc: Document): Promise<void> {
  if (doc.head.querySelector(`style[${STYLE_MARK}]`)) return;
  const { default: css } = await import('@citolab/qti-components/item.css?inline');
  if (doc.head.querySelector(`style[${STYLE_MARK}]`)) return;
  const style = doc.createElement('style');
  style.setAttribute(STYLE_MARK, '');
  style.textContent = css + OVERLAY;
  doc.head.appendChild(style);
}
