// Paste corpus test (ADR 0019 point 4): every clipboard capture in ../plak-corpus must give
// XSD-valid QTI after parsing through the schema, plus a set of content checks per file.
// Run from the repo root:  node docs/ontwerpen/02-item-documentvlak/definitief/pastekit/paste.test.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '../../../../..');
const require = createRequire(resolve(repo, 'node_modules/.pnpm/jsdom@31.0.1/node_modules/jsdom/package.json'));
const { JSDOM } = require('jsdom');
const dom = new JSDOM('');
globalThis.window = dom.window; globalThis.document = dom.window.document; globalThis.Node = dom.window.Node;
const K = await import('./dist/pastekit.mjs');

const corpus = resolve(here, '../plak-corpus');
const out = resolve(here, 'out'); mkdirSync(out, { recursive: true });
const itemLang = { 'word-macos.html': 'nl' };
const checks = {
  'word-windows.html': [
    ['strong, not b', (x) => /<strong>Remember:<\/strong>/.test(x) && !/<b>/.test(x)],
    ['em, not i', (x) => /<em>carbon dioxide<\/em>/.test(x) && !/<i>/.test(x)],
    ['underline → qti-underline', (x) => /<span class="qti-underline">light<\/span>/.test(x)],
    ['spaces kept around formatting', (x) => /plants need <span class="qti-underline">light<\/span>, water and <em>carbon dioxide<\/em>\./.test(x)],
    ['sub/sup kept', (x) => /H<sub>2<\/sub>O/.test(x) && /m<sup>2<\/sup>/.test(x)],
    ['strike-through dropped, text kept', (x) => /This is not always true/.test(x) && !/<s>/.test(x)],
    ['Word list → ul with nested ul', (x) => /<ul>\s*<li>\s*<p>Light comes from the sun<\/p>\s*<ul>\s*<li>or from a lamp<\/li>/.test(x)],
    ['numbered Word list → ol', (x) => /<ol>\s*<li>Put the plant in the dark\.<\/li>\s*<li>Measure it after <strong>five<\/strong> days\.<\/li>/.test(x)],
    ['Word spacing lines are not pasted as empty paragraphs', (x) => !/<p>[\s\u00a0]*<\/p>/.test(x)],
    ['no list markers left', (x) => !/·|&nbsp;&nbsp;/.test(x) && !/>o\s/.test(x)],
    ['h1 → h2 (Heading 1)', (x) => /<h2>Photosynthesis<\/h2>/.test(x)],
    ['other language kept as lang only', (x) => /<span lang="nl">bladgroen<\/span>/.test(x) && !/xml:lang="nl"/.test(x)],
    ['item language not repeated (en-gb dropped)', (x) => !/lang="en-gb"/.test(x)],
    ['table header row → thead/th scope=col', (x) => /<thead>\s*<tr>\s*<th scope="col"><strong>Day<\/strong><\/th>/.test(x)],
    ['picture: alt never invented, marked', (x) => /<img src="media\/pasted-image.png" alt="" width="120" data-qte-needs-description="true"\/>/.test(x)],
    ['web link kept, bookmark link text only', (x) => /<a href="https:\/\/en.wikipedia.org\/wiki\/Photosynthesis">this page<\/a>/.test(x) && /or chapter 2\./.test(x)],
  ],
  'word-macos.html': [
    ['strong/em nested', (x) => /<strong><em>één<\/em><\/strong>/.test(x) || /<em><strong>één<\/strong><\/em>/.test(x)],
    ['lang en-us kept in a Dutch item', (x) => /<span lang="en-us">Carbon dioxide<\/span>/.test(x)],
    ['a) b) → ol', (x) => /<ol>\s*<li>zuurstof<\/li>\s*<li>stikstof<\/li>\s*<\/ol>/.test(x)],
    ['colour dropped, text kept', (x) => /is niet juist\./.test(x)],
  ],
  'google-docs.html': [
    ['wrapper b unwrapped (no block inside inline)', (x) => !/<b[ >]/.test(x) && !/<strong>\s*<(h\d|p|ul)/.test(x)],
    ['font-weight:700 → strong', (x) => /<strong>Which<\/strong> plant grows/.test(x)],
    ['font-style:italic → em', (x) => /<em>fastest<\/em>/.test(x)],
    ['text-decoration:underline → qti-underline', (x) => /<span class="qti-underline">all three<\/span>/.test(x)],
    ['line-through dropped, text and spaces kept', (x) => /plants, not two of them/.test(x)],
    ['vertical-align:super → sup', (x) => /drie m<sup>2<\/sup>/.test(x)],
    ['nested list kept', (x) => /<li>\s*<p>Pea<\/p>\s*<ul>\s*<li>sweet pea<\/li>/.test(x) || /<li>Pea<\/li>\s*<li>sweet pea/.test(x) || /Pea[\s\S]*<ul>[\s\S]*sweet pea/.test(x)],
    ['h1 → h2', (x) => /<h2>Light and growth<\/h2>/.test(x)],
    ['picture marked, src kept', (x) => /<img src="https:\/\/lh7-rt.googleusercontent.com[^"]*" alt="" width="120" data-qte-needs-description="true"\/>/.test(x)],
    ['link kept, link underline is not qti-underline', (x) => /See <a href="https:\/\/example.org\/plants">the plant guide<\/a>\./.test(x)],
    ['<br> between blocks does not become loose inline content', (x) => !/<\/ul>\s*<br/.test(x)],
  ],
  'web-page.html': [
    ['h2 → h3 (one level down)', (x) => /<h3>How plants grow<\/h3>/.test(x)],
    ['mark dropped, text kept', (x) => /Plants need light\./.test(x)],
    ['abbr without title (title is invalid in QTI)', (x) => !/<abbr/.test(x) && /the LAI value/.test(x)],
    ['alt from the web kept', (x) => /alt="A leaf seen under a microscope"/.test(x)],
    ['svg, button, input gone', (x) => !/<svg|<button|<input/.test(x)],
    ['thead kept', (x) => /<thead>\s*<tr>\s*<th scope="col">Plant<\/th>/.test(x)],
    ['rtl paragraph keeps lang + dir', (x) => /<p lang="ar" dir="rtl">النبات<\/p>/.test(x)],
    ['pre kept', (x) => /<pre>height = 2 \* days<\/pre>/.test(x)],
  ],
};

