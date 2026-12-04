// Paths 1–3, keyboard only: 8 items in 2 sections (linear, one part); section B "choose 3 of 5, shuffled";
// 30 minutes for the test and 2 attempts in section A. Writes the QTI to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
const rowKey = (label) => page.$$eval('tr[data-row]', (rs, l) => rs.find((r) => r.getAttribute('aria-label').startsWith(l))?.dataset.k, label);
await page.waitForTimeout(200);
await t.axe('start');

// --- path 1 -------------------------------------------------------------------------------------------------------
t.log('path 1');
t.expect((await page.evaluate(() => qte.problems())).includes('error:TEST-08'), 'the new test starts with an empty section A: TEST-08 in the problems (allowed in the model, not in the output)');
await t.focus(await rowKey('Section Section A'));
await t.focus('pkg-list');
for (let i = 0; i < 2; i++) { await t.key('Space', 'choose'); await t.key('ArrowDown'); }
await t.key('Space', 'choose the 3rd');
t.expect((await page.textContent('#pkghelp')).includes('Section A'), 'the package says where Enter adds: Section A');
await t.key('Enter', 'add 3 items to section A');
t.expect((await page.evaluate(() => qte.problems())).every((p) => p !== 'error:TEST-08'), 'with items in it, the TEST-08 error is gone');
await t.focus(await rowKey('Section Section A')); await t.key('Insert', 'add section B');
t.expect(await page.waitForFunction(() => document.querySelector('#live').textContent.includes('Section added'), null, { timeout: 2000 }).then(() => true, () => false), 'Insert adds a section after the current one');
await t.focus('pkg-list'); for (let i = 0; i < 2; i++) await t.key('ArrowDown');
for (let i = 0; i < 5; i++) { await t.key('ArrowDown'); await t.key('Space'); }
await t.key('Enter', 'add 5 items to section B');
let x = await xml();
t.expect((x.match(/<qti-assessment-item-ref /g) || []).length === 8 && /<qti-assessment-section identifier="A" title="Section A" visible="true">(\s*<qti-assessment-item-ref [^>]*\/>){3}\s*<\/qti-assessment-section>\s*<qti-assessment-section identifier="B" title="Section B" visible="true">(\s*<qti-assessment-item-ref [^>]*\/>){5}/.test(x), 'QTI: one linear part, section A with 3 item-refs, section B with 5');
t.expect(x.includes('<qti-assessment-item-ref identifier="item-01" href="items/item-01.xml"/>'), 'the item-ref gets the item’s own identifier (ADR 0015)');
await t.axe('outline with two sections');

// --- path 2 -------------------------------------------------------------------------------------------------------
t.log('path 2');
await t.focus(await rowKey('Section Section B')); await t.key('Enter', 'properties of section B');
await t.focus('p-select'); await t.type('3'); await t.key('Tab', 'choose 3');
await t.focus('p-shuffle'); await t.key('Space', 'shuffle');
x = await xml();
t.expect(/<qti-assessment-section identifier="B"[^>]*>\s*<qti-selection select="3"\/>\s*<qti-ordering shuffle="true"\/>/.test(x), 'QTI: qti-selection select="3" and qti-ordering shuffle="true", in XSD order before the items');
const sb = await page.$eval(`[data-k="${await rowKey('Section Section B')}"]`, (r) => r.textContent);
t.expect(sb.includes('choose 3 of 5, shuffled'), 'the outline row says “choose 3 of 5, shuffled”');

// --- path 3 -------------------------------------------------------------------------------------------------------
t.log('path 3');
await t.focus(await rowKey('Test Mixed practice')); await t.key('Enter');
await t.focus('p-max'); await t.type('30'); await t.key('Tab', '30 minutes for the test');
await t.focus(await rowKey('Section Section A')); await t.key('Enter');
const inh = await page.$eval('[data-k="sc-max-attempts"] option', (o) => o.textContent);
t.expect(inh.startsWith('Same as above: 1 (default)'), `the field shows what comes from above and from where (${inh})`);
await page.selectOption('[data-k="sc-max-attempts"]', '2'); await t.check('2 attempts');
x = await xml();
t.expect(/<qti-time-limits max-time="1800"\/>\s*<qti-test-part/.test(x) && /<qti-assessment-section identifier="A"[^>]*>\s*<qti-item-session-control max-attempts="2"\/>/.test(x), 'QTI: test time limit 1800 s, and max-attempts 2 on section A');
const a1 = await page.$$eval('tr[data-row]', (rs) => rs.filter((r) => r.getAttribute('aria-label').startsWith('Item')).map((r) => r.getAttribute('aria-label')));
t.expect(a1[0].includes('Attempts 2 from section Section A') && a1[4].includes('Attempts 1 default'), 'inheritance visible: items in A show “2, from section A”, items in B “1, default”');
await t.axe('properties with inheritance');
t.expect((await page.evaluate(() => qte.problems())).length === 0, 'no problems');
writeFileSync(path.join(OUTDIR, `${engine}-test-a.xml`), await xml());
await t.done();
