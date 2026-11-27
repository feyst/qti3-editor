// The rest of the brief and the spec-brief: the Accessibility tab (ARIA, content role, classes), all ARIA attributes,
// other supports and their removal, glossary in the student preview, the materials in their fixed order, the margin
// filter, and lossless reading/writing (C14N).
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR, canonical } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
await page.waitForTimeout(200);
const norm = async (x) => (await canonical(x)).replace(/>\s+</g, '><');

t.log('lossless');
const orig = await page.evaluate(() => qte.S.undo.length === 0 && new XMLSerializer().serializeToString(qte.S.doc));
const src = await page.evaluate(() => fetch('bron/samples/wind.xml').then((r) => r.text()).catch(() => ''));
t.expect(!!orig && (!src || (await norm(orig)) === (await norm(src))), 'an untouched item is written back unchanged (the DOM is the model)');

t.log('Accessibility tab');
await t.focus('blk-3'); await t.focus('ptab-a11y');
await t.focus('a-label'); await t.type('Where the wind gets its energy'); await t.key('Tab', 'aria-label');
await page.selectOption('[data-k="a-desc"]', 'p1'); await t.check('described by');
await page.selectOption('[data-k="a-live"]', 'polite'); await t.check('live');
await page.selectOption('[data-k="a-role2"]', 'screen-reader-orientation'); await t.check('content role');
await t.focus('a-kw'); await t.key('Space', 'keyword emphasis');
let x = await xml();
t.expect(/<p id="p2" aria-label="Where the wind gets its energy" aria-describedby="p1" aria-live="polite" data-qti-a11y-content-role="screen-reader-orientation" class="qti-keyword-emphasis">/.test(x), 'QTI: aria-label, aria-describedby (existing id), aria-live, data-qti-a11y-content-role, class qti-keyword-emphasis');
t.expect((await page.textContent('#pt-a11y')).includes('Accessibility (5)'), 'the tab counts what is set');
await t.axe('accessibility tab');
await t.focus('a-all'); await t.key('Enter', 'All ARIA attributes');
t.expect((await page.$$('[data-aa]')).length === 47 && !(await page.$('#aa-keyshorts')), 'one field per ARIA attribute (46) plus role; aria-keyshorts not offered (ADR 0011)');
await page.focus('#aa-details'); await t.type('p1'); await t.key('Enter', 'OK');
t.expect((await xml()).includes('aria-details="p1"'), 'any ARIA attribute through the generic list (ADR 0008)');
await t.focus('a-kw'); await t.key('Space', 'emphasis off'); await t.focus('a-label'); await page.fill('[data-k="a-label"]', ''); await t.key('Tab');

t.log('other alternatives');
await t.focus('blk-5'); await t.key('Alt+F2', 'alternatives of the chart');
t.expect((await page.$eval('#alt-list [aria-selected="true"]', (e) => e.textContent)).startsWith('Sign language video'), 'the list opens at its first entry');
for (let i = 0; i < 6; i++) await t.key('ArrowDown');
t.expect((await page.$eval('#alt-list [aria-selected="true"]', (e) => e.textContent)).includes('Long description') && (await page.$eval('#alt-text', (e) => e.value)).startsWith('The bars rise'), 'an existing card (read from the file) opens with its text');
await page.focus('#alt-list'); await t.key('ArrowUp'); await t.key('ArrowUp'); await t.key('ArrowUp'); await t.key('ArrowUp');
t.expect((await page.$eval('#alt-list [aria-selected="true"]', (e) => e.textContent)).startsWith('Simplified text'), 'arrow keys choose another kind');
await page.focus('#alt-text'); await t.type('A chart. The higher the bar, the stronger the wind.'); await page.selectOption('#alt-lang', 'nl'); await page.focus('#alt-lang'); await t.key('Enter', 'OK');
x = await xml();
t.expect(/<qti-catalog id="cat-chart">\s*<qti-card support="long-description">[\s\S]*<\/qti-card>\s*<qti-card support="simplified-language-portions" xml:lang="nl"><qti-html-content><p>A chart\. The higher the bar, the stronger the wind\.<\/p>/.test(x), 'a second card in the same catalog (one per support, CAT-02), with its own xml:lang');
await t.focus('blk-5'); await t.key('Alt+F2'); for (let i = 0; i < 2; i++) await t.key('ArrowDown');
await page.click('#alt-remove'); await t.check('remove');
t.expect(!(await xml()).includes('simplified-language-portions'), 'Remove this alternative');
await t.focus('blk-5'); await t.key('Control+z', 'undo');
t.expect((await xml()).includes('simplified-language-portions'), 'Ctrl+Z brings it back');

