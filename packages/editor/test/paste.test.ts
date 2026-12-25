// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { applyDocToItem } from '../src/page/mapping';
import {
  keepTextOnly,
  parseClipboard,
  PASTE_KEYS,
  PASTE_TEXTS_EN,
  pasteReportSummary,
  sliceToDoc,
} from '../src/page/paste';
import { validateXsd } from './helpers';

const itemLang: Record<string, string> = { 'word-macos.html': 'nl' };
const dir = join(process.cwd(), 'test/fixtures');

function pasteToXml(file: string) {
  const html = readFileSync(join(dir, file), 'utf8');
  const lang = itemLang[file] ?? 'en';
  const { slice, report } = parseClipboard(html, '', { itemLang: lang });
  const item = createItem({
    identifier: `paste-${file.replaceAll(/\W+/g, '-')}`,
    title: file,
    lang,
  });
  const xml = serializeItem(applyDocToItem(item, sliceToDoc(slice)));
  return { xml, report };
}

// attributes are written in sorted order, so the checks allow `dir` before `lang` and so on
const checks: Record<string, [string, (x: string) => boolean][]> = {
  'word-windows.html': [
    ['strong, not b', (x) => /<strong>Remember:<\/strong>/.test(x) && !/<b>/.test(x)],
    ['em, not i', (x) => /<em>carbon dioxide<\/em>/.test(x) && !/<i>/.test(x)],
    ['underline → qti-underline', (x) => /<span class="qti-underline">light<\/span>/.test(x)],
    [
      'spaces kept around formatting',
      (x) =>
        /plants need <span class="qti-underline">light<\/span>, water and <em>carbon dioxide<\/em>\./.test(
          x,
        ),
    ],
    ['sub/sup kept', (x) => /H<sub>2<\/sub>O/.test(x) && /m<sup>2<\/sup>/.test(x)],
    [
      'strike-through dropped, text kept',
      (x) => /This is not always true/.test(x) && !/<s>/.test(x),
    ],
    [
      'Word list → ul with nested ul',
      (x) =>
        /<ul>\s*<li>\s*<p>Light comes from the sun<\/p>\s*<ul>\s*<li>or from a lamp<\/li>/.test(x),
    ],
    [
      'numbered Word list → ol',
      (x) =>
        /<ol>\s*<li>Put the plant in the dark\.<\/li>\s*<li>Measure it after <strong>five<\/strong> days\.<\/li>/.test(
          x,
        ),
    ],
    [
      'Word spacing lines are not pasted as empty paragraphs',
      (x) => !/<p>[\s\u00a0]*<\/p>/.test(x),
    ],
    ['no list markers left', (x) => !/·|&nbsp;&nbsp;/.test(x) && !/>o\s/.test(x)],
    ['h1 → h2 (Heading 1)', (x) => /<h2>Photosynthesis<\/h2>/.test(x)],
    [
      'other language kept as lang only',
      (x) => /<span lang="nl">bladgroen<\/span>/.test(x) && !/xml:lang="nl"/.test(x),
    ],
    ['item language not repeated (en-gb dropped)', (x) => !/lang="en-gb"/.test(x)],
    [
      'table header row → thead/th scope=col',
      (x) => /<thead>\s*<tr>\s*<th scope="col"><strong>Day<\/strong><\/th>/.test(x),
    ],
    [
      'picture: alt never invented, marked',
      (x) =>
        /<img[^>]*alt=""[^>]*data-qte-needs-description="true"[^>]*src="media\/pasted-image.png"/.test(
          x,
        ) && /width="120"/.test(x),
    ],
    [
      'web link kept, bookmark link text only',
      (x) =>
        /<a href="https:\/\/en.wikipedia.org\/wiki\/Photosynthesis">this page<\/a>/.test(x) &&
        /or chapter 2\./.test(x),
    ],
  ],
  'word-macos.html': [
    [
      'strong/em nested',
      (x) => /<strong><em>één<\/em><\/strong>/.test(x) || /<em><strong>één<\/strong><\/em>/.test(x),
    ],
    ['lang en-us kept in a Dutch item', (x) => /<span lang="en-us">Carbon dioxide<\/span>/.test(x)],
    ['a) b) → ol', (x) => /<ol>\s*<li>zuurstof<\/li>\s*<li>stikstof<\/li>\s*<\/ol>/.test(x)],
    ['colour dropped, text kept', (x) => /is niet juist\./.test(x)],
  ],
  'google-docs.html': [
    [
      'wrapper b unwrapped (no block inside inline)',
      (x) => !/<b[ >]/.test(x) && !/<strong>\s*<(h\d|p|ul)/.test(x),
    ],
    ['font-weight:700 → strong', (x) => /<strong>Which<\/strong> plant grows/.test(x)],
    ['font-style:italic → em', (x) => /<em>fastest<\/em>/.test(x)],
    [
      'text-decoration:underline → qti-underline',
      (x) => /<span class="qti-underline">all three<\/span>/.test(x),
    ],
    ['line-through dropped, text and spaces kept', (x) => /plants, not two of them/.test(x)],
    ['vertical-align:super → sup', (x) => /drie m<sup>2<\/sup>/.test(x)],
    ['nested list kept', (x) => /Pea[\s\S]*<ul>[\s\S]*sweet pea/.test(x)],
    ['h1 → h2', (x) => /<h2>Light and growth<\/h2>/.test(x)],
    [
      'picture marked, src kept',
      (x) =>
        /<img[^>]*alt=""[^>]*data-qte-needs-description="true"[^>]*src="https:\/\/lh7-rt.googleusercontent.com[^"]*"/.test(
          x,
        ),
    ],
    [
      'link kept, link underline is not qti-underline',
      (x) => /See <a href="https:\/\/example.org\/plants">the plant guide<\/a>\./.test(x),
    ],
    ['<br> between blocks does not become loose inline content', (x) => !/<\/ul>\s*<br/.test(x)],
  ],
  'web-page.html': [
    ['h2 → h3 (one level down)', (x) => /<h3>How plants grow<\/h3>/.test(x)],
    ['mark dropped, text kept', (x) => /Plants need light\./.test(x)],
    [
      'abbr without title (title is invalid in QTI)',
      (x) => !/<abbr/.test(x) && /the LAI value/.test(x),
    ],
    ['alt from the web kept', (x) => /alt="A leaf seen under a microscope"/.test(x)],
    ['svg, button, input gone', (x) => !/<svg|<button|<input/.test(x)],
    ['thead kept', (x) => /<thead>\s*<tr>\s*<th scope="col">Plant<\/th>/.test(x)],
    ['rtl paragraph keeps lang + dir', (x) => /<p dir="rtl" lang="ar">النبات<\/p>/.test(x)],
    ['pre kept', (x) => /<pre>height = 2 \* days<\/pre>/.test(x)],
  ],
};

