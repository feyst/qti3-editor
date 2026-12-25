// @vitest-environment jsdom
import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import type { DialogRequest, PageEditorCallbacks } from '../../src/view/types';
import { validateXsd } from '../helpers';

// ux-jury P1-1: Picture works in an answer and in an option, with the dialog of Insert > Picture.
// QTI 3.0 XSD: qti-simple-choice and qti-simple-associable-choice hold flow content, so an img stands
// directly in them; a gap word (qti-gap-text) is text only.

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

function editor() {
  const dialogs: DialogRequest[] = [];
  const announced: string[] = [];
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
  return { page, mount, dialogs, announced };
}

const interactionOf = (page: ReturnType<typeof editor>['page']) => {
  const found: { xml: XmlElement; pos: number }[] = [];
  page.view.state.doc.descendants((n, pos) => {
    if (n.type.name === 'interaction') found.push({ xml: n.attrs['xml'] as XmlElement, pos });
    return true;
  });
  const first = found[0];
  if (!first) throw new Error('no interaction');
  return first;
};

const valid = async (page: ReturnType<typeof editor>['page']) => {
  const xml = serializeItem(page.currentItem());
  const r = (await validateXsd({ item: xml }))['item'];
  expect(r?.valid, r?.errors.join('\n')).toBe(true);
  return xml;
};

const row = (mount: HTMLElement, id: string) =>
  mount.querySelector<HTMLElement>(`.qe-ix-row[data-id="${id}"]`);
const button = (mount: HTMLElement, id: string, ix: string) =>
  row(mount, id)?.querySelector<HTMLButtonElement>(`button[data-ix="${ix}"]`);