t.log('glossary in the margin and the preview');
await t.focus('blk-3'); await t.key('Control+f'); await t.type('energy'); await t.key('Enter');
await t.focus('tb-glossary'); await t.key('Enter'); await page.focus('#g-def'); await t.type('The power to make something move or change.'); await page.focus('#g-term'); await t.key('Enter');
t.expect((await page.$$eval('[data-catalog-idref="glossary-energy"]', (e) => e.length)) === 2, '“every place”: both occurrences of “energy” point to one entry');
const bi = await page.$$eval('#balloons .balloon b', (b) => b.findIndex((x) => x.textContent.includes('energy')));
await t.focus(`bal-${bi}`); await t.key('Enter', 'Edit the glossary entry from the balloon');
t.expect((await page.textContent('#dlgtitle')).startsWith('Glossary: energy') && (await page.textContent('#dlgbody')).includes('Used in 2 places'), 'the balloon opens the entry and says where it is used');
await t.key('Escape');
await t.key('F10'); await t.key('ArrowRight'); await t.key('ArrowRight', 'View'); await t.key('Enter'); for (let i = 0; i < 6; i++) await t.key('ArrowDown', 'Show only: Glossary meaning'); await t.key('Enter');
const shown = await page.$$eval('#balloons .balloon', (b) => b.map((x) => x.textContent));
t.expect(shown.length === 1 && shown[0].includes('energy'), 'View › Show only: one support at a time in the margin (like showing one reviewer)');
await t.focus('tb-alt'); await t.key('End'); await t.key('Enter', 'preview'); await page.selectOption('#pf-preset', 'glossary'); await t.check('glossary profile');
await page.focus('#docbody .pv-term'); await t.key('Enter', 'open the word');
t.expect((await page.textContent('#docbody .pv-pop')).startsWith('The power to make something move'), 'in the preview a glossary word opens its meaning (aria-expanded)');
await t.axe('preview with glossary');
await t.key('Escape');

t.log('materials');
for (const [kind, extra] of [['qti-rule', null], ['qti-protractor', null], ['qti-digital-material', null], ['qti-physical-material', null], ['qti-calculator', 'scientific']]) {
  await t.focus('b-materials'); await t.key('Enter'); await page.selectOption('#m-kind', kind); await t.check(kind);
  if (extra) await page.selectOption('#m-ct', extra);
  await page.focus('#m-kind'); await t.key('Enter', 'Add ' + kind);
}
x = await xml();
const order = [...x.matchAll(/<qti-(calculator|rule|protractor|digital-material|physical-material)[ >]/g)].map((m) => m[1]);
t.expect(order.join(',') === 'calculator,rule,protractor,digital-material,physical-material', `materials in the fixed order of the spec, whatever order they were added in (${order.join(',')})`);
t.expect(/<qti-rule-system-si><qti-minimum-length>30<\/qti-minimum-length><qti-minor-increment unit="Millimeter">1<\/qti-minor-increment><qti-major-increment unit="Centimeter">1<\/qti-major-increment>/.test(x) && x.includes('<qti-digital-material mime-type="image/svg+xml" label="Beaufort chart"><qti-file-href>media/beaufort.svg</qti-file-href>'), 'ruler (length in the unit of the large marks, without @unit) and digital material (mime-type and label on the element)');
writeFileSync(path.join(OUTDIR, `${engine}-wind-c.xml`), x);
await t.done();
