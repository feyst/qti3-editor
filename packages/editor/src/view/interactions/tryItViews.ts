import type { XmlElement, XmlNode } from '@qti3-editor/qti-model';
import type { Translate } from '../types';
import { h } from './dom';
import { allItems, isMatch, itemsOf, plainName } from './grid';
import type { TryCtx, TryHandle, TryItSpec } from './kind';
import { elementsOf, letter, textOf } from './model';
import { resolveMediaSrc } from '../mediaSrc';

/**
 * The student views of Try it, one per kind (interacties.md 1.5): native controls with the names
 * the preview uses. Each `build` only draws and reads; the score comes from `scoreItem` (the RP engine).
 */

const idOf = (el: XmlElement): string => el.attributes['identifier'] ?? '';

/** The element without its feedback: a student does not read it as part of the answer. */
const withoutFeedback = (el: XmlElement): XmlElement => ({
  ...el,
  children: el.children
    .filter((c) => !(c.kind === 'element' && c.name === 'qti-feedback-inline'))
    .map((c) => (c.kind === 'element' ? withoutFeedback(c) : c)),
});

const textOrName = (t: Translate, el: XmlElement, fallbackIndex: number): string =>
  textOf(withoutFeedback(el)).trim() ||
  t('editor.interaction.choice.answerName', { letter: letter(fallbackIndex) });

const promptText = (xml: XmlElement): string => {
  const p = elementsOf(xml, 'qti-prompt')[0];
  return p ? textOf(p).trim() : '';
};

function prompt(host: HTMLElement, xml: XmlElement): HTMLElement | null {
  const p = elementsOf(xml, 'qti-prompt')[0];
  const text = p ? textOf(p).trim() : '';
  if (!text) return null;
  const el = h('p', 'qe-try-prompt');
  el.textContent = text;
  host.append(el);
  return el;
}

// ---- choice ------------------------------------------------------------------------------------

const choiceSpec: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    const max = Number.parseInt(xml.attributes['max-choices'] ?? '1', 10);
    const single = max === 1 || Number.isNaN(max);
    const fieldset = h('fieldset', 'qe-try-set');
    const legend = h('legend', 'qe-try-legend');
    legend.textContent = promptText(xml) || t('editor.interaction.promptLabel');
    fieldset.append(legend);
    elementsOf(xml, 'qti-simple-choice').forEach((c, i) => {
      const label = h('label', 'qe-try-row');
      const input = h('input', 'qe-try-input', {
        type: single ? 'radio' : 'checkbox',
        name: ctx.uid,
        value: idOf(c),
      });
      const span = h('span', '');
      span.textContent = textOrName(t, c, i);
      label.append(input, span);
      // The picture of the answer, small and with its description, as a student sees it.
      const picture = elementsOf(c, 'img')[0];
      if (picture)
        label.append(
          h('img', 'qe-try-word-pic', {
            src: resolveMediaSrc(picture.attributes['src'] ?? ''),
            alt: picture.attributes['alt'] ?? '',
          }),
        );
      fieldset.append(label);
    });
    host.append(fieldset);
    const inputs = () => Array.from(fieldset.querySelectorAll<HTMLInputElement>('input'));
    return {
      given: () =>
        inputs()
          .filter((i) => i.checked)
          .map((i) => i.value),
      fill: () => {
        for (const i of inputs()) i.checked = ctx.key.includes(i.value);
      },
    };
  },
};

// ---- order -------------------------------------------------------------------------------------

