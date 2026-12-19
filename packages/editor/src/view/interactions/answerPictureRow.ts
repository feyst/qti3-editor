import type { XmlElement } from '@qti3-editor/qti-model';
import { type AnswerPicture, isRowEditable, rowPicture, setAnswerPicture } from './answerPicture';
import { resolveMediaSrc } from '../mediaSrc';
import { h, setAttr, setText } from './dom';
import type { RenderContext } from './kind';
import type { Translate } from '../types';

/**
 * The picture controls of a row of answers or options (ux-jury P1-1): a button that opens the
 * Picture dialog for this row, what the picture is (its description), and Delete picture. They
 * stand in the row after the words; the dialog is the one of Insert › Picture.
 */

/** The elements of the controls, made once per row. */
export function pictureControls(): HTMLElement[] {
  const status = h('span', 'qe-ix-pic', { 'data-ix': 'picture-status' });
  const pick = h('button', 'qe-ix-pic-pick', { type: 'button', 'data-ix': 'picture' });
  const del = h('button', 'qe-ix-pic-delete', { type: 'button', 'data-ix': 'picture-delete' });
  // The picture itself, small: its description is the text beside it, so the image adds no name.
  const thumb = h('img', 'qe-ix-thumb', { alt: '', 'data-ix': 'picture-thumb' });
  const box = h('span', 'qe-ix-pics');
  box.append(thumb, status, pick, del);
  return [box];
}

/** Brings the controls of one row in step with its element. `name` is how messages call the row. */
export function patchPictureControls(
  li: HTMLElement,
  t: Translate,
  row: XmlElement,
  name: string,
  controlId: string,
): void {
  const status = li.querySelector<HTMLElement>('[data-ix="picture-status"]');
  const pick = li.querySelector<HTMLButtonElement>('button[data-ix="picture"]');
  const del = li.querySelector<HTMLButtonElement>('button[data-ix="picture-delete"]');
  if (!status || !pick || !del) return;
  setAttr(pick, 'data-control-id', controlId);
  setAttr(del, 'data-control-id', `${controlId}.delete`);
  const picture = rowPicture(row);
  const thumb = li.querySelector<HTMLImageElement>('img[data-ix="picture-thumb"]');
  if (thumb) {
    thumb.hidden = picture === null;
    if (picture) {
      const src = resolveMediaSrc(picture.src);
      if (thumb.getAttribute('src') !== src) thumb.setAttribute('src', src);
      setAttr(thumb, 'width', picture.width ?? null);
      setAttr(thumb, 'height', picture.height ?? null);
    }
  }
  const editable = isRowEditable(row);
  setText(
    pick,
    t(picture ? 'editor.interaction.picture.change' : 'editor.interaction.picture.add'),
  );
  setAttr(
    pick,
    'aria-label',
    t(picture ? 'editor.interaction.picture.changeFor' : 'editor.interaction.picture.addFor', {
      name,
    }),
  );
  pick.disabled = !editable;
  setAttr(pick, 'title', editable ? null : t('editor.interaction.picture.complex'));
  setText(
    status,
    picture
      ? picture.alt === ''
        ? t('editor.interaction.picture.decorative')
        : t('editor.interaction.picture.is', { alt: picture.alt })
      : '',
  );
  status.hidden = picture === null;
  del.hidden = picture === null;
  setText(del, t('editor.interaction.picture.delete'));
  setAttr(del, 'aria-label', t('editor.interaction.picture.deleteFor', { name }));
}

/**
 * A click on one of the controls of a row. Returns whether it was one (the caller stops there).
 * `nameOf` says how messages call the row with that identifier.
 */
export function pictureClick(
  target: HTMLElement,
  c: RenderContext,
  nameOf: (id: string) => string,
): boolean {
  const button = target.closest<HTMLButtonElement>(
    'button[data-ix="picture"], button[data-ix="picture-delete"]',
  );
  const id = button?.closest<HTMLElement>('.qe-ix-row')?.dataset['id'];
  if (!button || id === undefined) return false;
  if (button.dataset['ix'] === 'picture') {
    c.pickPicture?.(id);
    return true;
  }
  c.edit({
    xml: setAnswerPicture(c.xml, id, null),
    step: true,
    focus: `[data-id="${CSS.escape(id)}"] button[data-ix="picture"]`,
    announce: c.t('editor.interaction.picture.deleted', { name: nameOf(id) }),
  });
  return true;
}

export type { AnswerPicture };
