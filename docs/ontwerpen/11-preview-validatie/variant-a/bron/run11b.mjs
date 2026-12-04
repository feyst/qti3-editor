// Paths 4–6: Simulate PNP (what the voice reads, the hidden glossary); too few choices under validate-responses;
// an imported 3.0.0 item with 30 problems: F8 through the errors, fix three. Writes the QTI to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
const probs = () => page.evaluate(() => qte.problems());
const live = (s) => page.waitForFunction((x) => document.querySelector('#live').textContent.includes(x), s, { timeout: 3000 }).then(() => true, () => false);
await page.waitForTimeout(200);

// --- path 4 -------------------------------------------------------------------------------------------------------
t.log('path 4');
await t.focus('it-plants.xml'); await t.key('Enter', 'open plants'); await t.key('Control+F2', 'preview');
t.expect(!(await page.$('.gloss')), 'without a PNP the glossary word is plain text');
await t.focus('tb-pnp'); const d = await t.key('Enter', 'Simulate PNP…');
t.expect(await page.$eval('#dlgroot [role=dialog]', (e) => e.getAttribute('aria-modal') === 'true') && d !== 'BODY', 'Simulate PNP opens as a dialog');
t.expect((await page.textContent('#dlgroot')).includes('Sign language video — nothing for this in the item'), 'supports the item has nothing for are marked as such');
await t.axe('Simulate PNP dialog');
await page.focus('#dlgroot [data-k="pp-read"]'); await t.key('Enter', 'preset: reads aloud');
await page.focus('#dlgroot [data-pnp="glossary-on-screen"]'); await t.key('Space', 'glossary on screen');
await page.focus('#dlgroot .btn.primary'); await t.key('Enter', 'OK');
t.expect(await live('Simulating: Read aloud, Glossary on screen'), 'the status says what is simulated');
t.expect((await page.textContent('.scen')).includes('PNP: Read aloud, Glossary on screen'), 'the scenario line names the simulated supports');
const read = await page.textContent('.readlist');
t.expect(read.includes('“CO2” is read as “carbon dioxide”') && read.includes('skipped: “* * *” (not read aloud)'), 'the voice reads: CO₂ as “carbon dioxide”, and skips the decoration');
t.expect(await page.$eval('[data-notread]', (e) => !!e.querySelector('.notread')), 'the part that is not read aloud is marked in the student page');
await t.focus('gl-glossary-photosynthesis'); await t.key('Enter', 'open the glossary');
t.expect((await page.getAttribute('[data-k="gl-glossary-photosynthesis"]', 'aria-expanded')) === 'true' && (await page.textContent('.glossdef')).length > 10, 'the hidden glossary shows its explanation');
await t.axe('PNP simulated');
await t.key('Escape', 'back to editing');
writeFileSync(path.join(OUTDIR, `${engine}-plants.xml`), await xml());

// --- path 5 -------------------------------------------------------------------------------------------------------
t.log('path 5');
await t.focus('it-rivers2.xml'); await t.key('Enter', 'open rivers'); await t.key('Control+F2', 'preview');
await t.focus('sc-more'); await t.key('Enter', 'Scenario…');
await t.axe('scenario dialog');
await page.focus('#dlgroot [data-sk="validateResponses"]'); await t.key('Space', 'check answers first');
await page.focus('#dlgroot .btn.primary'); await t.key('Enter', 'OK');
t.expect((await page.textContent('.scen')).includes('answers checked first'), 'the scenario line says answers are checked first');
await page.focus('[data-k="ch-RESPONSE-A"]'); await t.key('Space', 'Rhine');
await t.focus('pv-submit'); const f5 = await t.key('Enter', 'submit with one choice');
t.expect(f5 === 'pv-invalid' && (await page.textContent('.invalid')) === 'Choose two rivers before you go on.', 'not accepted: the student sees the item’s own message, focus on it');
const side = await page.textContent('#side');
t.expect(side.includes('1 choice, at least 2 needed (min-choices). The attempt does not count.') && side.includes('data-min-selections-message'), 'the receipt says why and where the message comes from');
t.expect((await page.evaluate(() => qte.pv())).attempts.length === 0, 'no attempt was counted');
await t.axe('answer not accepted');
await page.focus('[data-k="ch-RESPONSE-C"]'); await t.key('Space', 'Meuse');
t.expect(!(await page.$('.invalid')), 'changing the answer removes the message');
await t.focus('pv-submit'); await t.key('Enter', 'submit two');
t.expect((await page.evaluate(() => qte.pv())).attempts[0]?.score === '1', 'two choices: accepted, score 1');
await t.key('Escape');
writeFileSync(path.join(OUTDIR, `${engine}-rivers2.xml`), await xml());