const orderSpec: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    prompt(host, xml);
    const rows = elementsOf(xml, 'qti-simple-choice');
    let ids = rows.map(idOf);
    // Students do not see the answer: when the page order is the key, start one step further.
    if (ids.length > 1 && ids.every((v, i) => v === ctx.key[i]))
      ids = [...ids.slice(1), ids[0] ?? ''];
    const list = h('ol', 'qe-try-order');
    host.append(list);
    const nameOf = (id: string) => {
      const i = rows.findIndex((r) => idOf(r) === id);
      const row = rows[i];
      return row ? textOrName(t, row, i) : id;
    };
    const draw = (focus?: string) => {
      list.replaceChildren();
      ids.forEach((id, i) => {
        const li = h('li', 'qe-try-row', { 'data-id': id });
        const text = h('span', 'qe-try-text');
        text.textContent = nameOf(id);
        const up = h('button', 'qe-try-move', { type: 'button', 'data-move': 'up' });
        const down = h('button', 'qe-try-move', { type: 'button', 'data-move': 'down' });
        up.textContent = '↑';
        down.textContent = '↓';
        up.setAttribute('aria-label', t('editor.interaction.try.moveUp', { name: nameOf(id) }));
        down.setAttribute('aria-label', t('editor.interaction.try.moveDown', { name: nameOf(id) }));
        up.disabled = i === 0;
        down.disabled = i === ids.length - 1;
        const move = (dir: -1 | 1) => () => {
          const to = i + dir;
          const moved = ids.splice(i, 1)[0];
          if (moved === undefined) return;
          ids.splice(to, 0, moved);
          draw(`[data-id="${CSS.escape(id)}"] [data-move="${dir < 0 ? 'up' : 'down'}"]`);
        };
        up.addEventListener('click', move(-1));
        down.addEventListener('click', move(1));
        li.append(text, up, down);
        list.append(li);
      });
      if (focus) {
        const target = list.querySelector<HTMLButtonElement>(focus);
        // At the edge the button is disabled; keep the focus on the other one.
        (target && !target.disabled
          ? target
          : list.querySelector<HTMLButtonElement>(
              focus.replace(/\[data-move="\w+"\]/, '') + ' button:not(:disabled)',
            )
        )?.focus();
      }
    };
    draw();
    return {
      // "Only some": the key is the first b answers; the student's first b count.
      given: () => {
        const b = Number.parseInt(xml.attributes['max-choices'] ?? '0', 10) || 0;
        return b > 0 ? ids.slice(0, b) : [...ids];
      },
      fill: () => {
        const wanted = ctx.key.filter((k) => rows.some((r) => idOf(r) === k));
        ids = [...wanted, ...ids.filter((i) => !wanted.includes(i))];
        draw();
      },
    };
  },
};

// ---- match and associate -----------------------------------------------------------------------

function pairGrid(
  host: HTMLElement,
  ctx: TryCtx,
  rowIds: string[],
  colIds: string[],
  exists: (r: number, c: number) => boolean,
  label: (row: string, col: string) => string,
  value: (row: string, col: string, r: number, c: number) => string,
): TryHandle {
  const { t, xml } = ctx;
  const table = h('table', 'qe-try-grid');
  const caption = h('caption', 'qe-try-caption');
  caption.textContent = promptText(xml) || t('editor.interaction.promptLabel');
  table.append(caption);
  const head = h('tr', '');
  head.append(h('td', ''));
  for (const c of colIds) {
    const th = h('th', '', { scope: 'col' });
    th.textContent = plainName(t, xml, c);
    head.append(th);
  }
  table.append(head);
  rowIds.forEach((r, ri) => {
    const tr = h('tr', '');
    const th = h('th', '', { scope: 'row' });
    th.textContent = plainName(t, xml, r);
    tr.append(th);
    colIds.forEach((c, ci) => {
      const td = h('td', '');
      if (exists(ri, ci)) {
        const box = h('input', 'qe-try-input', {
          type: 'checkbox',
          value: value(r, c, ri, ci),
          'aria-label': label(r, c),
        });
        td.append(box);
      }
      tr.append(td);
    });
    table.append(tr);
  });
  host.append(table);
  const boxes = () => Array.from(table.querySelectorAll<HTMLInputElement>('input'));
  return {
    given: () =>
      boxes()
        .filter((b) => b.checked)
        .map((b) => b.value),
    fill: () => {
      for (const b of boxes()) b.checked = ctx.key.includes(b.value);
    },
  };
}

const matchSpec: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    if (isMatch(xml)) {
      const left = itemsOf(xml, 0).map(idOf);
      const right = itemsOf(xml, 1).map(idOf);
      return pairGrid(
        host,
        ctx,
        left,
        right,
        () => true,
        (l, r) =>
          t('editor.interaction.try.matches', {
            left: plainName(t, xml, l),
            right: plainName(t, xml, r),
          }),
        (l, r) => `${l} ${r}`,
      );
    }
    const ids = allItems(xml).map(idOf);
    // The triangle: each pair once, rows 1..n-1 against columns 2..n.
    return pairGrid(
      host,
      ctx,
      ids.slice(0, -1),
      ids.slice(1),
      (r, c) => c >= r,
      (a, b) =>
        t('editor.interaction.try.pair', { a: plainName(t, xml, a), b: plainName(t, xml, b) }),
      (a, b) => `${a} ${b}`,
    );
  },
};

// ---- extended text -----------------------------------------------------------------------------

