import { closeHistory } from '@tiptap/pm/history';
import { Plugin } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import type { XmlElement } from '@qti3-editor/qti-model';
import type { CommandEnv } from '../commands';
import type { CommandResult } from '../types';
import { isRowEditable, findRow, setAnswerPicture } from './answerPicture';
import { HOTTEXT, setWordPicture } from './hottext';
import { GAP_MATCH, setPictureWord } from './gapMatch';
import { applyOp, announcer } from './textShared';
import { addPiece, piecePictureOf, setPiecePicture } from './graphic/graphicGapMatch';
import { registerCommand, registerPlugin } from './registry';

/**
 * A picture in an answer or an option (ux-jury P1-1). `answer.setPicture` { pos, id, src, alt,
 * decorative } puts the picture in the answer `id` of the interaction at `pos` (one undo step).
 * The Picture command (Insert, toolbar) does the same while the focus is in a row of an answer or
 * option: `answerTarget` remembers that row until the focus moves anywhere else in the page.
 */

interface Target {
  frame: HTMLElement;
  id: string;
}
const targets = new WeakMap<EditorView, Target | null>();

/** Where the interaction with this frame stands now. */
function positionOf(view: EditorView, frame: HTMLElement): number | null {
  let at: number | null = null;
  view.state.doc.descendants((_n, pos) => {
    if (at === null && view.nodeDOM(pos) === frame) at = pos;
    return at === null;
  });
  return at;
}

/** The answer the focus was in last, as an interaction position and an answer identifier. */
export function answerTarget(view: EditorView): { pos: number; id: string } | null {
  const target = targets.get(view);
  if (!target) return null;
  const pos = positionOf(view, target.frame);
  return pos === null ? null : { pos, id: target.id };
}

export function putPictureInAnswer(
  view: EditorView,
  env: CommandEnv,
  args: Record<string, unknown>,
): CommandResult {
  const pos = args['pos'];
  const id = args['id'];
  const src = typeof args['src'] === 'string' ? args['src'].trim() : '';
  const decorative = args['decorative'] === true;
  const size = (v: unknown): string | undefined => {
    const text = typeof v === 'string' ? v.trim() : '';
    return /^\d+$/.test(text) && Number(text) > 0 ? String(Number(text)) : undefined;
  };
  const width = size(args['width']);
  const height = size(args['height']);
  const alt = typeof args['alt'] === 'string' ? args['alt'].trim() : '';
  const refuse = (reasonKey: string): CommandResult => {
    env.callbacks.status(env.t(reasonKey));
    return { ok: false, reasonKey };
  };
  if (typeof pos !== 'number' || typeof id !== 'string')
    return refuse('editor.interaction.picture.gone');
  const node = view.state.doc.nodeAt(pos);
  // A selectable word of a hottext question: an img in the qti-hottext (HotTextDType).
  if (node?.type.name === HOTTEXT) {
    if (src === '') return refuse('editor.interaction.picture.needsFile');
    if (!decorative && alt === '') return refuse('editor.interaction.picture.needsDescription');
    const op = setWordPicture(view.state, pos, id, {
      src,
      alt: decorative ? '' : alt,
      ...(width ? { width } : {}),
      ...(height ? { height } : {}),
    });
    return applyOp(view, env.t, announcer(env.callbacks), op);
  }
  // A picture of the word bank of a gap match: a qti-gap-img (GapImgDType, info§5.56). It is
  // dragged like a word, so it needs a description (no decorative picture).
  if (node?.type.name === GAP_MATCH) {
    if (src === '') return refuse('editor.interaction.picture.needsFile');
    if (alt === '') return refuse('editor.interaction.picture.needsDescription');
    const op = setPictureWord(view.state, pos, id === '' ? null : id, {
      src,
      alt,
      ...(width ? { width } : {}),
      ...(height ? { height } : {}),
    });
    return applyOp(view, env.t, announcer(env.callbacks), op);
  }
  const xml = node?.attrs['xml'] as XmlElement | undefined;
  if (!node || !xml) return refuse('editor.interaction.picture.gone');
  // `id` '' on a picture gap question: a new picture to drag (a qti-gap-img, which holds one img).
  const toDrag = id === '' && xml.name === 'qti-graphic-gap-match-interaction';
  // A picture to drag that is already there (a qti-gap-img): its file and description change.
  const piece =
    xml.name === 'qti-graphic-gap-match-interaction' &&
    id !== '' &&
    piecePictureOf(xml, id) !== null;
  const row = id === '' || piece ? undefined : findRow(xml, id);
  if (!toDrag && !piece && !row) return refuse('editor.interaction.picture.gone');
  if (row && !isRowEditable(row)) return refuse('editor.interaction.picture.complex');
  if (src === '') return refuse('editor.interaction.picture.needsFile');
  // A picture to drag is told apart by its description, so it cannot be decorative.
  if ((!decorative || piece) && alt === '')
    return refuse('editor.interaction.picture.needsDescription');
  const picture = {
    src,
    alt: decorative && !piece ? '' : alt,
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
  };
  const next = toDrag
    ? addPiece(xml, { form: 'img', ...picture }).xml
    : piece
      ? setPiecePicture(xml, id, picture)
      : setAnswerPicture(xml, id, picture);
  view.dispatch(
    closeHistory(view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, xml: next })),
  );
  env.callbacks.announce(
    env.t('editor.interaction.picture.set', { alt: decorative && !piece ? '' : alt }),
  );
  return { ok: true };
}

registerCommand('answer.setPicture', (view, env, args) => putPictureInAnswer(view, env, args));

registerPlugin(
  () =>
    new Plugin({
      view(view) {
        const onFocus = (e: FocusEvent) => {
          const el = e.target instanceof HTMLElement ? e.target : null;
          const row = el?.closest<HTMLElement>('.qe-ix-row[data-id]');
          const frame = row?.closest<HTMLElement>('[data-qe-object="interaction"]');
          const usable = row?.querySelector('[data-ix="picture"]:not([disabled])');
          const id = row?.dataset['id'];
          targets.set(view, frame && usable && id !== undefined ? { frame, id } : null);
        };
        view.dom.addEventListener('focusin', onFocus);
        return {
          destroy: () => {
            view.dom.removeEventListener('focusin', onFocus);
          },
        };
      },
    }),
);
