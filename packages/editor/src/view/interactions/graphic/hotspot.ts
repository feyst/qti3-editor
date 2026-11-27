import { createElement, type QtiChild, type XmlElement } from '@qti3-editor/qti-model';
import type { DialogRequest, Translate } from '../../types';
import { letPickUpTo, maxChoices, replaceCorrect, toggleCorrect } from '../choice';
import { h } from '../dom';
import type { Binding, InteractionKind, MenuEntry, RenderContext, TryItSpec } from '../kind';
import { attachMenu, registerKind } from '../registry';
import {
  addRow,
  duplicateRow,
  moveRow,
  type AreaRow,
  type GraphicModel,
  pictureElement,
  readModel,
  removeRow,
} from './areas';
import { orderOf, type GraphicSpec, renderGraphic } from './panel';

/**
 * Hotspot, "Click areas on a picture" (grafisch.md 4.1, 4.2, 7.2): the rows are the areas
 * (`qti-hotspot-choice`), the key is the set of areas marked correct, one `qti-value` each.
 * Marking follows 3a: an offer above the maximum, a refusal when the author set it.
 */

const HOTSPOT = 'qti-hotspot-interaction' as const;

/** The dialog that has to come first: a picture and its description (ALT-01), never decorative. */
export const pictureDialog = (
  interaction: string,
  args: Record<string, unknown>,
): DialogRequest | null => {
  const src = typeof args['src'] === 'string' ? args['src'] : '';
  const alt = typeof args['alt'] === 'string' ? args['alt'] : '';
  if (src.trim() !== '' && alt.trim() !== '') return null;
  return {
    kind: 'graphicImage',
    interaction,
    mode: 'insert',
    pos: null,
    src,
    alt,
    width: typeof args['width'] === 'number' ? args['width'] : 600,
    height: typeof args['height'] === 'number' ? args['height'] : 400,
  };
};

/** The arguments of the insert command as a picture. */
export const pictureArgs = (args: Record<string, unknown>) => ({
  src: typeof args['src'] === 'string' ? args['src'] : '',
  alt: typeof args['alt'] === 'string' ? args['alt'] : '',
  width: Number(args['width'] ?? 600) || 600,
  height: Number(args['height'] ?? 400) || 400,
});

/** A new hotspot question: prompt, picture and one area that is not drawn yet (the placeholder). */
export function createHotspot(
  responseIdentifier: string,
  args: Record<string, unknown> = {},
): { xml: XmlElement; key: string[] } {
  const base = createElement(
    HOTSPOT,
    { 'response-identifier': responseIdentifier, 'max-choices': '1' },
    [createElement('qti-prompt', {}, []), pictureElement(pictureArgs(args))] as unknown as QtiChild<
      typeof HOTSPOT
    >[],
  );
  const model = readModel(base, 'qti-hotspot-choice');
  return { xml: addRow(model).model.xml, key: [] };
}

function declare(xml: XmlElement): Binding {
  return {
    baseType: 'identifier',
    cardinality: maxChoices(xml) === 1 ? 'single' : 'multiple',
  };
}

const pickText = (t: Translate, max: number): string =>
  max === 1
    ? t('editor.graphic.pick.one')
    : max === 0
      ? t('editor.graphic.pick.any')
      : t('editor.graphic.pick.upTo', { count: max });

