import type { Node as PMNode } from '@tiptap/pm/model';
import { blockLabel } from '../page/blockModel';
import type { Translate } from './types';

/** The plain-language name of a block, translated. */
export function blockName(t: Translate, node: PMNode): string {
  const { key, params } = blockLabel(node);
  return t(key, params);
}

/** vlak.md section 4: "{Blocklabel}. Block {n} of {m}. Enter to edit, ..." */
export function announceBlockSelected(
  t: Translate,
  node: PMNode,
  index: number,
  count: number,
  label?: string,
): string {
  return t('editor.page.announce.blockSelected', {
    label: label ?? blockName(t, node),
    n: index + 1,
    m: count,
  });
}
