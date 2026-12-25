// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { harness, type Harness } from './harness';

const dir = join(process.cwd(), 'test/fixtures');

function paste(h: Harness, html: string, text = '', shift = false): void {
  const data = {
    getData: (type: string) => (type === 'text/html' ? html : type === 'text/plain' ? text : ''),
  };
  const event = {
    clipboardData: data,
    preventDefault: () => undefined,
  } as unknown as ClipboardEvent;
  if (shift) {
    const key = new KeyboardEvent('keydown', { key: 'V', ctrlKey: true, shiftKey: true });
    h.paste.plugin.props.handleDOMEvents?.['keydown']?.call(h.paste.plugin, h.view, key);
  }
  const handled = h.paste.plugin.props.handlePaste?.call(
    h.paste.plugin,
    h.view,
    event,
    null as never,
  );
  expect(handled).toBe(true);
}

describe('paste plugin', () => {
  it.each(['word-windows.html', 'word-macos.html', 'google-docs.html', 'web-page.html'])(
    '[asi-3.0.1] %s: pasted into an empty item, reported, XSD-valid',
    async (file) => {
      const h = harness();
      paste(h, readFileSync(join(dir, file), 'utf8'));
      expect(h.reports.at(-1)?.canUndo).toBe(true);
      expect(h.reports.at(-1)?.summary.lines[0]?.key).toBe(
        file === 'web-page.html' ? 'editor.paste.headline.webPage' : 'editor.paste.headline',
      );
      expect(h.announced.at(-1)).toContain('editor.page.cmd.pasted');
      const xml = serializeItem(writeItem(h.item, h.view.state.doc));
      const r = (await validateXsd({ x: xml }))['x'];
      expect(r?.errors ?? []).toEqual([]);
      expect(r?.valid).toBe(true);
    },
  );

  it('puts one paragraph in the sentence and blocks after the current block', () => {
    const h = harness();
    h.view.dispatch(h.view.state.tr.insertText('ab'));
    h.view.dispatch(
      h.view.state.tr.setSelection(
        (
          h.view.state.selection.constructor as typeof import('@tiptap/pm/state').TextSelection
        ).create(h.view.state.doc, 2),
      ),
    );
    paste(h, '<p>X</p>');
    expect(h.view.state.doc.textContent).toBe('aXb');
    expect(h.view.state.doc.childCount).toBe(1);
    paste(h, '<ul><li>one</li></ul>');
    expect(h.view.state.doc.child(1).type.name).toBe('bullet_list');
  });

  it('Ctrl+Shift+V keeps the text only, and Undo paste undoes exactly that paste', () => {
    const h = harness();
    paste(h, '<p><strong>bold</strong> text</p>', 'bold text', true);
    expect(h.view.state.doc.textContent).toBe('bold text');
    expect(JSON.stringify(h.view.state.doc.toJSON())).not.toContain('strong');
    h.paste.undo(h.view);
    expect(h.view.state.doc.textContent).toBe('');
    expect(h.reports.at(-1)).toBeNull();
  });
});
