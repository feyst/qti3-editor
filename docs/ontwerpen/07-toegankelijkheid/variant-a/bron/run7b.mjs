// Paths 4–6, keyboard only: the accessibility check (decorative picture, formula not read aloud), a basic calculator,
// and "Preview as a student" with sign language + text-to-speech. Writes the QTI to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
await page.waitForTimeout(200);

// set up path 1 and 3 quickly through the UI, so the preview has something to show
await t.focus('blk-1'); await t.key('Alt+F2'); await t.key('Tab'); await page.selectOption('#alt-file', 'media/sign-p1.webm'); await t.key('Enter', 'video for paragraph 1');
await t.key('Control+f'); await t.type('km/h'); await t.key('Enter'); await t.focus('tb-pron'); await t.key('Enter'); await t.key('Tab'); await t.type('kilometres per hour'); await t.key('Enter', 'pronunciation');

// --- path 4 ---------------------------------------------------------------------------------------------------------
t.log('path 4');
t.expect((await page.textContent('#status')).includes('Investigate'), 'the status bar says “Accessibility: Investigate”, as in Word');
await t.focus('st-check'); await t.key('Enter', 'open the accessibility check');
const pane = await page.textContent('#side');
t.expect(pane.includes('Picture not described yet') && pane.includes('ALT-01') && pane.includes('Formula: read-aloud will guess'), 'the check lists the error (ALT-01) and the tip about the formula, each with actions');
await t.axe('accessibility check');
await t.focus('fix-error-0-deco'); await t.key('Enter', 'Mark as decorative');
let x = await xml();
t.expect(x.includes('<img src="media/wave.svg" alt="" width="480" height="40"/>'), 'QTI: alt="" and no data-qte-needs-description (decorative)');
t.expect(!(await page.textContent('#side')).includes('Picture not described yet'), 'the error is gone from the check');
await t.focus('fix-tip-0-noread-f'); await t.key('Enter', 'formula: do not read aloud');
x = await xml();
t.expect(x.includes('<span id="f1" data-qti-suppress-tts="computer-read-aloud"><math'), 'QTI: data-qti-suppress-tts="computer-read-aloud" on the span around the formula (MathML has no data-*)');
t.expect((await page.evaluate(() => qte.speech('[id="p3"]'))).includes('[not read aloud (computer-read-aloud)]'), 'read-aloud now skips the formula; it stays on screen');
await t.key('F8', 'next problem');
t.expect((await page.textContent('#live')).startsWith('Tip 1 of'), 'F8 goes to the next problem and says it');

// --- path 5 ---------------------------------------------------------------------------------------------------------
t.log('path 5');
await t.focus('b-materials'); await t.key('Enter', 'Materials…');
t.expect((await page.$eval('#m-kind', (e) => e.value)) === 'qti-calculator' && (await page.$eval('#m-ct', (e) => e.value)) === 'basic', 'the dialog starts with a basic calculator');
await t.axe('materials dialog');
await t.key('Enter', 'Add');
x = await xml();
t.expect(/<qti-companion-materials-info><qti-calculator><qti-calculator-type>basic<\/qti-calculator-type><qti-description>A basic calculator<\/qti-description><\/qti-calculator><\/qti-companion-materials-info>\s*<qti-item-body>/.test(x), 'QTI: companion materials with a basic calculator, before the item body');
t.expect((await page.textContent('.mat')).includes('Calculator (basic)'), 'the item shows “Students may use: Calculator (basic)”');

// --- path 6 ---------------------------------------------------------------------------------------------------------
t.log('path 6');
await t.focus('tb-alt'); await t.key('End', 'toolbar end'); await t.key('Enter', 'Preview as a student');
t.expect(await t.check('preview') === 'pf-preset', 'the profile pane opens with the focus on “Profile”');
await page.selectOption('#pf-preset', 'sign+tts'); await t.check('preset');
const ch = await page.$$eval('#changes li', (l) => l.map((x) => x.textContent));
t.log('  ' + JSON.stringify(ch));
t.expect(ch.some((c) => c.startsWith('Sign language video for Paragraph 1')) && ch.some((c) => c.includes('skips') && c.includes('Formula')) && ch.some((c) => c.includes('“km/h” is read as “kilometres per hour”')), 'what changes: the video, the formula skipped, km/h said as “kilometres per hour”');
t.expect((await page.textContent('#live')).includes('Sign language + text-to-speech'), 'the change of profile is announced (one status region)');
const pv = await page.$eval('#docbody', (d) => ({ video: !!d.querySelector('video[src="media/sign-p1.webm"]'), reads: d.querySelectorAll('[data-pvread]').length, marks: d.querySelectorAll('[data-ssml], .blk').length }));
t.expect(pv.video && pv.reads > 0 && pv.marks === 0, 'the student view: the video under paragraph 1, a Read aloud button per block, no editor marks');
await t.axe('student preview');
await t.focus('pvread-1'); await t.key('Enter', 'read paragraph 1 aloud');
t.expect((await page.evaluate(() => qte.S.spoke)).includes('in kilometres per hour and'), 'read-aloud says “kilometres per hour”');
await page.selectOption('#pf-preset', 'glossary'); await t.check('glossary profile');
t.expect((await page.$$('#docbody .pv-term')).length === 0, 'without glossary entries there is nothing to click (the glossary comes from path 2)');
await t.key('Escape', 'back to editing');
t.expect(!(await page.evaluate(() => qte.S.preview)), 'Esc goes back to editing');
writeFileSync(path.join(OUTDIR, `${engine}-wind-b.xml`), await xml());
await t.done();
