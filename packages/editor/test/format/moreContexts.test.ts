// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { canRunCommand, runCommand } from '../../src/view/commands';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { harness, type Harness } from '../view-commands/harness';

/**
 * Sample over ADR 0055 part 3 to 5 in other places than a plain paragraph (info§5.2 marks, ruby, details;
 * ASI 3.0.1 XSD): every More formatting mark in a table cell, a list item, a heading, a quote, a caption and
 * a definition; marks on top of bold and each other; a ruby annotation with a second line and with
 * characters that need escaping, changed again through its position; collapsible text in the other places
 * the XSD allows details. The output of every case is checked against the XSD in one batch.
 */
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const itemWith = (body: string) =>
  parseItem(`<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-item-body>${body}</qti-item-body></qti-assessment-item>`);
const xmlOf = (h: Harness) => serializeItem(writeItem(h.item, h.view.state.doc));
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

const MARKS = [
  'dfn',
  'cite',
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
] as const;
const TAG: Record<string, string> = { html_label: 'label' };
const CONTEXTS: Array<[string, string]> = [
  ['a table cell', '<table><tbody><tr><td>Some words here</td></tr></tbody></table>'],
  ['a table header', '<table><tbody><tr><th>Some words here</th></tr></tbody></table>'],
  ['a list item', '<ul><li>Some words here</li></ul>'],
  ['a heading', '<h2>Some words here</h2>'],
  ['a quote', '<blockquote><p>Some words here</p></blockquote>'],
  [
    'a table caption',
    '<table><caption>Some words here</caption><tbody><tr><td>x</td></tr></tbody></table>',
  ],
  ['a definition', '<dl><dt>term</dt><dd>Some words here</dd></dl>'],
];

const collected: Record<string, string> = {};