const files = Object.keys(checks);

describe.each(files)('paste corpus: %s', (file) => {
  const { xml, report } = pasteToXml(file);

  it.each(checks[file] ?? [])('%s', (_name, check) => {
    expect(check(xml), xml).toBe(true);
  });

  it('reports a source and counts', () => {
    expect(report.counts.paragraphs).toBeGreaterThan(0);
    expect(pasteReportSummary(report).lines[0]?.key).toBe(
      file === 'web-page.html' ? PASTE_KEYS.headlineWebPage : PASTE_KEYS.headline,
    );
  });
});

describe('paste corpus is XSD-valid after pasting', () => {
  it('[asi-3.0.1] all four captures give valid QTI', async () => {
    const docs = Object.fromEntries(files.map((f) => [f, pasteToXml(f).xml]));
    const results = await validateXsd(docs, 'asi-3.0.1');
    const invalid = Object.entries(results)
      .filter(([, r]) => !r.valid)
      .map(([name, r]) => `${name}: ${r.errors.slice(0, 3).join(' / ')}`);
    expect(invalid).toEqual([]);
    expect(Object.keys(results)).toHaveLength(4);
  });
});

describe('report', () => {
  it('names the sources and counts what changed, as i18n keys', () => {
    const word = parseClipboard(readFileSync(join(dir, 'word-windows.html'), 'utf8'), '', {
      itemLang: 'en',
    });
    expect(word.report.source).toBe('Word');
    expect(word.report.needDescription).toBe(1);
    expect(word.report.notes).toBeGreaterThanOrEqual(1);
    const summary = pasteReportSummary(word.report);
    const keys = [...summary.lines, ...summary.details].map((l) => l.key);
    expect(keys).toContain(PASTE_KEYS.needDescription);
    expect(keys).toContain(PASTE_KEYS.removedStrike);
    for (const key of keys) {
      expect(
        Object.keys(PASTE_TEXTS_EN).some((k) => k === key || k.startsWith(`${key}_`)),
        key,
      ).toBe(true);
    }
    const google = parseClipboard(readFileSync(join(dir, 'google-docs.html'), 'utf8'), '');
    expect(google.report.source).toBe('Google Docs');
    expect(parseClipboard(readFileSync(join(dir, 'web-page.html'), 'utf8'), '').report.source).toBe(
      'web page',
    );
  });

  it('keeps text only: one paragraph per block, no formatting', () => {
    const { slice, report } = keepTextOnly('First line\nstill first\n\nSecond paragraph');
    expect(report.source).toBe('plain text');
    expect(slice.content.childCount).toBe(2);
    expect(slice.content.child(0).textContent).toBe('First line still first');
    expect(report.kept['textOnly']).toBe(1);
  });

  it('never produces invalid nesting: a pasted list inside a quote stays valid', () => {
    const { slice } = parseClipboard(
      '<blockquote><ul><li>one</li></ul><p>two</p></blockquote>',
      '',
    );
    sliceToDoc(slice).check();
  });
});

