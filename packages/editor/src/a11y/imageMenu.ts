import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { CommandEnv } from '../view/commands';
import type { MenuEntry } from '../view/interactions/kind';
import { markPictureDecorative } from './checkFix';
import { altStateOf } from './imageAlt';

/**
 * Shift+F10 on a picture (ADR 0043, kaart.md "Overige haken"): *Edit alt text*, *Mark as decorative*,
 * *Long description…*. `pos` is the picture, or a block that holds the selected picture.
 *
 * A formula has no entry here: its voice text and "don't read it aloud" are the speech entries
 * (`speechMenu.ts`).
 */

/** The picture the menu is about: the selected picture, else the node at `pos`. */
function pictureAt(view: EditorView, pos: number): { node: PMNode; pos: number } | null {
  const sel = view.state.selection;
  if (sel instanceof NodeSelection && sel.node.type.name === 'image')
    return { node: sel.node, pos: sel.from };
  const node = view.state.doc.nodeAt(pos);
  return node?.type.name === 'image' ? { node, pos } : null;
}

export function imageEntries(view: EditorView, env: CommandEnv, pos: number): MenuEntry[] {
  const picture = pictureAt(view, pos);
  if (!picture) return [];
  const { node } = picture;
  const state = altStateOf(node.attrs);
  const at = picture.pos;
  return [
    {
      id: 'a11y.image.editAlt',
      labelKey: 'editor.a11y.menu.editAlt',
      run: () => {
        env.callbacks.requestDialog({
          kind: 'image',
          mode: 'edit',
          pos: at,
          src: (node.attrs['src'] as string | null) ?? '',
          alt: (node.attrs['alt'] as string | null) ?? '',
          width: (node.attrs['width'] as string | null) ?? '',
          height: (node.attrs['height'] as string | null) ?? '',
          decorative: state === 'decorative',
        });
      },
    },
    {
      id: 'a11y.image.decorative',
      labelKey: 'editor.a11y.menu.decorative',
      checked: state === 'decorative',
      run: () => {
        if (state === 'decorative') {
          view.dispatch(
            view.state.tr.setNodeMarkup(at, undefined, {
              ...node.attrs,
              alt: '',
              needsDescription: true,
            }),
          );
          env.callbacks.announce(env.t('editor.a11y.announce.needsDescription'));
        } else if (markPictureDecorative(view, at)) {
          env.callbacks.announce(env.t('editor.a11y.announce.decorative'));
        }
      },
    },
    {
      id: 'a11y.image.longDescription',
      labelKey: 'editor.a11y.menu.longDescription',
      run: () => {
        env.callbacks.requestDialog({ kind: 'longDescription', pos: at });
      },
    },
  ];
}
