// Scale (brief 6): the year test of 60 items in 6 sections stays readable; plus the "More at this level" sketch of the
// options that have no own path (rubric blocks, CAT, section files …). Keyboard only. Writes the QTI to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const rows = () => page.$$eval('tr[data-row]', (rs) => rs.map((r) => r.getAttribute('aria-label')));
await page.waitForTimeout(200);

t.log('scale');
await t.focus('menu-0'); await t.key('Enter', 'File');
const open60 = await page.$$eval('#menubar .mi', (b) => b.findIndex((x) => x.textContent.startsWith('Open year-test')));
for (let i = 0; i < open60; i++) await t.key('ArrowDown');
await t.key('Enter', 'open the year test');
let r = await rows();
t.expect(r[0].startsWith('Test Year test (60 items). 60 items'), `the year test is open: ${r[0]}`);
await page.selectOption('[data-k="tb-level"]', 'sections'); await t.check('show parts and sections');
r = await rows();
t.expect(r.length <= 9 && r.filter((x) => x.startsWith('Section')).length === 6, `“parts and sections” fits on one screen: ${r.length} rows, 6 sections`);
await t.axe('year test, sections only');
await page.selectOption('[data-k="tb-level"]', 'all'); await t.check('show everything');
r = await rows();
t.expect(r.filter((x) => x.startsWith('Item')).length === 60, `everything: 60 item rows (${r.length} rows)`);
await t.axe('year test, everything');
t.expect((await page.evaluate(() => qte.problems())).every((p) => !p.startsWith('error')), 'the year test has no errors');

t.log('more at this level');
const sk = await page.$$eval('tr[data-row]', (rs) => rs.find((x) => x.getAttribute('aria-label').startsWith('Section'))?.dataset.k);
await t.focus(sk); await t.key('Enter', 'properties of the first section');
await t.focus('p-more'); await t.key('Enter', 'open “More at this level”');
const more = await page.textContent('details.more');
t.expect(['qti-rubric-block', 'qti-adaptive-selection', 'qti-assessment-section-ref', 'xi:include'].every((x) => more.includes(x)), 'a section names where instructions, CAT, section files and includes live');
await t.axe('more at this level');
// --- dragging (the mouse route; the keyboard route is in run8a) ---
t.log('drag');
await page.keyboard.press('Escape');
await page.selectOption('[data-k="tb-level"]', 'items'); await t.check('show items');
const secRow = async (title) => page.$$eval('tr[data-row]', (rs, tt) => rs.find((x) => x.getAttribute('aria-label').startsWith('Section ' + tt))?.dataset.k, title);
const before = (await page.evaluate(() => qte.xml())).match(/<qti-assessment-item-ref /g).length;
await page.dragAndDrop('[data-pk="items/item-60.xml"]', `[data-k="${await secRow('Fractions')}"]`);
await page.waitForTimeout(150);
let x = await page.evaluate(() => qte.xml());
t.expect(x.match(/<qti-assessment-item-ref /g).length === before + 1 && /<qti-assessment-section identifier="S1"[\s\S]*?item-60-2[\s\S]*?<\/qti-assessment-section>/.test(x.split('identifier="S2"')[0]), 'dragging item-60 from the package onto section Fractions adds it there, with an own identifier because it is already in the test (ADR 0015)');
const it = await page.$$eval('tr[data-row]', (rs) => rs.find((r) => r.getAttribute('aria-label').startsWith('Item') && r.getAttribute('aria-label').includes('(item-55)'))?.dataset.k);
await page.$eval(`[data-k="${await secRow('Percentages')}"]`, (r) => r.scrollIntoView({ block: 'center' }));
// by hand, in small steps: Playwright's dragAndDrop starts the drag where the pointer first moves to, not where it pressed
const box = async (k) => (await page.$(`[data-k="${k}"]`)).boundingBox();
const from = await box(it); const to = await box(await secRow('Percentages'));
if (engine === 'webkit') await page.dragAndDrop(`[data-k="${it}"]`, `[data-k="${await secRow('Percentages')}"]`); // WebKit: only Playwright's own drag reaches the HTML5 events
else {
  await page.mouse.move(from.x + 60, from.y + from.height / 2); await page.mouse.down();
  await page.mouse.move(from.x + 64, from.y + from.height / 2 + 6, { steps: 4 });
  await page.mouse.move(to.x + 60, to.y + to.height / 2, { steps: 10 }); await page.mouse.up();
}
await page.waitForTimeout(150);
await page.waitForTimeout(150);
x = await page.evaluate(() => qte.xml());
const s2 = x.split('identifier="S2"')[1].split('</qti-assessment-section>')[0];
t.expect(s2.includes('identifier="item-55"') && !x.split('identifier="S2"')[0].includes('identifier="item-55"'), 'dragging item-55 onto section Percentages moves it there');
t.expect(await t.check('after the drag') !== 'BODY', 'focus stays on a row after the drag');
await t.axe('after dragging');
writeFileSync(path.join(OUTDIR, `${engine}-test-c.xml`), await page.evaluate(() => qte.xml()));
await t.done();