describe('tables with merged cells (info§5.140.5 rowspan, info§5.140.6 colspan; paste parse rule)', () => {
  const TABLE = `<table>
    <tr><th colspan="2">Head</th><th>Total</th></tr>
    <tr><td rowspan="2">A</td><td>b</td><td>c</td></tr>
    <tr><td colspan="2">d</td></tr>
  </table>`;

  it('keeps rowspan and colspan on td and th and writes XSD-valid XML', async () => {
    const { slice } = parseClipboard(TABLE, '', { itemLang: 'en' });
    const item = createItem({ identifier: 'paste-table', title: 'Table', lang: 'en' });
    const xml = serializeItem(applyDocToItem(item, sliceToDoc(slice)));
    expect(xml).toMatch(/<th[^>]*colspan="2"/);
    expect(xml).toMatch(/<td[^>]*rowspan="2"/);
    expect(xml).toMatch(/<td[^>]*colspan="2"/);
    expect(xml).not.toMatch(/(?:row|col)span="1"/);
    const result = (await validateXsd({ table: xml }, 'asi-3.0.1'))['table'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
  });

  it('writes only spans the XSD accepts: "x" and negative numbers do not reach the XML', async () => {
    const { slice } = parseClipboard(
      '<table><tr><td colspan="1" rowspan="x">a</td><td colspan="3" rowspan="-2">b</td></tr></table>',
      '',
    );
    const item = createItem({ identifier: 'paste-table-2', title: 'Table', lang: 'en' });
    const xml = serializeItem(applyDocToItem(item, sliceToDoc(slice)));
    expect(xml).toMatch(/<td[^>]*colspan="3"/);
    const result = (await validateXsd({ table: xml }, 'asi-3.0.1'))['table'];
    expect({ errors: result?.errors }).toEqual({ errors: [] });
  });
});

/** A pasted fragment as it is written in an item. */
function pastedXml(html: string): string {
  const { slice } = parseClipboard(html, '', { itemLang: 'en' });
  const item = createItem({ identifier: 'paste-parts', title: 'Parts', lang: 'en' });
  return serializeItem(applyDocToItem(item, sliceToDoc(slice)));
}

describe('pasted headings and table parts (paste parse rule)', () => {
  it('[asi-3.0.1:h5 | asi-3.0.1:h6] a heading moves one level down, and h6 stays h6; XSD-valid', async () => {
    const xml = pastedXml('<h4>four</h4><h5>five</h5><h6>six</h6>');
    expect(xml).toContain('<h5>four</h5>');
    expect(xml).toContain('<h6>five</h6>');
    expect(xml).toContain('<h6>six</h6>');
    const result = (await validateXsd({ x: xml }, 'asi-3.0.1'))['x'];
    expect(result?.errors).toEqual([]);
  });

  it('[asi-3.0.1:tbody | asi-3.0.1:tfoot] the body and the foot of a table are kept; XSD-valid', async () => {
    const xml = pastedXml(
      '<table><tbody><tr><td>a</td></tr></tbody><tfoot><tr><td>total</td></tr></tfoot></table>',
    ).replace(/>\s+</g, '><');
    expect(xml).toMatch(/<tbody><tr><td>.*a.*<\/td><\/tr><\/tbody>/);
    expect(xml).toMatch(/<tfoot><tr><td>.*total.*<\/td><\/tr><\/tfoot>/);
    const result = (await validateXsd({ x: xml }, 'asi-3.0.1'))['x'];
    expect(result?.errors).toEqual([]);
  });
});