describe('More formatting in other places than a paragraph (ADR 0055, info§5.2)', () => {
  for (const [place, body] of CONTEXTS) {
    it(`every mark of the list writes its element in ${place}, and a second run takes it off`, () => {
      for (const mark of MARKS) {
        const h = harness(itemWith(body));
        selectAll(h, 'words');
        expect(runCommand(h.view, `mark.${mark}` as never, h.env), `${mark} in ${place}`).toEqual({
          ok: true,
        });
        const tag = TAG[mark] ?? mark;
        const xml = xmlOf(h);
        expect(xml, `${mark} in ${place}`).toContain(`<${tag}>words</${tag}>`);
        collected[`${place}-${mark}`] = xml;
        runCommand(h.view, `mark.${mark}` as never, h.env);
        expect(xmlOf(h), `${mark} off in ${place}`).not.toMatch(new RegExp(`<${tag}[ >]`));
      }
    });
  }

  it('marks stack: abbr with a value on bold text, bdo inside q, and one undo takes the last one off', () => {
    const h = harness(itemWith('<p>Some <strong>words</strong> here</p>'));
    selectAll(h, 'words');
    runCommand(h.view, 'mark.abbr', h.env, { title: 'World' });
    runCommand(h.view, 'mark.q', h.env, { cite: 'https://example.org/s' });
    runCommand(h.view, 'mark.bdo', h.env, { dir: 'rtl' });
    const xml = xmlOf(h);
    collected['stacked'] = xml;
    for (const part of ['<strong', '<abbr', '<q', '<bdo']) expect(xml).toContain(part);
    expect(xml).toMatch(/title="World"/);
    expect(xml).toMatch(/cite="https:\/\/example.org\/s"/);
    expect(xml).toMatch(/dir="rtl"/);
    h.undo();
    expect(xmlOf(h)).not.toContain('<bdo');
    expect(xmlOf(h)).toContain('<abbr');
  });

  it('ruby: a second line (rtc), characters that need escaping, and changing it again at its place', () => {
    const h = harness(itemWith('<p>Some words here</p>'));
    selectAll(h, 'words');
    runCommand(h.view, 'insert.ruby', h.env, {
      base: 'A & B <x>',
      reading: 'ay "and" bee',
      brackets: true,
      rtc: 'second line',
    });
    let xml = xmlOf(h);
    expect(xml).toContain('<rt>ay "and" bee</rt>');
    expect(xml).toContain('<rtc><rt>second line</rt></rtc>');
    expect(xml).toMatch(/A &amp; B &lt;x&gt;<rp>\(<\/rp>/);
    collected['ruby'] = xml;
    // change it through its position (Properties › Edit annotation…)
    let at = -1;
    h.view.state.doc.descendants((n, pos) => {
      if (at < 0 && n.type.name === 'ruby') at = pos;
      return at < 0;
    });
    expect(at).toBeGreaterThan(-1);
    runCommand(h.view, 'insert.ruby', h.env, {
      pos: at,
      base: 'new',
      reading: 'read',
      brackets: false,
      rtc: '',
    });
    xml = xmlOf(h);
    expect(xml).toContain('<ruby>new<rt>read</rt></ruby>');
    expect(xml).not.toContain('<rp>');
    expect(xml).not.toContain('<rtc>');
    collected['ruby changed'] = xml;
  });

  // Collapsible text from the caret in every kind of block: wherever it is allowed it must come out
  // XSD-valid (details is invalid directly in the item body, so it needs the div, ADR 0055 point 5).
  const PLACES: Array<[string, string]> = [
    ['a quote', '<blockquote><p>Before</p></blockquote>'],
    ['a definition', '<dl><dt>t</dt><dd><p>Before</p></dd></dl>'],
    [
      'a figure caption',
      '<figure><img src="a.png" alt="a"/><figcaption>Before</figcaption></figure>',
    ],
    [
      'a table caption',
      '<table><caption>Before</caption><tbody><tr><td>x</td></tr></tbody></table>',
    ],
    ['a definition term', '<dl><dt>Before</dt><dd><p>d</p></dd></dl>'],
    ['a heading', '<h2>Before</h2>'],
    ['a preformatted block', '<pre>Before</pre>'],
    ['an address', '<address>Before</address>'],
    ['a section', '<section><p>Before</p></section>'],
    [
      'a rubric block',
      '<qti-rubric-block view="scorer" use="scoring"><qti-content-body><p>Before</p></qti-content-body></qti-rubric-block>',
    ],
  ];
  for (const [place, inside] of PLACES.filter(([p]) => p !== 'a figure caption')) {
    it(`collapsible text from the caret in ${place}: refused with a reason, or written XSD-valid`, () => {
      const h = harness(itemWith(inside));
      selectAll(h, 'Before');
      const can = canRunCommand(h.view.state, 'insert.collapsible');
      if (!can.ok) {
        expect(can.reasonKey, place).toBeTruthy();
        return;
      }
      expect(runCommand(h.view, 'insert.collapsible', h.env, { title: 'T' })).toEqual({ ok: true });
      expect(xmlOf(h), place).toContain('<details>');
      collected[`details in ${place}`] = xmlOf(h);
    });
  }

  // FOUND: with the caret in a figure caption, Collapsible text writes the details directly after the
  // figure, in the item body, where the XSD does not allow it ("details: This element is not expected");
  // the div of ADR 0055 point 5 is not put around it. Remove `.fails` once it wraps or refuses.
  it.fails(
    'collapsible text from the caret in a figure caption is refused with a reason, or written XSD-valid',
    async () => {
      const h = harness(
        itemWith('<figure><img src="a.png" alt="a"/><figcaption>Before</figcaption></figure>'),
      );
      selectAll(h, 'Before');
      if (!canRunCommand(h.view.state, 'insert.collapsible').ok) return;
      runCommand(h.view, 'insert.collapsible', h.env, { title: 'T' });
      const result = (await validateXsd({ x: xmlOf(h) }))['x'];
      expect(result?.errors ?? []).toEqual([]);
    },
    120_000,
  );

  it('everything written above is XSD-valid (ASI 3.0.1)', async () => {
    const entries = Object.entries(collected);
    expect(entries.length).toBeGreaterThan(90);
    const result = await validateXsd(Object.fromEntries(entries));
    const bad = Object.entries(result)
      .filter(([, v]) => !v.valid)
      .map(([k, v]) => `${k}: ${v.errors[0] ?? ''}`);
    expect(bad).toEqual([]);
  }, 300_000);
});
