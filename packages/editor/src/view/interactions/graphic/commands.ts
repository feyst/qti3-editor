import { closeHistory } from '@tiptap/pm/history';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { XmlElement } from '@qti3-editor/qti-model';
import { registerCommand } from '../registry';
import {
  CHOICE_OF,
  type ChoiceName,
  type OrderMode,
  readImage,
  readModel,
  resizePicture,
  withImage,
  writeModel,
} from './areas';
import { orderOf } from './panel';
import type { Pt } from './geometry';

/**
 * `graphic.setPicture` { pos, src?, alt?, width?, height?, scale? }: gives a graphic object another
 * picture, or another size (grafisch.md 2.8). With `scale` (the default) the areas move and scale
 * with the picture; without, coordinates stay and the areas that fall outside are counted. One
 * transaction (Ctrl+Z puts picture, areas and key back). `extraPoints` of a kind (correct points,
 * the place of objects) are scaled by the hook `scalePoints`.
 */

/** What a kind keeps besides the areas that has to scale with the picture (select point: its correct points). */
export interface PictureScaler {
  points(node: PMNode): Pt[];
  apply(node: PMNode, points: Pt[]): Record<string, unknown>;
  /**
   * 3b point: a kind whose areas live outside the interaction XML (select point: the area map of the
   * declaration; position object: the places of its objects) scales them itself and returns the
   * attributes of the node (`xml`, `key`, `editor`) for the new size.
   */
  resize?(
    node: PMNode,
    width: number,
    height: number,
    scale: boolean,
  ): { attrs: Record<string, unknown>; circlesToPoly: number; outside: number };
}

const scalers = new Map<string, PictureScaler>();
export const registerPictureScaler = (element: string, scaler: PictureScaler): void => {
  scalers.set(element, scaler);
};

registerCommand('graphic.setPicture', (view, env, args) => {
  const pos = args['pos'];
  if (typeof pos !== 'number') return { ok: true };
  const node = view.state.doc.nodeAt(pos);
  const xml = node?.attrs['xml'] as XmlElement | undefined;
  if (!node || !xml) return { ok: true };
  const choice: ChoiceName | undefined = CHOICE_OF[xml.name];
  const scale = args['scale'] !== false;
  const state = (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {};
  const order: OrderMode = orderOf(state, 'listed');
  const { t } = env;

  let next = xml;
  let say = '';
  const model = choice ? readModel(xml, choice) : null;
  const width = typeof args['width'] === 'number' ? args['width'] : (model?.image.width ?? 0);
  const height = typeof args['height'] === 'number' ? args['height'] : (model?.image.height ?? 0);
  const scaler = scalers.get(xml.name);
  let attrs: Record<string, unknown> = {};
  const pictureSize = readImage(xml);
  if (
    !model &&
    scaler?.resize &&
    width > 0 &&
    height > 0 &&
    (width !== pictureSize.width || height !== pictureSize.height)
  ) {
    const out = scaler.resize(node, width, height, scale);
    attrs = out.attrs;
    if (out.attrs['xml']) next = out.attrs['xml'] as XmlElement;
    next = withImage(next, { width, height });
    say = scale
      ? t('editor.graphic.props.scaled', {
          width,
          height,
          circles: out.circlesToPoly
            ? t('editor.graphic.props.circlesToPoly', { count: out.circlesToPoly })
            : '',
        })
      : t('editor.graphic.props.notScaled', {
          outside: out.outside ? t('editor.graphic.props.outside', { count: out.outside }) : '',
        });
  }
  if (
    model &&
    width > 0 &&
    height > 0 &&
    (width !== model.image.width || height !== model.image.height)
  ) {
    const out = resizePicture(
      model,
      width,
      height,
      scale,
      scaler ? scaler.points(node) : [],
      order,
    );
    next = out.model.xml;
    if (scaler && scale) attrs = scaler.apply(node, out.points);
    say = scale
      ? t('editor.graphic.props.scaled', {
          width,
          height,
          circles: out.circlesToPoly
            ? t('editor.graphic.props.circlesToPoly', { count: out.circlesToPoly })
            : '',
        })
      : t('editor.graphic.props.notScaled', {
          outside: out.outside ? t('editor.graphic.props.outside', { count: out.outside }) : '',
        });
  }
  const change: { src?: string; alt?: string } = {};
  if (typeof args['src'] === 'string') change.src = args['src'];
  if (typeof args['alt'] === 'string') change.alt = args['alt'];
  if (Object.keys(change).length > 0) next = withImage(next, change);
  if (choice) next = writeModel(readModel(next, choice), order);
  const tr = view.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs, xml: next });
  view.dispatch(closeHistory(tr));
  if (say) env.callbacks.announce(say);
  return { ok: true };
});
