import { pw, AxeBuilder, serve, OUTDIR } from './lib.mjs';
const srv = await serve();
// Keyboard only: no page.click, no page.focus, no programmatic selection. F6, Tab, arrows, Enter, Esc.
const engine = process.argv[2] || 'chromium';
const browser = await pw[engine].launch();
const ctx = await browser.newContext({ viewport: { width: 1300, height: 1000 } });
const page = await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.goto(srv.url);
await page.waitForTimeout(300);
const log = []; let body = 0;
process.on('exit', () => { if (!globalThis.__p) console.log(log.join('\n')); });
const press = async (k, n = 1) => { for (let i = 0; i < n; i++) await page.keyboard.press(k); await page.waitForTimeout(40); };
const type = (t) => page.keyboard.type(t, { delay: 5 });
const W = 'Control'; // Playwright WebKit on Linux uses Linux key bindings
async function step(n) { await page.waitForTimeout(120); const s = await page.evaluate(() => { const a = document.activeElement; return { f: a === document.body ? 'BODY' : a.tagName.toLowerCase() + ' ' + (a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 60), live: document.querySelector('#live').textContent }; }); if (s.f === 'BODY') body++; log.push(`[${n}] ${s.f} | "${s.live}"`); return s; }
async function tabTo(pred, max = 40, back = false) { for (let i = 0; i < max; i++) { if (await page.evaluate(pred)) return true; await press(back ? 'Shift+Tab' : 'Tab'); } return false; }

await step('start (empty paragraph b3)');
// dropdown
await type('Leaves turn sunlight into food.'); await press('Home'); await press(W + '+ArrowRight', 2); await press(W + '+Shift+ArrowRight');
await step('selected "sunlight"');
await press('Shift+F6'); await step('Shift+F6 -> toolbar context group'); await press('ArrowRight'); await step('Make dropdown?'); await press('Enter'); await step('dropdown made');
await type('water'); await press('Enter'); await type('soil'); await press('Escape'); await step('popover closed -> chip');
await press('Shift+Tab'); await press('End'); await press('Enter'); await step('new paragraph after Enter');
// answer box
await type('The green pigment is chlorophyll'); await press(W + '+Shift+ArrowLeft'); await press('Shift+F6'); await press('ArrowRight', 2); await step('Make answer box?'); await press('Enter'); await step('answer box made');
await tabTo(() => /Another accepted/.test(document.activeElement.textContent)); await press('Enter'); await type('chlorofyl'); await press('Escape'); await step('answer box done');
// hottext
await press('Shift+Tab'); await press('End'); await press('Enter');
await type('Plants need light and water to grow'); await press('Home'); await press(W + '+ArrowRight', 2); await press(W + '+Shift+ArrowRight');
await press('Shift+F6'); await press('ArrowRight', 3); await step('Make selectable?'); await press('Enter'); await step('hottext made');
await press('Enter'); await step('light marked correct');
await press('Shift+Tab'); await press('Home'); await press(W + '+ArrowRight', 4); await press(W + '+Shift+ArrowRight'); await press('Shift+F6'); await step('Shift+F6 in hottext text'); await press('Enter'); await step('water selectable');
// choice with an author-set maximum: the fourth correct answer is refused
await press('Escape'); await step('hottext object selected');
await press('Shift+F6'); for (let i = 0; i < 12 && !(await page.evaluate(() => /Insert question/.test(document.activeElement.textContent))); i++) await press('ArrowLeft');
await press('Enter'); await press('Enter'); await step('multiple choice inserted');
await type('Which need light?'); await press('Enter'); await type('Bean'); await press('Enter'); await type('Sunflower'); await press('Enter'); await type('Moss'); await press('Enter'); await type('Mushroom');
await press('Shift+Tab', 3); await step('answer A'); await press('Control+Enter'); await press('Tab'); await press('Control+Enter'); await step('offer'); await press('Enter'); await step('up to 2');
await press('F6'); await step('Properties');
await tabTo(() => document.activeElement.id === 'f-max'); await press('Control+a'); await type('3'); await step('at most 3 (author)');
await press('Shift+F6'); await step('back to page (answer B)'); await press('Tab'); await step('answer C'); await press('Control+Enter'); await step('C correct');
await press('Tab'); await press('Control+Enter'); const ref = await step('D refused');
const nCorrect = await page.evaluate(() => (Object.values(window.__qe.M().objs).find((o) => o.type === 'choice') || {correct:['?']}).correct.length);
log.push('REFUSED: ' + /Not marked/.test(ref.live) + ', correct stays ' + nCorrect);
// try it from the keyboard
await press('Escape'); await press('Control+Shift+F2'); await step('try'); await tabTo(() => /Fill in/.test(document.activeElement.textContent)); await press('Enter'); await step('fill');
log.push('TRY: ' + await page.evaluate(() => document.querySelector('.obj.try .tryres').textContent));
await press('Escape'); await step('back');
const xml = await page.evaluate(() => window.__qe.xml());
log.push('XML has dropdown/answer box/hottext/choice: ' + ['qti-inline-choice-interaction', 'qti-text-entry-interaction', 'qti-hottext-interaction', 'max-choices="3"'].map((x) => xml.includes(x)).join(','));
globalThis.__p = 1; console.log(log.join('\n'));
console.log(`BODY: ${body} · errors: ${errors.length} ${errors.join(' | ')}`);
await browser.close(); srv.close();