let fail = 0;
const files = readdirSync(corpus).filter((f) => f.endsWith('.html'));
for (const f of files) {
  const html = readFileSync(resolve(corpus, f), 'utf8');
  const { slice, report } = K.parseClipboard(html, '', { itemLang: itemLang[f] || 'en', DOMParserImpl: dom.window.DOMParser });
  const doc = K.sliceToDoc(slice);
  const xml = K.toQtiItem(doc, { identifier: 'paste-' + f.replace(/\W+/g, '-'), title: f, lang: itemLang[f] || 'en' });
  writeFileSync(resolve(out, f.replace(/\.html$/, '.xml')), xml);
  writeFileSync(resolve(out, f.replace(/\.html$/, '.report.json')), JSON.stringify(report, null, 2));
  console.log(`\n${f}  (source: ${report.source})`);
  for (const [name, fn] of checks[f] || []) { const ok = fn(xml); if (!ok) fail++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}`); }
}
console.log('\nXSD validation (spec/tools/validate.mjs, QTI ASI 3.0.1):');
try {
  const res = execFileSync('node', [resolve(repo, 'spec/tools/validate.mjs'), '--schema', 'asi-3.0.1', '--json', out], { encoding: 'utf8' });
  const r = JSON.parse(res);
  for (const x of r.results || r) { console.log(`  ${x.valid ? 'valid  ' : 'INVALID'} ${x.file.split('/').pop()}${x.errors && x.errors.length ? '\n    ' + x.errors.map((e) => e.message || e).join('\n    ') : ''}`); if (!x.valid) fail++; }
} catch (e) {
  const txt = (e.stdout || '') + (e.stderr || ''); console.log(txt.slice(0, 4000)); fail++;
}
console.log(fail ? `\n${fail} failure(s)` : '\nall checks passed');
process.exit(fail ? 1 : 0);
