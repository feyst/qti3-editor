// @vitest-environment jsdom
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { harness } from './harness';

// ADR 0019 decision point 4: every recording of the clipboard corpus (Word, Google Docs) pasted through the paste
// plugin gives XSD-valid QTI 3.0.1, keeps the text in order, has the elements the recording expects, and invents no alt.
const DIR = join(process.cwd(), '../conformance/clipboard-corpus');

interface Meta {
  readonly expect: {
    readonly text: readonly string[];
    readonly elements: readonly string[];
    readonly noAltInvented?: boolean;
  };
}

const recordings = readdirSync(DIR, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => ({
    name: e.name,
    html: readFileSync(join(DIR, e.name, 'clipboard.html'), 'utf8'),
    meta: JSON.parse(readFileSync(join(DIR, e.name, 'meta.json'), 'utf8')) as Meta,
  }));

describe('clipboard corpus through the paste plugin', () => {
  it('has recordings', () => {
    expect(recordings.length).toBeGreaterThanOrEqual(3);
  });

  it.each(recordings.map((r) => [r.name, r] as const))(
    '[asi-3.0.1] %s: pasted gives XSD-valid QTI, keeps the text in order and invents no alt',
    async (_name, r) => {
      const h = harness();
      const data = { getData: (t: string) => (t === 'text/html' ? r.html : '') };
      const handled = h.paste.plugin.props.handlePaste?.call(
        h.paste.plugin,
        h.view,
        { clipboardData: data, preventDefault: () => undefined } as unknown as ClipboardEvent,
        null as never,
      );
      expect(handled).toBe(true);
      const xml = serializeItem(writeItem(h.item, h.view.state.doc));
      const valid = (await validateXsd({ x: xml }))['x'];
      expect(valid?.errors ?? []).toEqual([]);

      let at = 0;
      const body = xml.slice(xml.indexOf('<qti-item-body'));
      const plain = body.replace(/<[^>]+>/g, '');
      for (const t of r.meta.expect.text) {
        const i = plain.indexOf(t, at);
        expect(i, `text "${t}" in order`).toBeGreaterThanOrEqual(at);
        at = i + t.length;
      }
      for (const el of r.meta.expect.elements) {
        // `tag.class`: a span with a class of the vocabulary (underline is `span.qti-underline`; QTI 3.0 has no underline element)
        const [tag = '', cls] = el.split('.');
        const found = cls
          ? new RegExp(`<${tag}\\b[^>]*class="[^"]*\\b${cls}\\b`).test(body)
          : new RegExp(`<${tag}[\\s>/]`).test(body);
        expect(found, `element ${el}`).toBe(true);
      }
      if (r.meta.expect.noAltInvented) {
        const imgs = body.match(/<img\b[^>]*>/g) ?? [];
        for (const img of imgs) expect(img).not.toMatch(/\balt="[^"]+"/);
      }
    },
    60_000,
  );
});
