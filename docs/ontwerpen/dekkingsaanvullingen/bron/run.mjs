// The four keyboard paths. Writes each changed item to OUTDIR (and, in Chromium, to ../xml/ as the reference XML).
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR, here } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine, { width: 1400, height: 1000 }); const { page } = t;
const xml = (k) => page.evaluate((x) => qte.xml(x), k);
const live = (s) => page.waitForFunction((x) => document.querySelector('#live').textContent.includes(x), s, { timeout: 3000 }).then(() => true, () => false);
const out = async (k, name) => { const x = await xml(k); writeFileSync(path.join(OUTDIR, `${engine}-${name}.xml`), x); if (engine === 'chromium') { mkdirSync(path.join(here, '../xml'), { recursive: true }); writeFileSync(path.join(here, '../xml', `${name}.xml`), x); } return x; };
await page.waitForTimeout(200);
await t.axe('start');

// --- 1 · embedded object ----------------------------------------------------------------------------------------------
t.log('1 · embedded object');
await t.focus('f1-xml'); await t.key('F10', 'menu');
await t.key('Enter', 'open Insert'); for (let i = 0; i < 3; i++) await t.key('ArrowDown');
t.expect((await t.key('ArrowRight', 'More')) === 'ms1-0', 'Insert › More opens its submenu');
await t.axe('Insert › More');
await t.key('ArrowDown'); await t.key('ArrowDown'); const f = await t.key('Enter', 'Embedded object (old)…');
t.expect(f === 'd-data' && (await page.textContent('#dlgtitle')) === 'Embedded object (old)', 'the dialog opens on File');
t.expect(await page.inputValue('[data-k="d-type"]') === 'application/vnd.geogebra.file', 'the type comes from the file');
await page.focus('[data-k="d-padd"]'); await t.key('Enter', 'add parameter');
await t.type('showToolBar'); await t.key('Tab'); await t.type('false');
await page.focus('[data-k="d-padd"]'); await t.key('Enter', 'add parameter 2');
await t.type('settings'); await t.key('Tab'); await t.type('media/circle-settings.xml'); await t.key('Tab');
await page.selectOption('[data-k="d-pk-1"]', 'REF'); await t.check('kind: file');
t.expect(!(await page.$eval('[data-k="d-pt-1"]', (e) => e.disabled)), 'a file parameter gets a Type field');
await page.focus('[data-k="d-pt-1"]'); await t.type('application/xml');
await page.focus('[data-k="d-padd"]'); await t.key('Enter', 'add an empty parameter');
await page.focus('#dlgroot .btn.primary'); await t.key('Enter', 'insert with an empty name');
t.expect(await live('Not inserted: Every parameter needs a name') && (await t.check('stay')) === 'd-pn-2', 'a parameter without a name is refused; focus on it');
await t.axe('object dialog with an error');
await page.focus('[data-k="d-pr-2"]'); await t.key('Enter', 'remove it');
await page.focus('#dlgroot .btn.primary'); const k1 = await t.key('Enter', 'insert');
t.expect(k1 === 'f1-obj' && await live('Embedded object inserted with 2 parameters'), 'inserted; focus on the object, properties open');
let x = await out('f1', 'object');
t.expect(/<p><object data="media\/circle.ggb" type="application\/vnd.geogebra.file" width="400" height="300"><param name="showToolBar" value="false" valuetype="DATA"\/><param name="settings" value="media\/circle-settings.xml" valuetype="REF" type="application\/xml"\/><p>Open circle.ggb in GeoGebra to see the figure.<\/p><\/object><\/p>/.test(x), 'QTI: object (inline, so in its own paragraph) with two params (DATA and REF with type) and the fallback text');
await page.focus('[data-k="p-pv-0"]'); await page.fill('[data-k="p-pv-0"]', 'true'); await t.key('Tab', 'change in Properties');
t.expect((await xml('f1')).includes('<param name="showToolBar" value="true" valuetype="DATA"/>'), 'Properties edits the same parameters');
await t.axe('object selected');
x = await out('f1', 'object');

