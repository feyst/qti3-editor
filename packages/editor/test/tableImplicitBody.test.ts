// @vitest-environment jsdom
// Rows straight under `table` (info§5.142.8) stay without a `tbody` on save (ADR 0013, lossless).
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { TextSelection } from '@tiptap/pm/state';
import { createPageEditor } from '../src/view/createPageEditor';
import type { PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

const item = (table: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="k" title="K" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>${table}</qti-item-body>
</qti-assessment-item>`;

function open(table: string) {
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
  const page = createPageEditor(mount, {
    item: parseItem(item(table)),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  return page;
}

const written = (page: ReturnType<typeof open>) =>
  serializeItem(page.currentItem()).replace(/>\s+</g, '><');
const roundTrip = (table: string) => written(open(table));

const valid = async (text: string) => {
  const result = await validateXsd({ item: text });
  return result['item']?.valid === true;
};

describe('table without tbody', () => {
  it('[asi-3.0.1:table | asi-3.0.1:tbody] rows under table stay without a tbody; an explicit tbody stays; XSD-valid', async () => {
    const loose = roundTrip('<table><tr><td><p>a</p></td></tr><tr><td><p>b</p></td></tr></table>');
    expect(loose).toContain('<table><tr><td><p>a</p></td></tr><tr><td><p>b</p></td></tr></table>');
    expect(loose).not.toContain('tbody');
    expect(await valid(loose)).toBe(true);
    const withHead = roundTrip(
      '<table><thead><tr><th><p>h</p></th></tr></thead><tr><td><p>a</p></td></tr></table>',
    );
    expect(withHead).toContain('</thead><tr><td>');
    expect(withHead).not.toContain('tbody');
    const explicit = roundTrip('<table><tbody><tr><td><p>a</p></td></tr></tbody></table>');
    expect(explicit).toContain('<table><tbody><tr>');
    expect(await valid(explicit)).toBe(true);
  });

  it('[asi-3.0.1:caption] a caption with formatting is not turned into plain text; the command refuses', () => {
    const page = open(
      '<table><caption><strong>Bold</strong> cap</caption><tbody><tr><td><p>a</p></td></tr></tbody></table>',
    );
    let cell = -1;
    page.view.state.doc.descendants((n, pos) => {
      if (cell < 0 && n.type.name === 'paragraph' && n.textContent === 'a') cell = pos + 1;
      return cell < 0;
    });
    page.view.dispatch(
      page.view.state.tr.setSelection(TextSelection.create(page.view.state.doc, cell)),
    );
    const before = written(page);
    expect(before).toContain('<caption><strong>Bold</strong> cap</caption>');
    expect(page.run('table.setCaption', { text: 'Plain' })).toMatchObject({ ok: false });
    expect(written(page)).toBe(before);
  });
});
