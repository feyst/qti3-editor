// @vitest-environment jsdom
// The keys of a slider with `reverse` and `orientation` (info§5.134.6, info§5.134.5): an arrow along
// the track moves the thumb the way it points, on the thumb in the editor and on the slider of Try it.
import { parseItem } from '@qti3-editor/qti-model';
import { NodeSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../../src/view/types';

const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

const KEYS = [
  'ArrowUp',
  'ArrowDown',
  'ArrowRight',
  'ArrowLeft',
  'PageUp',
  'PageDown',
  'Home',
  'End',
];

function open(orientation: string, reverse: boolean, dir: string, own = '') {
  const parsed = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="r" title="R" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"><qti-correct-response><qti-value>50</qti-value></qti-correct-response></qti-response-declaration>
  <qti-item-body dir="${dir}">
    <qti-slider-interaction response-identifier="RESPONSE" lower-bound="0" upper-bound="100" step="1" orientation="${orientation}" reverse="${String(reverse)}"${own}/>
  </qti-item-body>
</qti-assessment-item>`);
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item: parsed,
    t: (key) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, mount };
}

const press = (el: Element, key: string) =>
  el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

/** Turns the slider into the one of Try it and returns its input. */
function tryInput(page: ReturnType<typeof open>['page'], mount: Element): HTMLInputElement {
  let pos = -1;
  page.view.state.doc.descendants((n, at) => {
    if (n.type.name === 'interaction') pos = at;
  });
  page.view.dispatch(
    page.view.state.tr.setSelection(NodeSelection.create(page.view.state.doc, pos)),
  );
  page.run('interaction.tryIt');
  const input = mount.querySelector<HTMLInputElement>('[data-try="slider"]');
  if (!input) throw new Error('no Try it');
  return input;
}

const valuesOf = (input: HTMLInputElement) =>
  KEYS.map((key) => {
    input.value = '50';
    press(input, key);
    return Number(input.value);
  });

/** The value each key gives, starting from 50. */
const CASES = [
  ['horizontal', false, 'ltr', [51, 49, 51, 49, 60, 40, 0, 100]],
  ['horizontal', true, 'ltr', [51, 49, 49, 51, 60, 40, 0, 100]],
  ['horizontal', false, 'rtl', [51, 49, 49, 51, 60, 40, 0, 100]],
  ['horizontal', true, 'rtl', [51, 49, 51, 49, 60, 40, 0, 100]],
  ['vertical', false, 'ltr', [51, 49, 51, 49, 60, 40, 0, 100]],
  ['vertical', true, 'ltr', [49, 51, 51, 49, 40, 60, 0, 100]],
  ['vertical', true, 'rtl', [49, 51, 51, 49, 40, 60, 0, 100]],
] as const;

describe.each(CASES)(
  '[asi-3.0.1:qti-slider-interaction/@reverse] %s, reverse %s, %s',
  (orientation, reverse, dir, expected) => {
    it('on the thumb in the editor', () => {
      const got = KEYS.map((key) => {
        const { mount, page } = open(orientation, reverse, dir);
        const thumb = () => mount.querySelector<HTMLElement>('[data-thumb="key"]') as HTMLElement;
        press(thumb(), key);
        const value = Number(thumb().getAttribute('aria-valuenow'));
        page.destroy();
        mount.remove();
        return value;
      });
      expect(got).toEqual(expected);
    });

    it('on the slider of Try it', () => {
      const { mount, page } = open(orientation, reverse, dir);
      const got = valuesOf(tryInput(page, mount));
      expect(got).toEqual(expected);
      page.destroy();
      mount.remove();
    });
  },
);

describe.each([
  ['ltr', 'rtl', [51, 49, 49, 51, 60, 40, 0, 100]],
  ['rtl', 'ltr', [51, 49, 51, 49, 60, 40, 0, 100]],
] as const)('[info§2.3.2] a slider with its own dir in %s text: %s', (body, own, expected) => {
  it('keeps it on the slider of Try it', () => {
    const { mount, page } = open('horizontal', false, body, ` dir="${own}"`);
    const input = tryInput(page, mount);
    expect(input.closest('[dir]')?.getAttribute('dir')).toBe(own);
    expect(valuesOf(input)).toEqual(expected);
    page.destroy();
    mount.remove();
  });
});
