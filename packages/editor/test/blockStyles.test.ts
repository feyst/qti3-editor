// @vitest-environment jsdom
// Line breaks, quotations, code, horizontal lines and definition lists made in the editor itself
// (br, blockquote, pre, hr, dl, dt, dd; info§5), always XSD-valid.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

const wrap = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="l" title="L" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;

function editor(body = '<p>Apples</p><p>Pears</p>') {
  const noop = () => undefined;
  const callbacks: PageEditorCallbacks = {
    announce: noop,
    status: noop,
    onChange: noop,
    onSelection: noop,
    onPasteReport: noop,
    requestDialog: noop,
    requestBlockMenu: noop,
    requestLeave: noop,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: parseItem(wrap(body)),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}
type Page = ReturnType<typeof editor>;

const xml = async (page: Page) => {
  const text = serializeItem(page.currentItem());
  const result = await validateXsd({ item: text });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${text}`).toBe(true);
  return text.slice(text.indexOf('<qti-item-body'));
};
const flat = async (page: Page) => (await xml(page)).replace(/>\s+</g, '><');

/** Puts the cursor `offset` characters into the first text `word`. */
const cursor = (page: Page, word: string, offset = word.length) => {
  let at = -1;
  page.view.state.doc.descendants((n, pos) => {
    if (at < 0 && n.isText && n.text?.includes(word)) at = pos + n.text.indexOf(word) + offset;
  });
  const doc = page.view.state.doc;
  page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(doc, at)));
};
const press = (page: Page, init: KeyboardEventInit) =>
  page.view.someProp('handleKeyDown', (f) => f(page.view, new KeyboardEvent('keydown', init)));
const enter = (page: Page) => press(page, { key: 'Enter' });
const shiftEnter = (page: Page) => press(page, { key: 'Enter', shiftKey: true });
const type = (page: Page, text: string) => {
  page.view.dispatch(page.view.state.tr.insertText(text));
};

describe('line break', () => {
  it('Shift+Enter breaks the line inside the paragraph [info§5]', async () => {
    const page = editor();
    cursor(page, 'Apples', 3);
    expect(shiftEnter(page)).toBe(true);
    expect(await flat(page)).toContain('<p>App<br/>les</p>');
  });

  it('Shift+Enter works in a heading, a list item, a table cell and a prompt [info§5]', async () => {
    const page = editor(
      '<h2>Title</h2><ul><li>Item</li></ul><table><tbody><tr><td>Cell</td></tr></tbody></table>' +
        '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Which</qti-prompt>' +
        '<qti-simple-choice identifier="A">A</qti-simple-choice></qti-choice-interaction>',
    );
    for (const word of ['Title', 'Item', 'Cell']) {
      cursor(page, word, 2);
      shiftEnter(page);
    }
    const text = await flat(page);
    expect(text).toContain('Ti<br/>tle');
    expect(text).toContain('It<br/>em');
    expect(text).toContain('Ce<br/>ll');
  });
});

describe('line break command', () => {
  it('Insert > Line break does what Shift+Enter does [info§5]', async () => {
    const page = editor();
    cursor(page, 'Apples', 3);
    expect(page.run('insert.lineBreak')).toEqual({ ok: true });
    expect(await flat(page)).toContain('<p>App<br/>les</p>');
  });
});

describe('quote and code', () => {
  it('Quote wraps the paragraph in a blockquote and takes it out again [info§5]', async () => {
    const page = editor();
    cursor(page, 'Pears');
    expect(page.run('style.quote')).toEqual({ ok: true });
    expect(await flat(page)).toContain('<blockquote><p>Pears</p></blockquote>');
    page.run('style.quote');
    expect(await flat(page)).not.toContain('blockquote');
  });

  it('Normal text takes a paragraph out of a quote [info§5]', async () => {
    const page = editor('<blockquote><p>Said</p></blockquote><p>x</p>');
    cursor(page, 'Said');
    page.run('paragraph');
    expect(await flat(page)).toContain('<p>Said</p><p>x</p>');
    expect(await flat(page)).not.toContain('blockquote');
  });

  it('Code makes one pre of the selected lines, and Normal text gives the lines back [info§5]', async () => {
    const page = editor('<p>one</p><p>two<br/>three</p><p>rest</p>');
    const doc = page.view.state.doc;
    page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(doc, 2, 8)));
    expect(page.run('style.code')).toEqual({ ok: true });
    expect(await xml(page)).toContain('<pre>one\ntwo\nthree</pre>');
    shiftEnter(page);
    type(page, 'four');
    expect(await xml(page)).toContain('<pre>one\ntwo\nthree\nfour</pre>');
    page.run('paragraph');
    expect(await flat(page)).toContain('<p>one<br/>two<br/>three<br/>four</p><p>rest</p>');
  });

  it('Quote and code at the end of the page leave a paragraph to go on in [info§5]', () => {
    for (const command of ['style.quote', 'style.code'] as const) {
      const page = editor('<p>Last</p>');
      cursor(page, 'Last');
      page.run(command);
      expect(page.view.state.doc.lastChild?.type.name).toBe('paragraph');
    }
  });

  it('Address makes an address of the paragraph and takes it back [info§5]', async () => {
    const page = editor();
    cursor(page, 'Apples');
    page.run('style.address');
    expect(await flat(page)).toContain('<address>Apples</address>');
    page.run('style.address');
    expect(await flat(page)).toContain('<p>Apples</p>');
  });

  it('Code is refused for a paragraph with a picture [info§5]', () => {
    const page = editor('<p>See <img src="a.png" alt="a"/></p>');
    cursor(page, 'See');
    expect(page.run('style.code').ok).toBe(false);
  });
});

describe('horizontal line and definition list', () => {
  it('Horizontal line goes after the paragraph and the cursor goes on under it [info§5]', async () => {
    const page = editor();
    cursor(page, 'Apples', 2);
    expect(page.run('insert.horizontalLine')).toEqual({ ok: true });
    type(page, '!');
    expect(await flat(page)).toContain('<p>Apples</p><hr/><p>!Pears</p>');
  });

  it('Definition list makes the paragraph the term and Enter goes from description to term [info§5]', async () => {
    const page = editor('<p></p><p>After</p>');
    expect(page.run('style.definitionList')).toEqual({ ok: true });
    type(page, 'Term');
    enter(page);
    type(page, 'Meaning');
    enter(page);
    type(page, 'Second');
    enter(page);
    type(page, 'Other');
    enter(page);
    enter(page);
    type(page, 'out');
    const text = await flat(page);
    expect(text).toMatch(
      /<dl><dt>Term<\/dt><dd>(<p>)?Meaning(<\/p>)?<\/dd><dt>Second<\/dt><dd>(<p>)?Other(<\/p>)?<\/dd><\/dl><p>out<\/p><p>After<\/p>/,
    );
  });

  it('Selected paragraphs become terms and descriptions, and Normal text undoes it [info§5]', async () => {
    const page = editor('<p>Cat</p><p>Animal</p><p>x</p>');
    const doc = page.view.state.doc;
    page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(doc, 2, 9)));
    page.run('style.definitionList');
    expect(await flat(page)).toMatch(/<dl><dt>Cat<\/dt><dd>(<p>)?Animal(<\/p>)?<\/dd><\/dl>/);
    cursor(page, 'Cat');
    page.run('paragraph');
    expect(await flat(page)).toContain('<p>Cat</p><p>Animal</p><p>x</p>');
  });

  it('A heading command leaves a term as it is [info§5]', async () => {
    const page = editor('<dl><dt>Term</dt><dd>D</dd></dl>');
    cursor(page, 'Term');
    page.run('heading.1');
    expect(await flat(page)).toContain('<dt>Term</dt>');
  });

  it('Every command gives valid XML at every place on a rich page [info§5]', async () => {
    const body =
      '<h2>H</h2><p>P</p><blockquote><p>Q</p></blockquote><ul><li>L</li></ul>' +
      '<dl><dt>T</dt><dd>D</dd></dl><pre>C</pre>' +
      '<table><caption>Cap</caption><thead><tr><th>Th</th></tr></thead><tbody><tr><td>Td</td></tr></tbody></table>' +
      '<figure><p>F</p><figcaption>Fc</figcaption></figure>' +
      '<address>Ad</address><div>Dv</div>' +
      '<p><span dir="rtl"><bdi>Bd</bdi></span> <ruby>Rb<rt>Rt</rt></ruby></p>' +
      '<qti-feedback-block outcome-identifier="F" identifier="a" show-hide="show"><qti-content-body><p>Fb</p></qti-content-body></qti-feedback-block>' +
      '<qti-rubric-block view="scorer" use="instructions"><qti-content-body><p>Ru</p></qti-content-body></qti-rubric-block>';
    const places: { pos: number }[] = [];
    editor(body).view.state.doc.descendants((n, pos) => {
      if (n.isTextblock) places.push({ pos: pos + 1 + Math.min(1, n.content.size) });
    });
    await xml(editor(body));
    const commands = [
      'shift-enter',
      'insert.figure',
      'style.address',
      'style.quote',
      'style.code',
      'insert.horizontalLine',
      'style.definitionList',
      'insert.lineBreak',
      'heading.1',
      'paragraph',
    ] as const;
    for (const command of commands) {
      const page = editor(body);
      // From the end of the page backwards, so the earlier places keep their position.
      for (const { pos } of [...places].reverse()) {
        const doc = page.view.state.doc;
        page.view.dispatch(page.view.state.tr.setSelection(TextSelection.near(doc.resolve(pos))));
        if (command === 'shift-enter') shiftEnter(page);
        else page.run(command);
      }
      await xml(page);
    }
  });
});