const spec: GraphicSpec = {
  id: 'hotspot',
  choice: 'qti-hotspot-choice',
  canvasKind: 'areas',
  defaultOrder: 'listed',
  rowKey: {
    text: (t, pressed) =>
      pressed ? `✓ ${t('editor.interaction.choice.mark')}` : t('editor.interaction.choice.mark'),
    label: (api, row) => api.ctx.t('editor.graphic.row.markLabel', { name: api.rowName(row) }),
    pressed: (api, row) => api.ctx.key.includes(row.id),
    toggle(api, row) {
      const { ctx } = api;
      const result = toggleCorrect(ctx.xml, ctx.key, row.id, ctx.state['maxSource']);
      // By key the focus stays where it was (the name); by click it stays on the button (3a, R8).
      const at = document.activeElement;
      const control = at instanceof HTMLElement ? (at.dataset['gx'] ?? '') : '';
      const focus =
        control === 'name' || control === 'mark'
          ? `.qe-gx-row[data-id="${CSS.escape(row.id)}"] [data-gx="${control}"]`
          : undefined;
      if (result.kind === 'changed') {
        ctx.edit({
          ...result.change,
          ...(focus ? { focus } : {}),
          announce: ctx.t(
            result.on ? 'editor.interaction.markCorrect.on' : 'editor.interaction.markCorrect.off',
            { name: api.rowName(row), count: result.change.key?.length ?? 0 },
          ),
        });
      } else if (result.kind === 'ask') {
        api.say(ctx.t('editor.interaction.markCorrect.ask', { count: result.wanted }));
        api.offer(result.id, result.wanted);
      } else {
        api.say(ctx.t('editor.interaction.markCorrect.refused', { max: result.max }));
      }
    },
    answerOffer(api, which, id, wanted) {
      const { ctx } = api;
      const focus = `.qe-gx-row[data-id="${CSS.escape(id)}"] [data-gx="mark"]`;
      if (which === 'offer-yes')
        ctx.edit({
          ...letPickUpTo(ctx.xml, ctx.key, id, wanted),
          focus,
          announce: ctx.t('editor.interaction.max.raised', { count: wanted }),
        });
      else ctx.edit({ ...replaceCorrect(id), focus });
    },
  },
  canvasArea: (api, row) => ({ correct: api.ctx.key.includes(row.id) }),
  keyAfter: (after, key) => key.filter((k) => after.rows.some((r) => r.id === k)),
  summary(t, model, key) {
    const picture = model.image.alt.trim()
      ? t('editor.graphic.pictureOf', { alt: model.image.alt.trim() })
      : t('editor.graphic.pictureNoAlt');
    return t('editor.graphic.hotspot.summary', {
      picture,
      areas: model.rows.length,
      correct: key.length,
      pick: pickText(t, maxChoices(model.xml)),
    });
  },
};

// ---- Try it: areas are buttons ----------------------------------------------------------------------

const tryIt: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    const model = readModel(xml, 'qti-hotspot-choice');
    const single = maxChoices(xml) === 1;
    const group = h('div', 'qe-try-set', {
      role: 'group',
      'aria-label': t('editor.graphic.try.label'),
    });
    const buttons = model.rows.map((row, i) => {
      const b = h('button', 'qe-try-area', {
        type: 'button',
        'data-id': row.id,
        'aria-pressed': 'false',
      });
      b.textContent = row.name.trim() || t('editor.graphic.row.placeholderName', { n: i + 1 });
      b.addEventListener('click', () => {
        const on = b.getAttribute('aria-pressed') !== 'true';
        if (single && on) for (const o of buttons) o.setAttribute('aria-pressed', 'false');
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      group.append(b);
      return b;
    });
    host.append(group);
    return {
      given: () =>
        buttons
          .filter((b) => b.getAttribute('aria-pressed') === 'true')
          .map((b) => b.dataset['id'] ?? ''),
      fill: () => {
        for (const b of buttons)
          b.setAttribute(
            'aria-pressed',
            ctx.key.includes(b.dataset['id'] ?? '') ? 'true' : 'false',
          );
      },
    };
  },
};

export const hotspotKind: InteractionKind = {
  element: HOTSPOT,
  id: 'hotspot',
  inline: false,
  ownEvents: true,
  create: createHotspot,
  dialog: (args) => pictureDialog('hotspot', args),
  declare: (xml) => declare(xml),
  summary: (t, xml, key) => spec.summary(t, readModel(xml, spec.choice), key, {}),
  render: (host: HTMLElement, ctx: RenderContext) => {
    renderGraphic(spec, host, ctx);
  },
  tryIt,
  firstControl: '.qe-gx-prompt',
};

export { spec as hotspotSpec };

// ---- the row menu -----------------------------------------------------------------------------------

