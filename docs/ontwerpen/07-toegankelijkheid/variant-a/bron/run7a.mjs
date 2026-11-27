// Paths 1–3, keyboard only: a sign-language video for paragraph 1, "evaporation" in the glossary (and a translation),
// the pronunciation of "km/h" with Listen and the Read aloud transcript. Writes the QTI to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const xml = () => page.evaluate(() => qte.xml());
await page.waitForTimeout(200);
await t.axe('start');

// --- path 1 ---------------------------------------------------------------------------------------------------------
t.log('path 1');
await t.focus('blk-1'); await t.key('Alt+F2', 'Alternatives of paragraph 1');
t.expect((await page.textContent('#dlgtitle')) === 'Alternatives for Paragraph 1', 'Alt+F2 opens the alternatives of the block with the focus');
t.expect((await page.$eval('#alt-list [aria-selected="true"]', (e) => e.textContent)).startsWith('Sign language video'), 'the list starts at “Sign language video” in plain words');
await t.axe('alternatives dialog');
await t.key('Tab', 'to the file'); await page.selectOption('#alt-file', 'media/sign-p1.webm'); await t.check('file');
await page.focus('#alt-text'); await t.type('Paragraph 1 in sign language.');
await page.focus('#alt-file'); await t.key('Enter', 'OK');
let x = await xml();
t.expect(x.includes('<p id="p1" data-catalog-idref="cat-p1">') && /<qti-catalog id="cat-p1"><qti-card support="sign-language"><qti-html-content><p>Paragraph 1 in sign language.<\/p><\/qti-html-content><qti-file-href mime-type="video\/webm">media\/sign-p1.webm<\/qti-file-href><\/qti-card><\/qti-catalog>/.test(x), 'QTI: data-catalog-idref on the paragraph, a catalog with a sign-language card (file + caption)');
const bal = await page.$$eval('#balloons .balloon', (b) => b.map((x) => x.textContent));
t.expect(bal.some((b) => b.includes('Paragraph 1') && b.includes('Sign language video')), 'a balloon in the margin: Paragraph 1 · Sign language video');
await t.axe('balloon in the margin');

// --- path 2 ---------------------------------------------------------------------------------------------------------
t.log('path 2');
await t.focus('blk-3'); await t.key('Control+f', 'Find'); await t.type('evaporation'); await t.key('Enter', 'find and select');
t.expect((await page.evaluate(() => document.getSelection().toString())) === 'evaporation', 'Ctrl+F selects the word on the page');
await t.focus('tb-alt'); await t.key('ArrowRight', 'toolbar: Glossary…'); await t.key('Enter');
t.expect((await page.$eval('#g-term', (e) => e.value)) === 'evaporation', 'the glossary dialog takes the selected word');
await page.focus('#g-def'); await t.type('Water turning into water vapour.');
await page.focus('#g-term'); await t.key('Enter', 'Add to glossary');
x = await xml();
t.expect(x.includes('<span data-catalog-idref="glossary-evaporation">evaporation</span>') && x.includes('<qti-catalog id="glossary-evaporation"><qti-card support="glossary-on-screen"><qti-html-content><p>Water turning into water vapour.</p>'), 'QTI: the word points to one glossary catalog with a glossary-on-screen card');
await t.focus('tb-alt'); await t.key('ArrowRight'); await t.key('ArrowRight', 'Translate word…'); await t.key('Enter');
await page.fill('#t-term', 'evaporation'); await page.focus('[data-tt="0"]'); await t.type('verdamping');
await page.focus('#t-add'); await t.key('Enter', 'add a language'); await t.type('Verdunstung');
await page.focus('#t-term'); await t.key('Enter', 'OK');
x = await xml();
t.expect(/<qti-card support="keyword-translation"><qti-card-entry xml:lang="nl" default="true"><qti-html-content>verdamping<\/qti-html-content><\/qti-card-entry><qti-card-entry xml:lang="de"><qti-html-content>Verdunstung<\/qti-html-content>/.test(x), 'QTI: a keyword-translation card with an entry per language (xml:lang, one default)');
t.expect((await page.$$eval('#balloons .balloon', (b) => b.map((x) => x.textContent))).some((b) => b.includes('Glossary meaning') && b.includes('Word translation')), 'the glossary balloon shows both');

// --- path 3 ---------------------------------------------------------------------------------------------------------
t.log('path 3');
await t.focus('blk-1'); await t.key('Control+f'); await t.type('km/h'); await t.key('Enter', 'find km/h');
await t.focus('tb-pron'); await t.key('Enter', 'Pronunciation…');
t.expect((await page.textContent('#dlgtitle')) === 'Pronunciation of “km/h”', 'the pronunciation dialog is about the selected text');
await t.key('Tab', 'to “say instead”'); await t.type('kilometres per hour');
t.expect((await page.textContent('#p-out')).includes('Will be read as: “kilometres per hour”'), 'the dialog says how it will be read');
await page.focus('#p-listen'); await t.key('Enter', 'Listen');
t.expect((await page.textContent('#live')).includes('Listening: kilometres per hour'), 'Listen speaks it (and says what it speaks)');
await t.axe('pronunciation dialog');
await page.focus('#p-alias'); await t.key('Enter', 'OK');
x = await xml();
t.expect(x.includes('<span data-ssml="{&quot;sub&quot;:{&quot;alias&quot;:&quot;kilometres per hour&quot;}}">km/h</span>'), 'QTI: data-ssml with sub/alias on a span around km/h (one serialisation: &quot;)');
await t.key('Control+Alt+Space', 'Read aloud');
const script = await page.$$eval('.script li', (l) => l.map((x) => x.textContent));
t.expect(script.some((s) => s.includes('kilometres per hour')) && script.some((s) => s.includes('Royal Netherlands Meteorological Institute')), 'the Read aloud transcript uses the pronunciation (and the SSML sub that was in the file)');
await t.axe('read aloud pane');
writeFileSync(path.join(OUTDIR, `${engine}-wind-a.xml`), await xml());
await t.done();
