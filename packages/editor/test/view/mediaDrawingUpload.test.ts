// @vitest-environment jsdom
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { undoDepth } from '@tiptap/pm/history';
import type { EditorState } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { OVERIGE_TEXTS } from '../../src/view/interactions/texts-overige';
import type { DialogRequest, PageEditorCallbacks } from '../../src/view/types';

const table = OVERIGE_TEXTS;
const t = (key: string, params: Record<string, string | number> = {}): string => {
  const count = typeof params['count'] === 'number' ? params['count'] : undefined;
  const plural = count === undefined ? key : `${key}_${count === 1 ? 'one' : 'other'}`;
  const raw = table[plural] ?? table[key];
  if (raw === undefined) return key;
  return raw.replaceAll(/\{\{(\w+)\}\}/g, (_m, name: string) => String(params[name] ?? ''));
};

function open() {
  const announced: string[] = [];
  const dialogs: DialogRequest[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: (x) => announced.push(x),
    status: () => undefined,
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: (d) => dialogs.push(d),
    requestBlockMenu: () => undefined,
    requestLeave: () => undefined,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const page = createPageEditor(mount, {
    item: createItem({ identifier: 'i', title: 't', lang: 'en' }),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return { page, mount, announced, dialogs };
}

const xml = (page: ReturnType<typeof open>['page']) => serializeItem(page.currentItem());
const field = (mount: Element, name: string) =>
  mount.querySelector<HTMLInputElement | HTMLSelectElement>(`[data-ix="${name}"]`) as
    HTMLInputElement | HTMLSelectElement;
const change = (el: HTMLInputElement | HTMLSelectElement, value: string) => {
  el.value = value;
  el.dispatchEvent(new Event('change', { bubbles: true }));
};
const depth = (page: ReturnType<typeof open>['page']): number =>
  (undoDepth as (s: EditorState) => number)(page.view.state);

describe('media on the page', () => {
  it('asks for the file first, then inserts with one undo step', () => {
    const { page, dialogs } = open();
    page.run('insert.interaction', { kind: 'media' });
    expect(dialogs).toEqual([{ kind: 'interactionFile', which: 'media' }]);
    const before = depth(page);
    page.run('insert.interaction', { kind: 'media', src: 'media/rain.mp4' });
    expect(depth(page)).toBe(before + 1);
    expect(xml(page)).toContain('<qti-media-interaction');
  });

  it('the sentence is the form: fields change the XML and keep the same elements', () => {
    const { page, mount } = open();
    page.run('insert.interaction', { kind: 'media', src: 'media/rain.mp4' });
    const sentence = mount.querySelector<HTMLElement>('.qe-ix-sentence');
    expect(sentence?.getAttribute('role')).toBe('group');
    expect(sentence?.textContent).toContain('Students can play this');
    const start = field(mount, 'start');
    change(start, 'auto');
    expect(xml(page)).toContain('autostart="true"');
    // the same select is still there after the redraw: Tab keeps going
    expect(field(mount, 'start')).toBe(start);
    change(field(mount, 'howOften'), 'atMost');
    expect(xml(page)).toContain('max-plays="2"');
    expect(mount.querySelector('[data-ix="maxPlays"]')).not.toBeNull();
    change(field(mount, 'minPlays'), '3');
    expect(field(mount, 'minPlays').getAttribute('aria-invalid')).toBe('true');
    expect(xml(page)).not.toContain('min-plays="3"');
    change(field(mount, 'atEnd'), 'again');
    expect(xml(page)).toContain('loop="true"');
    // every field has its own name
    for (const el of sentence?.querySelectorAll('input, select') ?? [])
      expect(el.getAttribute('aria-label'), el.outerHTML).toBeTruthy();
  });

  it('text tracks: add, default (one per kind), remove; the last file stays', () => {
    const { page, mount } = open();
    page.run('insert.interaction', { kind: 'media', src: 'media/rain.mp4' });
    mount.querySelector<HTMLButtonElement>('[data-ix="add-track"]')?.click();
    const name = field(mount, 'track-name');
    // A row is edited while typing: `input`, not `change`.
    name.value = 'English';
    name.dispatchEvent(new Event('input', { bubbles: true }));
    mount.querySelector<HTMLButtonElement>('[data-ix="track-default"]')?.click();
    expect(xml(page)).toContain('label="English"');
    expect(xml(page)).toContain('default="default"');
    const remove = mount.querySelector<HTMLButtonElement>('[data-ix="file-remove"]');
    expect(remove?.disabled).toBe(true);
    mount.querySelector<HTMLButtonElement>('[data-ix="track-remove"]')?.click();
    expect(xml(page)).not.toContain('<track');
  });

  it('Try it: counts plays and enforces the limit', () => {
    const { page, mount } = open();
    page.run('insert.interaction', { kind: 'media', src: 'media/rain.mp4' });
    change(field(mount, 'howOften'), 'atMost');
    page.run('interaction.tryIt');
    const play = mount.querySelector<HTMLButtonElement>('[data-try="play"]');
    play?.click();
    play?.click();
    expect(play?.disabled).toBe(true);
    expect(mount.querySelector('.qe-try-count')?.textContent).toBe('Played 2 times.');
  });
});

describe('drawing on the page', () => {
  it('needs a picture and a description; the sentence shows who scores', () => {
    const { page, mount, dialogs } = open();
    page.run('insert.interaction', { kind: 'drawing', src: 'img/p.svg', alt: '  ' });
    expect(dialogs.at(-1)).toEqual({ kind: 'interactionFile', which: 'drawing' });
    page.run('insert.interaction', { kind: 'drawing', src: 'img/p.svg', alt: 'A plan' });
    expect(xml(page)).toContain('alt="A plan"');
    expect(xml(page)).toContain('base-type="file"');
    const scoring = field(mount, 'scoring') as HTMLSelectElement;
    expect(scoring.value).toBe('human');
    const auto = [...scoring.options].find((o) => o.value === 'auto');
    expect(auto?.disabled).toBe(true);
    // a person scores: points and the outcome name come into the sentence
    expect(mount.querySelector('.qe-ix-sentence')?.textContent).toContain('maximum score');
    change(field(mount, 'points'), '3');
    expect(page.view.state.doc.firstChild?.attrs['editor']).toMatchObject({ points: 3 });
    change(scoring, 'none');
    expect(mount.querySelector('[data-ix="points"]')).toBeNull();
  });
});

describe('upload on the page', () => {
  it('rows are the file types; none means any file; another type is checked', () => {
    const { page, mount } = open();
    page.run('insert.interaction', { kind: 'upload' });
    expect(mount.querySelector('.qe-ix-sentence')?.textContent).toContain('any type');
    const add = field(mount, 'add-type');
    change(add, 'application/pdf');
    expect(xml(page)).toContain('type="application/pdf"');
    expect(mount.querySelector('.qe-ix-sentence')?.textContent).toContain('listed above');
    change(field(mount, 'add-type'), '__other');
    const other = field(mount, 'other-type');
    other.value = 'nonsense';
    mount.querySelector<HTMLButtonElement>('[data-ix="other-add"]')?.click();
    expect(other.getAttribute('aria-invalid')).toBe('true');
    other.value = 'image/svg+xml';
    mount.querySelector<HTMLButtonElement>('[data-ix="other-add"]')?.click();
    expect(xml(page)).toContain('type="application/pdf image/svg+xml"');
    mount
      .querySelectorAll<HTMLButtonElement>('.qe-ix-rows .qe-ix-remove')

      .forEach((b) => {
        b.click();
      });
    expect(xml(page)).not.toMatch(/<qti-upload-interaction[^>]* type=/);
  });
});
