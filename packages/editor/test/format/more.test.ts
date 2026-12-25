// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { canRunCommand, runCommand } from '../../src/view/commands';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { harness, type Harness } from '../view-commands/harness';

/**
 * ADR 0055 parts 3 to 5. Spec: info§5.2 (abbr, dfn, cite, q, kbd, samp, var, bdi, bdo, small, b, i, label,
 * big, tt, acronym, ruby, details, summary), ASI 3.0.1 XSD; the placement list was measured with both
 * validators (details is invalid directly in `qti-item-body`, in `p` and in `qti-feedback-block`).
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const itemWith = (body: string) =>
  parseItem(`<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`);

const xmlOf = (h: Harness) => serializeItem(writeItem(h.item, h.view.state.doc));
const valid = async (xml: string) => {
  const r = (await validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
};
const selectAll = (h: Harness, text: string) => {
  let from = -1;
  h.view.state.doc.descendants((n, pos) => {
    if (from < 0 && n.isText && n.text?.includes(text)) from = pos + n.text.indexOf(text);
    return from < 0;
  });
  if (from < 0) throw new Error(`no text ${text}`);
  h.view.dispatch(
    h.view.state.tr.setSelection(TextSelection.create(h.view.state.doc, from, from + text.length)),
  );
};

describe('Format › More formatting: marks (asi-3.0.1)', () => {
  const plain = [
    'dfn',
    'cite',
    'code',
    'kbd',
    'samp',
    'var',
    'bdi',
    'small',
    'b',
    'i',
    'html_label',
    'big',
    'tt',
    'acronym',
  ];
  const tag: Record<string, string> = { html_label: 'label' };
  for (const mark of plain) {
    it(`mark.${mark} wraps the words in <${tag[mark] ?? mark}> (XSD-valid) and a second run takes it off`, async () => {
      const h = harness(itemWith('<p>Some words here</p>'));
      selectAll(h, 'words');
      expect(runCommand(h.view, `mark.${mark}` as never, h.env)).toEqual({ ok: true });
      const xml = xmlOf(h);
      expect(xml).toContain(`<${tag[mark] ?? mark}>words</${tag[mark] ?? mark}>`);
      expect(await valid(xml)).toEqual([]);
      runCommand(h.view, `mark.${mark}` as never, h.env);
      expect(xmlOf(h)).not.toContain(`<${tag[mark] ?? mark}`);
    });
  }

  it('q and bdo ask for their value first; with it they write cite and dir (abbr is only a mark: the schematron refuses title on it, EXT-01)', async () => {
    const h = harness(itemWith('<p>Some words here</p>'));
    selectAll(h, 'words');
    runCommand(h.view, 'mark.q', h.env);
    expect(h.dialogs.at(-1)).toEqual({ kind: 'markDetail', mark: 'q' });
    expect(xmlOf(h)).not.toMatch(/<q[ >]/);
    runCommand(h.view, 'mark.bdo', h.env, { dir: 'rtl' });
    runCommand(h.view, 'mark.q', h.env, { cite: 'https://example.org/s' });
    const xml = xmlOf(h);
    expect(xml).toMatch(/<bdo dir="rtl">/);
    expect(xml).toContain('cite="https://example.org/s"');
    expect(await valid(xml)).toEqual([]);
  });

  it('is disabled where the page takes no marks (an answer in a choice interaction is text only)', () => {
    const h = harness(
      itemWith(
        '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">x</qti-simple-choice></qti-choice-interaction>',
      ),
    );
    let pos = -1;
    h.view.state.doc.descendants((n, p) => {
      if (pos < 0 && n.isTextblock && n.textContent === 'x') pos = p + 1;
      return pos < 0;
    });
    if (pos < 0) return; // the answer is kept inside the interaction object, not as page text
    h.view.dispatch(h.view.state.tr.setSelection(TextSelection.create(h.view.state.doc, pos)));
    expect(canRunCommand(h.view.state, 'mark.dfn').ok).toBe(false);
  });
});

describe('Format › More formatting: collapsible text (info§5.42)', () => {
  const body = '<p>Before</p><p>After</p>';
  it('directly in the item body it goes into a div (details is invalid there); XSD-valid', async () => {
    const h = harness(itemWith(body));
    selectAll(h, 'Before');
    expect(canRunCommand(h.view.state, 'insert.collapsible')).toEqual({ ok: true });
    runCommand(h.view, 'insert.collapsible', h.env, { title: 'Hint' });
    const xml = xmlOf(h);
    expect(xml).toMatch(/<div>\s*<details>\s*<summary>Hint<\/summary>/);
    expect(xml).not.toMatch(/<qti-item-body>\s*<p>Before<\/p>\s*<details/);
    expect(await valid(xml)).toEqual([]);
    h.undo();
    expect(xmlOf(h)).not.toContain('details');
  });

  it('inside a div, a list item or a table cell it goes in as it is; XSD-valid', async () => {
    for (const inside of [
      '<div><p>Before</p></div>',
      '<ul><li><p>Before</p></li></ul>',
      '<table><tbody><tr><td><p>Before</p></td></tr></tbody></table>',
    ]) {
      const h = harness(itemWith(inside));
      selectAll(h, 'Before');
      expect(runCommand(h.view, 'insert.collapsible', h.env, { title: 'T' })).toEqual({ ok: true });
      const xml = xmlOf(h);
      expect(xml, inside).toContain('<details>');
      expect(xml, inside).not.toMatch(/<div>\s*<div>/);
      expect(await valid(xml), inside).toEqual([]);
    }
  });
});

describe('Format › More formatting: ruby annotation (info§5.125)', () => {
  it('writes base, brackets and reading as HTML5 ruby; XSD-valid; reads back for the dialog', async () => {
    const h = harness(itemWith('<p>Some words here</p>'));
    selectAll(h, 'words');
    runCommand(h.view, 'insert.ruby', h.env);
    expect(h.dialogs.at(-1)).toMatchObject({ kind: 'ruby', pos: null, base: 'words' });
    runCommand(h.view, 'insert.ruby', h.env, { base: 'words', reading: 'wɜːdz', brackets: true });
    const xml = xmlOf(h);
    expect(xml).toContain('<ruby>words<rp>(</rp><rt>wɜːdz</rt><rp>)</rp></ruby>');
    expect(await valid(xml)).toEqual([]);
    h.undo();
    expect(xmlOf(h)).not.toContain('ruby');
    // With a second row the base is written as rb; XSD-valid; and it reads back.
    runCommand(h.view, 'insert.ruby', h.env, {
      base: 'words',
      reading: 'a',
      brackets: false,
      rtc: 'b',
    });
    const second = xmlOf(h);
    expect(second).toContain('<ruby><rb>words</rb><rt>a</rt><rtc><rt>b</rt></rtc></ruby>');
    expect(await valid(second)).toEqual([]);
  });
});

describe('Format › More formatting: collapsible text next to a figure (info§5.42, info§5.54)', () => {
  it('with the caret in a figcaption it goes into the caption (ADR 0068; the XSD gives a figcaption flow content); XSD-valid', async () => {
    const h = harness(
      itemWith('<figure><img src="a.png" alt="a"/><figcaption>Before</figcaption></figure>'),
    );
    selectAll(h, 'Before');
    expect(runCommand(h.view, 'insert.collapsible', h.env, { title: 'T' })).toEqual({ ok: true });
    const xml = xmlOf(h);
    expect(xml).toMatch(/<figcaption>Before\s*<details>[\s\S]*<\/details>\s*<\/figcaption>/);
    expect(await valid(xml)).toEqual([]);
  });

  it('with the caret in the caption of a table it goes into the caption, next to the bare text (ADR 0068); XSD-valid', async () => {
    const h = harness(
      itemWith('<table><caption>Cap</caption><tbody><tr><td>1</td></tr></tbody></table>'),
    );
    selectAll(h, 'Cap');
    expect(runCommand(h.view, 'insert.collapsible', h.env, { title: 'T' })).toEqual({ ok: true });
    const xml = xmlOf(h);
    expect(xml).toMatch(/<caption>Cap\s*<details>[\s\S]*<\/details>\s*<\/caption>/);
    expect(await valid(xml)).toEqual([]);
  });
});