/** Menu of one area (Shift+F10 on a row; grafisch.md section 3). Shared with the other graphic kinds. */
export function areaMenu(
  choice: GraphicSpec['choice'],
  withKey: boolean,
  /** What the key and the XML become after a gesture of the menu (graphic associate: pairs, `max-associations`). */
  hooks: {
    keyAfter?: (after: GraphicModel, key: readonly string[]) => string[];
    xmlAfter?: (
      after: GraphicModel,
      before: GraphicModel,
      state: Readonly<Record<string, unknown>>,
    ) => XmlElement;
    defaultOrder?: 'listed' | 'position';
  } = {},
) {
  return (ctx: RenderContext, anchor: Element | null): MenuEntry[] => {
    const rowEl = anchor?.closest<HTMLElement>('.qe-gx-row');
    const id = rowEl?.dataset['id'];
    if (!rowEl || !id) return [];
    const model: GraphicModel = readModel(ctx.xml, choice);
    const order = orderOf(ctx.state, hooks.defaultOrder ?? 'listed');
    const xmlOf = (after: GraphicModel): XmlElement =>
      hooks.xmlAfter ? hooks.xmlAfter(after, model, ctx.state) : after.xml;
    const keyOf = (after: GraphicModel): string[] | undefined =>
      hooks.keyAfter ? hooks.keyAfter(after, ctx.key) : undefined;
    const keyPart = (after: GraphicModel): { key?: string[] } => {
      const k = keyOf(after);
      return k ? { key: k } : {};
    };
    const row: AreaRow | undefined = model.rows.find((r) => r.id === id);
    if (!row) return [];
    const up = moveRow(model, id, -1, order);
    const down = moveRow(model, id, 1, order);
    const removed = removeRow(model, id, order);
    const copy = duplicateRow(model, id, order);
    const entry = (
      eid: string,
      labelKey: string,
      run: () => void,
      more: Partial<MenuEntry> = {},
    ): MenuEntry => ({ id: eid, labelKey, run, ...more });
    return [
      ...(withKey && row.placed
        ? [
            entry(
              'markCorrect',
              'editor.menu.markCorrect',
              () => {
                rowEl.querySelector<HTMLButtonElement>('[data-gx="mark"]')?.click();
              },
              { checked: ctx.key.includes(id) },
            ),
          ]
        : []),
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
          ctx.edit({
            xml: xmlOf(up.model),
            ...keyPart(up.model),
            step: true,
            announce: ctx.t('editor.graphic.row.moved', {
              name: row.name,
              i: model.rows.findIndex((r) => r.id === id),
              n: model.rows.length,
            }),
          });
        },
        up.moved ? {} : { disabled: true, reasonKey: up.reasonKey ?? 'editor.menu.reason.top' },
      ),
      entry(
        'moveDown',
        'editor.menu.moveDown',
        () => {
          ctx.edit({
            xml: xmlOf(down.model),
            ...keyPart(down.model),
            step: true,
          });
        },
        down.moved
          ? {}
          : { disabled: true, reasonKey: down.reasonKey ?? 'editor.menu.reason.bottom' },
      ),
      entry(
        'duplicate',
        'editor.graphic.menu.duplicate',
        () => {
          if (copy)
            ctx.edit({
              xml: xmlOf(copy.model),
              ...keyPart(copy.model),
              step: true,
            });
        },
        copy ? {} : { disabled: true, reasonKey: 'editor.graphic.menu.noDuplicate' },
      ),
      entry(
        'deleteArea',
        'editor.graphic.menu.deleteArea',
        () => {
          if (removed)
            ctx.edit({
              xml: xmlOf(removed.model),
              key: keyOf(removed.model) ?? ctx.key.filter((k) => k !== id),
              step: true,
              announce: ctx.t('editor.graphic.row.removed'),
            });
        },
        removed ? {} : { disabled: true, reasonKey: 'editor.graphic.row.lastArea' },
      ),
    ];
  };
}

attachMenu('hotspot', areaMenu('qti-hotspot-choice', true));
registerKind(hotspotKind);