// --- 2 · custom operator -----------------------------------------------------------------------------------------------
t.log('2 · custom operator');
await t.focus('f2-fx'); await t.key('Shift+F3', 'Insert function');
await page.focus('#if-g'); await page.keyboard.press('End'); await t.check('group G');
t.expect((await page.textContent('#if-info')).includes('qti-custom-operator'), 'G. Extension shows Custom operator with its QTI name');
await t.axe('Insert function, Extension');
await page.focus('#dlgroot .btn.primary'); const k2 = await t.key('Enter', 'OK');
t.expect(k2 === 'ca-cls' && (await page.textContent('#dlgtitle')).includes('Custom operator'), 'Function arguments opens on Class');
await t.type('fuzzy match');
await page.focus('[data-k="ca-def"]'); await t.type('https://example.org/operators/fuzzy-match');
await page.focus('[data-k="ca-xadd"]'); await t.key('Enter', 'add extra setting'); await t.type('threshold'); await t.key('Tab'); await t.type('0.8');
await page.focus('#dlgroot .btn.primary'); await t.key('Enter', 'OK with a bad class');
t.expect(await live('Not applied: Start with a letter') && (await t.check('stay')) === 'ca-cls', 'a class with a space is refused; focus on Class');
await page.fill('[data-k="ca-cls"]', 'fuzzyMatch'); await page.focus('#dlgroot .btn.primary'); const k3 = await t.key('Enter', 'OK');
t.expect(k3 === 'f2-fx' && (await page.inputValue('#f2-fx')).startsWith('CUSTOM(RESPONSE, CORRECT(RESPONSE), class: fuzzyMatch, definition: "https://example.org/operators/fuzzy-match")'), 'the formula bar shows CUSTOM(…)');
t.expect((await page.textContent('#f2')).includes('(+1 extra setting)') && (await page.textContent('#f2')).includes('PREV-03'), 'the row counts the extra setting; the note says the preview cannot run it');
x = await out('f2', 'custom-operator');
const co = /<qti-custom-operator [^>]*>/.exec(x)?.[0] || '';
t.expect(co.includes('class="fuzzyMatch"') && co.includes('definition="https://example.org/operators/fuzzy-match"') && co.includes('xmlns:ext="https://example.org/ns/fuzzy"') && co.includes('ext:threshold="0.8"') && x.includes('ext:threshold="0.8"><qti-variable identifier="RESPONSE"/><qti-correct identifier="RESPONSE"/></qti-custom-operator>'), 'QTI: qti-custom-operator with class, definition, an extension attribute and two arguments');
await page.fill('#f2-fx', 'CUSTOM(RESPONSE, CORRECT(RESPONSE), "nl", class: fuzzyMatch, definition: "https://example.org/operators/fuzzy-match")'); await t.key('Enter', 'type in the formula bar');
x = await xml('f2');
t.expect(x.includes('ext:threshold="0.8"') && x.includes('<qti-base-value base-type="string">nl</qti-base-value></qti-custom-operator>'), 'typing in the formula bar keeps the extra setting and adds a third value');
await t.axe('custom operator in Rules');
x = await out('f2', 'custom-operator');

// --- 4 · template file location ------------------------------------------------------------------------------------------
t.log('4 · template file location');
await t.focus('f4-more'); const k4 = await t.key('Enter', 'More');
t.expect(k4 === 'f4-loc' && (await page.getAttribute('[data-k="f4-more"]', 'aria-expanded')) === 'true', 'More opens on Template file location');
await page.selectOption('[data-k="f4-loc"]', 'other'); await t.check('another address');
await page.focus('[data-k="f4-other"]'); await t.type('my templates/mc.xml'); await t.key('Tab', 'leave the field');
t.expect(await live('Not applied: An address has no spaces'), 'an address with a space is refused');
await t.axe('template location with an error');
await page.focus('[data-k="f4-loc"]'); await page.selectOption('[data-k="f4-loc"]', 'local'); await t.check('local copy');
t.expect(await live('a copy of the template is in the package') && (await page.textContent('.pkgmini')).includes('rptemplates/match_correct.xmlRP template'), 'the copy is added to the package as a response processing template');
x = await out('f4', 'template-location');
t.expect(/<qti-response-processing template="https:\/\/purl.imsglobal.org\/spec\/qti\/v3p0\/rptemplates\/match_correct.xml" template-location="rptemplates\/match_correct.xml"\/>/.test(x), 'QTI: template and template-location');
await t.axe('template location set');

// --- 5 · loop on the media file ------------------------------------------------------------------------------------------
t.log('5 · loop on the media file');
await t.focus('f5-fileloop'); await t.key('Space', 'loop the file');
t.expect(await live('players that follow the question ignore the file’s loop') && (await page.textContent('#f5-note')).includes('Players that follow the question ignore the file’s own loop'), 'the file loops while the question stops: the message says players may ignore it');
t.expect(/<audio src="media\/fragment.mp3" controls="controls" loop="loop"\/>/.test(await xml('f5')), 'QTI: loop="loop" on the audio element');
await t.axe('media loop conflict');
await out('f5', 'media-loop-conflict');
await t.focus('f5-fix'); const k5 = await t.key('Enter', 'let the question start again');
t.expect(k5 === 'f5-ialoop' && (await page.textContent('#f5-note')).includes('Same as the question') && (await page.textContent('#f5-note')).includes('still at most 2 plays'), 'one click makes the question loop too; the note now says they agree');
x = await out('f5', 'media-loop');
t.expect(/<qti-media-interaction response-identifier="RESPONSE" autostart="false" max-plays="2" loop="true">/.test(x), 'QTI: loop="true" on the interaction as well');
await t.done();
