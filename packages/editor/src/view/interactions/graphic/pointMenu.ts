import type { MenuEntry, RenderContext } from '../kind';
import { type GraphicModel, moveRow, removeRow } from './areas';
import { type GraphicStore, orderOf } from './panel';

/**
 * The row menu of select point and position object (Shift+F10 on a row): like the one of the other
 * graphic kinds (`hotspot.ts`), but over a model that lives in a store, and without a name or a key.
 */
export function pointMenu(store: GraphicStore, allowEmpty: boolean) {
  return (ctx: RenderContext, anchor: Element | null): MenuEntry[] => {
    const rowEl = anchor?.closest<HTMLElement>('.qe-gx-row');
    const id = rowEl?.dataset['id'];
    if (!rowEl || !id) return [];
    const model: GraphicModel = store.read(ctx);
    const order = orderOf(ctx.state, 'listed');
    const index = model.rows.findIndex((r) => r.id === id);
    if (index < 0) return [];
    const up = moveRow(model, id, -1, order);
    const down = moveRow(model, id, 1, order);
    const removed = removeRow(model, id, order, allowEmpty);
    const write = (next: GraphicModel, announce?: string) => {
      ctx.edit({ ...store.write(ctx, next, model), step: true, ...(announce ? { announce } : {}) });
    };
    const entry = (
      eid: string,
      labelKey: string,
      run: () => void,
      more: Partial<MenuEntry> = {},
    ): MenuEntry => ({ id: eid, labelKey, run, ...more });
    return [
      entry('shapeOnPicture', 'editor.graphic.menu.shapeOnPicture', () => {
        rowEl.closest('.qe-gx')?.dispatchEvent(new CustomEvent('qe-gx-pen', { detail: id }));
      }),
      entry('exactCoordinates', 'editor.graphic.menu.exactCoordinates', () => {
        rowEl.closest('.qe-gx')?.dispatchEvent(new CustomEvent('qe-gx-coords', { detail: id }));
      }),
      entry(
        'moveUp',
        'editor.menu.moveUp',
        () => {
          write(up.model);
        },
        up.moved ? {} : { disabled: true, reasonKey: up.reasonKey ?? 'editor.menu.reason.top' },
      ),
      entry(
        'moveDown',
        'editor.menu.moveDown',
        () => {
          write(down.model);
        },
        down.moved
          ? {}
          : { disabled: true, reasonKey: down.reasonKey ?? 'editor.menu.reason.bottom' },
      ),
      entry(
        'deleteArea',
        'editor.graphic.menu.deleteArea',
        () => {
          if (removed) write(removed.model, ctx.t('editor.graphic.row.removed'));
        },
        removed ? {} : { disabled: true, reasonKey: 'editor.graphic.row.lastArea' },
      ),
    ];
  };
}