const extendedSpec: TryItSpec = {
  build(host, ctx) {
    prompt(host, ctx.xml);
    const label = h('label', 'qe-try-row');
    const span = h('span', '');
    span.textContent = ctx.t('editor.interaction.try.write');
    const area = h('textarea', 'qe-try-area', { rows: '6' });
    label.append(span, area);
    host.append(label);
    return { given: () => [area.value], fill: () => undefined };
  },
  manual: true,
};

// ---- gap match and hottext (the text of the object) ---------------------------------------------

/** Text with gaps or selectable words, one paragraph per block. */
function textBlocks(
  host: HTMLElement,
  xml: XmlElement,
  inline: (el: XmlElement) => Node | null,
): void {
  const walk = (nodes: readonly XmlNode[], into: HTMLElement) => {
    for (const n of nodes) {
      if (n.kind === 'text') into.append(n.value);
      else if (n.kind === 'element') {
        const made = inline(n);
        if (made) into.append(made);
        else walk(n.children, into);
      }
    }
  };
  for (const child of xml.children) {
    if (child.kind !== 'element') continue;
    if (child.name === 'qti-prompt' || child.name === 'qti-gap-text') continue;
    const p = h('p', 'qe-try-text');
    walk(child.children, p);
    host.append(p);
  }
}

const gapMatchSpec: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    prompt(host, xml);
    const words = elementsOf(xml, 'qti-gap-text');
    let n = 0;
    textBlocks(host, xml, (el) => {
      if (el.name !== 'qti-gap') return null;
      n += 1;
      const select = h('select', 'qe-try-gap', {
        'data-gap': idOf(el),
        'aria-label': t('editor.interaction.try.gap', { n }),
      });
      select.append(
        Object.assign(document.createElement('option'), {
          value: '',
          textContent: t('editor.interaction.try.gapEmpty'),
        }),
      );
      for (const w of words)
        select.append(
          Object.assign(document.createElement('option'), {
            value: idOf(w),
            textContent: textOf(w).trim() || idOf(w),
          }),
        );
      return select;
    });
    const selects = () => Array.from(host.querySelectorAll<HTMLSelectElement>('select[data-gap]'));
    return {
      given: () =>
        selects()
          .filter((s) => s.value !== '')
          .map((s) => `${s.value} ${s.dataset['gap'] ?? ''}`),
      fill: () => {
        for (const s of selects()) {
          const pair = ctx.key.find((k) => k.split(/\s+/)[1] === s.dataset['gap']);
          s.value = pair ? (pair.split(/\s+/)[0] ?? '') : '';
        }
      },
    };
  },
};

const hottextSpec: TryItSpec = {
  build(host, ctx) {
    const { t, xml } = ctx;
    prompt(host, xml);
    textBlocks(host, xml, (el) => {
      if (el.name !== 'qti-hottext') return null;
      const b = h('button', 'qe-try-word', {
        type: 'button',
        'data-word': idOf(el),
        'aria-pressed': 'false',
      });
      const picture = elementsOf(el, 'img')[0];
      b.textContent =
        textOf(el).trim() ||
        (picture ? '' : t('editor.interaction.choice.answerName', { letter: '' }));
      if (picture) {
        const img = h('img', 'qe-try-word-pic', {
          src: resolveMediaSrc(picture.attributes['src'] ?? ''),
          alt: picture.attributes['alt'] ?? '',
        });
        for (const name of ['width', 'height'] as const)
          if (picture.attributes[name]) img.setAttribute(name, picture.attributes[name]);
        b.append(img);
      }
      b.addEventListener('click', () => {
        b.setAttribute(
          'aria-pressed',
          b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true',
        );
      });
      return b;
    });
    const words = () => Array.from(host.querySelectorAll<HTMLButtonElement>('button[data-word]'));
    return {
      given: () =>
        words()
          .filter((w) => w.getAttribute('aria-pressed') === 'true')
          .map((w) => w.dataset['word'] ?? ''),
      fill: () => {
        for (const w of words())
          w.setAttribute(
            'aria-pressed',
            ctx.key.includes(w.dataset['word'] ?? '') ? 'true' : 'false',
          );
      },
    };
  },
};

export const SPECS: Record<string, TryItSpec> = {
  'qti-choice-interaction': choiceSpec,
  'qti-order-interaction': orderSpec,
  'qti-match-interaction': matchSpec,
  'qti-associate-interaction': matchSpec,
  'qti-extended-text-interaction': extendedSpec,
  'qti-gap-match-interaction': gapMatchSpec,
  'qti-hottext-interaction': hottextSpec,
};