describe('a picture in an answer (Multiple choice)', () => {
  it('every answer has a Picture button; it asks the Picture dialog for that answer', () => {
    const { page, mount, dialogs } = editor();
    page.run('insert.choice');
    const pick = button(mount, 'ChoiceB', 'picture');
    expect(pick?.getAttribute('aria-label')).toMatch(/addFor.*answerName.*B/);
    pick?.click();
    expect(dialogs.at(-1)).toMatchObject({
      kind: 'image',
      mode: 'insert',
      into: { id: 'ChoiceB', pos: interactionOf(page).pos },
    });
  });

  it('[info§5.132] the dialog result writes an img in the answer, next to its words; XSD-valid', async () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    const input = row(mount, 'ChoiceA')?.querySelector<HTMLInputElement>('input.qe-ix-text');
    if (!input) throw new Error('no input');
    input.value = 'A cat';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const { pos } = interactionOf(page);
    const result = page.run('answer.setPicture', {
      pos,
      id: 'ChoiceA',
      src: 'cat.png',
      alt: 'A grey cat',
      decorative: false,
    });
    expect(result).toEqual({ ok: true });
    const xml = await valid(page);
    expect(xml).toContain(
      '<qti-simple-choice identifier="ChoiceA">A cat<img alt="A grey cat" src="cat.png"/>',
    );
    expect(
      row(mount, 'ChoiceA')?.querySelector('[data-ix="picture-status"]')?.textContent,
    ).toContain('A grey cat');
    // typing again keeps the picture
    input.value = 'The cat';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    expect(serializeItem(page.currentItem())).toContain(
      'The cat<img alt="A grey cat" src="cat.png"',
    );
  });

  it('a picture needs a source and a description (or decorative), with the reason', () => {
    const { page } = editor();
    page.run('insert.choice');
    const { pos } = interactionOf(page);
    expect(page.run('answer.setPicture', { pos, id: 'ChoiceA', src: '', alt: 'x' })).toMatchObject({
      ok: false,
      reasonKey: 'editor.interaction.picture.needsFile',
    });
    expect(
      page.run('answer.setPicture', { pos, id: 'ChoiceA', src: 'a.png', alt: ' ' }),
    ).toMatchObject({
      ok: false,
      reasonKey: 'editor.interaction.picture.needsDescription',
    });
    expect(
      page.run('answer.setPicture', {
        pos,
        id: 'ChoiceA',
        src: 'a.png',
        alt: '',
        decorative: true,
      }),
    ).toEqual({ ok: true });
  });

  it('Insert > Picture while the focus is in an answer puts the picture in that answer, not under the question', async () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    const input = row(mount, 'ChoiceC')?.querySelector<HTMLInputElement>('input.qe-ix-text');
    input?.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
    page.run('insert.image', { src: 'c.png', alt: 'The third', decorative: false });
    const xml = await valid(page);
    expect(xml).toContain(
      '<qti-simple-choice identifier="ChoiceC"><img alt="The third" src="c.png"/>',
    );
    expect(xml).not.toMatch(/<\/qti-choice-interaction><p>/);
  });

  it('Delete picture takes it away and keeps the words; an answer with a picture is not removed by Backspace', () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    const { pos } = interactionOf(page);
    page.run('answer.setPicture', { pos, id: 'ChoiceA', src: 'a.png', alt: 'x' });
    const input = row(mount, 'ChoiceA')?.querySelector<HTMLInputElement>('input.qe-ix-text');
    input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true }));
    expect(row(mount, 'ChoiceA')).not.toBeNull();
    button(mount, 'ChoiceA', 'picture-delete')?.click();
    expect(serializeItem(page.currentItem())).not.toContain('<img');
  });

  it('an answer with more than words keeps its picture button off, with the reason', () => {
    const { page, mount } = editor();
    page.run('insert.choice');
    const { pos, xml } = interactionOf(page);
    const rich: XmlElement = {
      ...xml,
      children: xml.children.map((c) =>
        c.kind === 'element' && c.attributes['identifier'] === 'ChoiceA'
          ? { ...c, children: [{ ...(xml.children[0] as XmlElement), name: 'p', children: [] }] }
          : c,
      ),
    };
    page.view.dispatch(
      page.view.state.tr.setNodeMarkup(pos, undefined, {
        ...page.view.state.doc.nodeAt(pos)?.attrs,
        xml: rich,
      }),
    );
    expect(button(mount, 'ChoiceA', 'picture')?.disabled).toBe(true);
    expect(
      page.run('answer.setPicture', { pos, id: 'ChoiceA', src: 'a.png', alt: 'x' }),
    ).toMatchObject({
      ok: false,
      reasonKey: 'editor.interaction.picture.complex',
    });
  });
});

describe.each(['match', 'associate'])('a picture in an option (%s)', (kind) => {
  it('[asi-3.0.1] options take a picture too; XSD-valid', async () => {
    const { page, mount, dialogs } = editor();
    page.run('insert.interaction', { kind });
    const { pos, xml } = interactionOf(page);
    const ids: string[] = [];
    const walk = (el: XmlElement) => {
      for (const c of el.children)
        if (c.kind === 'element') {
          if (c.name === 'qti-simple-associable-choice') ids.push(c.attributes['identifier'] ?? '');
          else walk(c);
        }
    };
    walk(xml);
    const id = ids[0] ?? '';
    // WCAG 2.4.6: named after its option from the first render on, an empty option included.
    expect(button(mount, id, 'picture')?.getAttribute('aria-label')).toMatch(
      /addFor.*(leftLabel|itemLabel)/,
    );
    button(mount, id, 'picture')?.click();
    expect(dialogs.at(-1)).toMatchObject({ kind: 'image', into: { id, pos } });
    expect(
      page.run('answer.setPicture', { pos, id, src: 'x.png', alt: 'A drawing of a cat' }),
    ).toEqual({ ok: true });
    const out = await valid(page);
    expect(out).toContain('<img alt="A drawing of a cat" src="x.png"/>');
    expect(row(mount, id)?.querySelector('[data-ix="picture-status"]')?.textContent).toContain(
      'A drawing of a cat',
    );
  });
});