// --- path 6 -------------------------------------------------------------------------------------------------------
t.log('path 6');
await t.focus('it-imported.xml'); await t.key('Enter', 'open imported');
let p = await probs();
t.expect(p.filter((x) => x !== 'u:UPGRADE').length === 30 && p.includes('u:UPGRADE'), `30 problems, and the 3.0.0 upgrade as a separate kind (${p.length})`);
t.expect(p.filter((x) => x.startsWith('e:')).length === 16, '16 of them are errors');
t.expect((await page.textContent('.kinds')).includes('Updated to 3.0.1 1'), 'the kinds row lists “Updated to 3.0.1” apart from errors and warnings');
await t.focus('kind-w'); await t.key('Space', 'hide warnings');
t.expect((await page.$$('.plist [data-prob]')).length === 17 - 0 && (await page.getAttribute('[data-k="kind-w"]', 'aria-pressed')) === 'false', 'warnings hidden: errors and the upgrade remain');
const seen = [];
for (let i = 0; i < 3; i++) { const k = await t.key('F8', 'next problem'); seen.push(await page.$eval('.cur h3 .mono', (e) => e.textContent)); t.expect(k === 'cur-card', `F8 ${i + 1}: focus on the problem card (${seen[i]})`); }
t.expect(await page.$eval('.cur', (e) => e.classList.contains('e')) && !!(await page.$('.page .hit')), 'the card is an error and the element is highlighted on the page');
await t.axe('walking the errors');
await t.key('Shift+F8', 'previous'); t.expect(await page.$eval('.cur h3 .mono', (e) => e.textContent) === seen[1], 'Shift+F8 goes back');
// fix 1: the six broken catalog links in one go
await page.focus('[data-prob^="CAT-01"]'); await t.key('Enter', 'open CAT-01');
t.expect((await page.textContent('[data-k="fix-1"]')) === 'Remove all 6 broken links', 'the same problem six times: one fix for all');
await t.focus('fix-1'); await t.key('Enter', 'fix all CAT-01');
p = await probs(); t.expect(!p.includes('e:CAT-01') && await live('6 broken links removed'), 'six CAT-01 errors fixed; the status says how many are left');
// fix 2: declare R9
await page.focus('[data-prob^="BIND-01"]'); await t.key('Enter', 'open BIND-01');
t.expect((await page.textContent('[data-k="fix-0"]')).includes('Declare R9 (a text answer)'), 'BIND-01: “Declare R9 (a text answer)”');
await t.focus('fix-0'); await t.key('Enter', 'declare R9');
p = await probs(); t.expect(!p.includes('e:BIND-01') && !p.includes('e:IDREF-01'), 'declaring R9 also clears IDREF-01');
// fix 3: min/max choices
await page.focus('[data-prob^="MINMAX-01"]'); await t.key('Enter', 'open MINMAX-01');
t.expect((await page.textContent('[data-k="fix-0"]')) === 'Set the minimum to 1', 'MINMAX-01 on a single answer: first fix is “Set the minimum to 1”');
await t.focus('fix-0'); const after = await t.key('Enter', 'set minimum to 1');
p = await probs(); t.expect(!p.includes('e:MINMAX-01') && after === 'cur-card', 'MINMAX-01 fixed; focus moves to the next problem');
t.expect(p.filter((x) => x.startsWith('e:')).length === 7, `errors left: 7 (${p.filter((x) => x.startsWith('e:')).join(' ')})`);
await t.axe('three fixed');
await t.key('Control+z', 'undo'); t.expect((await probs()).includes('e:MINMAX-01'), 'Ctrl+Z brings the last fix back');
await t.focus('it-imported.xml'); await t.key('F8'); await page.focus('[data-prob^="MINMAX-01"]'); await t.key('Enter'); await t.focus('fix-0'); await t.key('Enter', 'fix again');
const x = await xml();
t.expect(x.includes('imsqti_asiv3p0p1_v1p0.xsd') && /<qti-response-declaration (?=[^>]*identifier="R9")(?=[^>]*cardinality="single")(?=[^>]*base-type="string")[^>]*\/>/.test(x) && !x.includes('data-catalog-idref') && /<qti-choice-interaction (?=[^>]*min-choices="1")(?=[^>]*max-choices="1")(?=[^>]*response-identifier="R1")/.test(x), 'QTI: written as 3.0.1, R9 declared, no broken links, min-choices 1');
await t.key('Control+s', 'save');
t.expect(await live('Saved and checked: 7 errors left; the item cannot be exported for delivery'), 'saving is allowed with errors; export is not (ADR 0013)');
writeFileSync(path.join(OUTDIR, `${engine}-imported.xml`), x);
await t.done();
