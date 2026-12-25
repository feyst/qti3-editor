// @vitest-environment jsdom
// Insert with the cursor in the middle of a word (info§5.142 table; ASI 3.0.1 text entry and
// inline choice): a command that is offered does something, a table goes where the cursor is.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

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

function open(body: string) {
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="k" title="K" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}
type Page = ReturnType<typeof open>;

/** The cursor `offset` characters into the word. */
function into(page: Page, word: string, offset: number) {
  let at = -1;
  page.view.state.doc.descendants((n, pos) => {
    if (at < 0 && n.isText && n.text?.includes(word)) at = pos + n.text.indexOf(word) + offset;
    return at < 0;
  });
  page.view.dispatch(
    page.view.state.tr.setSelection(TextSelection.create(page.view.state.doc, at)),
  );
}

async function xml(page: Page) {
  const text = serializeItem(page.currentItem());
  const result = await validateXsd({ item: text });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${text}`).toBe(true);
  return text.replace(/>\s+</g, '><');
}

const TABLE = { rows: 1, columns: 1 };

describe('[info§5.142] a table with the cursor in a word splits the paragraph there, as in Word', () => {
  it.each([
    ['the body', '<p>bodyword</p>', /<p>body<\/p><table.*<\/table><p>word<\/p>/],
    [
      'a list item',
      '<ul><li><p>bodyword</p></li></ul>',
      /<li><p>body<\/p><table.*<\/table><p>word<\/p><\/li>/,
    ],
    [
      'a table cell',
      '<table><tbody><tr><td><p>bodyword</p></td></tr></tbody></table>',
      /<td><p>body<\/p><table.*<\/table><p>word<\/p><\/td>/,
    ],
    ['a paragraph with an id', '<p id="a">bodyword</p>', /<p id="a">body<\/p><table.*<p>word<\/p>/],
  ])('%s', async (_, body, expected) => {
    const page = open(body);
    into(page, 'bodyword', 4);
    expect(page.run('insert.table', TABLE).ok).toBe(true);
    expect(await xml(page)).toMatch(expected);
  });

  it.each([
    ['at the start', 0],
    ['at the end', 8],
  ])('%s of the paragraph nothing is split', async (_, offset) => {
    const page = open('<p>bodyword</p>');
    into(page, 'bodyword', offset);
    page.run('insert.table', TABLE);
    expect(await xml(page)).toMatch(/<p>bodyword<\/p><table/);
  });
});

describe('[asi-3.0.1:qti-text-entry-interaction] Answer box and Dropdown in a word', () => {
  const PLACES: [string, string][] = [
    ['a paragraph', '<p>bodyword</p>'],
    ['a quote', '<blockquote><p>bodyword</p></blockquote>'],
    ['a fold-out', '<details><summary>s</summary><p>bodyword</p></details>'],
    ['preformatted text', '<pre>bodyword</pre>'],
    ['a table cell', '<table><tbody><tr><td>bodyword</td></tr></tbody></table>'],
  ];
  it.each(['text-entry', 'inline-choice', 'end-attempt'])(
    'what is offered does something: %s',
    (kind) => {
      for (const [place, body] of PLACES) {
        const page = open(body);
        into(page, 'bodyword', 4);
        const offered = page.can('insert.interaction', { kind }).ok;
        const before = serializeItem(page.currentItem());
        const result = page.run('insert.interaction', { kind });
        const changed = serializeItem(page.currentItem()) !== before;
        expect({ place, offered }).toEqual({ place, offered: result.ok && changed });
      }
    },
  );
});
