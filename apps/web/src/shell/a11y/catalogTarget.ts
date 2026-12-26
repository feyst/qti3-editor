import { catalogBlockName, catalogRowName, quoted, type CatalogTarget } from '@qti3-editor/editor';
import { editorT } from '../editorTexts';

/** Name of what the target is: `paragraph 2`, or the quoted word. Apart from CatalogDialog, so that dialog can load on demand. */
export function targetName(target: CatalogTarget): string {
  if (target.kind === 'word') return quoted(editorT, target.text);
  if (target.kind === 'row') return catalogRowName(editorT, target);
  if (target.kind === 'body') return editorT('editor.catalog.block.text');
  return catalogBlockName(editorT, target);
}
