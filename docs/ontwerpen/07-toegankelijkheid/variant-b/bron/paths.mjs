// Walks the six paths of brief 7 through the real UI, by keyboard where it matters, in Chromium or WebKit.
// Usage: node paths.mjs chromium|webkit   (XML + screenshots to $OUT, default <tmpdir>/qti3-7-variant-b)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import os from 'os';
import fs from 'fs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const { chromium, webkit } = await import(pathToFileURL(path.join(ROOT, 'node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const D = (process.env.OUT || path.join(os.tmpdir(), 'qti3-7-variant-b')) + '/'; fs.mkdirSync(D, { recursive: true });
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const eng = process.argv[2] || 'chromium';
const b = await (eng === 'webkit' ? webkit : chromium).launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(URL);
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const st = (fn, a) => p.evaluate(fn, a);
const xml = () => st(() => itemXML());
const live = () => st(() => document.querySelector('#sb-msg').textContent);
const checks = () => st(() => a11yCheck(S.item).map((x) => x.rule));
const focused = () => st(() => (document.activeElement === document.body ? 'BODY' : document.activeElement.id || document.activeElement.dataset.key || document.activeElement.dataset.img || document.activeElement.dataset.math || document.activeElement.className));
const focusOk = async (s) => { const t = await focused(); ok(t !== 'BODY', `focus is not lost after: ${s} (${t})`); };
// put the caret in a text with the keyboard: Home, then → n times, then Shift+→ / Shift+← len times
async function caret(key, n, len = 0, fromEnd = false) {
  await p.locator(`[data-key="${key}"]`).focus();
  await p.keyboard.press(fromEnd ? 'End' : 'Home');
  for (let i = 0; i < n; i++) await p.keyboard.press(fromEnd ? 'ArrowLeft' : 'ArrowRight');
  for (let i = 0; i < len; i++) await p.keyboard.press(fromEnd ? 'Shift+ArrowLeft' : 'Shift+ArrowRight');
}
const menu = async (label) => { const items = await p.locator('#menuhost [role="menuitem"]').allTextContents(); const k = items.findIndex((t) => t.includes(label)); for (let i = 0; i < k; i++) await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); return k; };

// ===== start: the accessibility check =====
let c = await checks();
ok(c.includes('ALT-01') && c.includes('LANG (proposal)'), `Start: the accessibility check lists ALT-01 (picture not described) and the missing language (${c.join(', ')})`);
await p.click('[data-act="setlang"]');
ok(/xml:lang="en"/.test(await xml()) && !(await checks()).includes('LANG (proposal)'), 'Recommended action “Set language: English” writes xml:lang="en" on the item');

// ===== Path 1: sign language video for a paragraph =====
await caret('p1', 3); await p.keyboard.press('Control+Alt+KeyM');
ok(await p.isVisible('#a-sup') && await p.inputValue('#a-sup') === 'sign-language' && await p.inputValue('#a-file') === 'media/anna-ngt.mp4', 'P1 Ctrl+Alt+M: “Alternative for paragraph 1”, kind Sign language video, file from the package');
await p.locator('#dlg-ok').focus(); await p.keyboard.press('Enter');
let x = await xml();
ok(/<p id="p1" data-catalog-idref="alt-p1">/.test(x) && /<qti-catalog id="alt-p1">\s*<qti-card support="sign-language">\s*<qti-file-href mime-type="video\/mp4">media\/anna-ngt.mp4<\/qti-file-href>/.test(x), 'P1 XML: data-catalog-idref on the paragraph, catalog card sign-language with qti-file-href video/mp4');
ok((await p.textContent('[data-card="alt-p1|sign-language"]')).includes('Sign language video'), 'P1 a balloon in the margin says “Sign language video · media/anna-ngt.mp4”');
await focusOk('path 1');

// ===== Path 2: a word in the glossary =====
await caret('p2', 4, 13);
ok(await st(() => getSelection().toString()) === 'average speed', 'P2 “average speed” selected with the keyboard');
await p.keyboard.press('Shift+F10');
ok(await p.isVisible('#menuhost [role="menu"]') && await st(() => document.activeElement.getAttribute('role')) === 'menuitem', 'P2 Shift+F10 opens the accessibility menu on the selection, focus in the menu');
await p.keyboard.press('Escape'); ok(await st(() => !document.querySelector('#menuhost [role="menu"]')) && (await focused()) === 'p2', 'P2 Escape closes it and returns to the text');
await caret('p2', 4, 13); await p.keyboard.press('Shift+F10'); await menu('to the glossary');
ok((await p.textContent('#scrim')).includes('Also link the other 2 places'), 'P2 the dialog offers to link the other 2 places where the word appears');
await p.keyboard.type('The total distance divided by the total time.'); await p.click('#dlg-ok');
x = await xml();
ok((x.match(/<span data-catalog-idref="glossary-average-speed">average speed<\/span>/g) || []).length === 3, 'P2 XML: three spans with data-catalog-idref to one glossary catalog (impl §3.7.10.2)');
ok(/<qti-catalog id="glossary-average-speed">\s*<qti-card support="glossary-on-screen">\s*<qti-html-content>The total distance divided by the total time.<\/qti-html-content>/.test(x), 'P2 XML: card glossary-on-screen with the definition');
// translation on the same word: same catalog, second card
const pk = await st(() => { const i = S.item.blocks.find((b) => b.id === 'p3').segs.findIndex((s) => s.cat); return i; });
await p.locator('[data-key="p3"]').focus(); await st((i) => { const sp = document.querySelector(`[data-key="p3"] [data-si="${i}"]`); const r = document.createRange(); r.selectNodeContents(sp); getSelection().removeAllRanges(); getSelection().addRange(r); }, pk);
await p.keyboard.press('Shift+F10'); await menu('Translate');
await p.keyboard.type('velocidad media'); await p.fill('[data-tt="1"]', 'متوسط السرعة'); await p.click('#dlg-ok');
x = await xml();
ok(/<qti-catalog id="glossary-average-speed">[\s\S]*?<qti-card support="keyword-translation">\s*<qti-card-entry xml:lang="es" default="true">\s*<qti-html-content>velocidad media<\/qti-html-content>[\s\S]*?<qti-card-entry xml:lang="ar">/.test(x), 'P2+ translation: the same catalog gets a keyword-translation card with entries es (default) and ar');

// ===== Path 3: how “km/h” sounds, and listen =====
await caret('q1', 1, 4, true);
ok(await st(() => getSelection().toString()) === 'km/h', 'P3 “km/h” selected with the keyboard');
await p.keyboard.press('Shift+F10'); await menu('sounds');
ok(await st(() => document.activeElement.id) === 'p-alias', 'P3 the pronunciation dialog opens on “as these words”');
await p.keyboard.type('kilometres per hour');
ok((await p.textContent('#p-say')).includes('Will say: “kilometres per hour”'), 'P3 “Will say: kilometres per hour” while typing');
await p.click('input[name="ph"][value="sayas"]'); await p.selectOption('#p-as', 'characters');
ok((await p.textContent('#p-say')).includes('k m slash h'), `P3 “as separate letters” would say “k m slash h”`);
await p.click('input[name="ph"][value="sub"]'); await p.click('#p-listen');
ok((await p.textContent('#p-say')).includes('kilometres per hour') && await st(() => S.listened), 'P3 Listen speaks it (or, without a voice in the browser, shows what it would say)');
ok((await p.textContent('#scrim')).includes('The same for the other 3 places'), 'P3 offers the same for the 3 answers with km/h');
await p.click('#dlg-ok');
x = await xml();
ok((x.match(/<span data-ssml='\{"sub":\{"alias":"kilometres per hour"\}\}'>km\/h<\/span>/g) || []).length === 4, 'P3 XML: data-ssml {"sub":{"alias":"kilometres per hour"}} on all four km/h (one escaping form, SSML-01)');
await p.click('#readbtn');
let said = await p.textContent('.saylist');
ok(said.includes('in kilometres per hour?') && said.includes('Answer A: 24 kilometres per hour'), 'P3 Read aloud (Ctrl+Alt+Space) lists what is said, with “kilometres per hour”');
await p.click('#r-close');

// ===== Path 4: decorative picture, formula not read aloud =====
ok((await checks()).includes('ALT-01'), 'P4 ALT-01 is still in the check');
await p.click('[data-act="decorative"][data-at="img1"]');
x = await xml();
ok(/<img id="img1" src="media\/bike.png" alt="" width="180" height="110"\/>/.test(x) && !(await checks()).includes('ALT-01'), 'P4 recommended action “Mark as decorative”: alt="" without data-qte-needs-description, ALT-01 gone');
ok(await st(() => document.activeElement.id) === 'i-deco', 'P4 focus lands on “Mark as decorative” in the Alt text pane');
await p.locator('[data-math="p2"]').focus(); await p.keyboard.press('Shift+F10'); await menu('Don’t read aloud');
x = await xml();
ok(/<span data-qti-suppress-tts="computer-read-aloud"><math xmlns="http:\/\/www.w3.org\/1998\/Math\/MathML">/.test(x), 'P4 XML: the formula is wrapped in a span with data-qti-suppress-tts="computer-read-aloud"');
ok((await focused()) === 'p2', 'P4 focus back on the formula');
await p.keyboard.press('Control+Alt+Space'); said = await p.textContent('.saylist');
ok(said.includes('decorative picture: skipped') && !said.includes('v equals'), 'P4 Read aloud as a read-aloud tool: picture and formula skipped');
await p.selectOption('#r-mode', 'screen-reader'); said = await p.textContent('.saylist');
ok(said.includes('v equals s divided by t'), 'P4 as a screen reader the formula is still read (suppress only for read-aloud tools)');
await p.click('#r-close');

// ===== Path 5: basic calculator =====
await p.click('#matbtn'); ok(await st(() => document.activeElement.id) === 'c-on', 'P5 Materials… opens on “A calculator”');
await p.keyboard.press(' '); await p.click('#dlg-ok');
x = await xml();
ok(/<qti-companion-materials-info>\s*<qti-calculator>\s*<qti-calculator-type>basic<\/qti-calculator-type>\s*<qti-description>Basic calculator<\/qti-description>\s*<\/qti-calculator>\s*<\/qti-companion-materials-info>\s*<qti-item-body>/.test(x), 'P5 XML: qti-companion-materials-info with a basic calculator, before the item body');
ok((await p.textContent('.matline')).includes('basic calculator'), 'P5 the page says “Students may use: basic calculator”');

// ===== Path 6: Simulate PNP =====
await p.click('[data-view="pnp"]'); await p.selectOption('#pf-preset', 'signtts');
const ch = await p.textContent('#chlist');
ok(ch.includes('sign language video shown (media/anna-ngt.mp4)') && ch.includes('“km/h” is read as “kilometres per hour”') && ch.includes('the formula is skipped') && ch.includes('decorative picture: skipped'), 'P6 “Sign language + text-to-speech”: what changes lists the video, km/h, the skipped formula and picture');
ok(await p.isVisible('.student .signvid') && (await p.textContent('.student .stools')).includes('Read aloud'), 'P6 the student view shows the sign language video under paragraph 1 and the read-aloud tool');
ok(!(await p.textContent('.student')).includes('The total distance'), 'P6 the glossary stays hidden for this profile (catalogue content is dormant)');
await p.selectOption('#pf-preset', 'lang');
ok((await p.textContent('.student')).includes('(velocidad media)') && (await p.textContent('.student')).includes('The total distance'), 'P6 profile “Second language (Spanish)”: translation and glossary appear');
await p.check('[data-pf="calculator"]'); ok((await p.textContent('#chlist')).includes('A basic calculator is available'), 'P6 calculator-on-screen: “A basic calculator is available”');
await focusOk('path 6');
await p.selectOption('#pf-preset', 'signtts');
fs.writeFileSync(D + `${eng}-item.xml`, await xml());
await p.screenshot({ path: D + `${eng}-pnp.png` });
await p.click('[data-view="page"]'); await p.screenshot({ path: D + `${eng}-page.png` });
const paths = await st(() => [...document.querySelectorAll('#path li')].map((li) => li.dataset.s + ':' + li.classList.contains('done')));
ok(paths.every((v) => v.endsWith('true')), 'All paths ticked: ' + paths.join(' '));
// ARIA and undo
await p.locator('[data-key="p3"]').focus(); await p.click('#d-aria summary'); await p.selectOption('#a-desc', 'img1');
ok(/<p id="p3" aria-describedby="img1">/.test(await xml()), 'ARIA: “Described by” writes aria-describedby to an existing id (IDREF-01)');
await p.keyboard.press('Control+z'); ok(!/aria-describedby/.test(await xml()), 'Ctrl+Z undoes it');
await p.click('#markupbtn'); ok((await p.locator('.bal').count()) === 0, 'Show markup off hides the balloons'); await p.click('#markupbtn');
// a second item with every kind of material, an own support and ARIA, for XSD validation
fs.writeFileSync(D + 'materials.xml', await st(() => { const it = initItem(); it.lang = 'en'; it.mat = { calc: 'scientific', calcDesc: '', rule: { sys: 'si', desc: 'Ruler, 30 cm', min: 30, major: 1, majorUnit: 'Centimeter', minor: '1', minorUnit: 'Millimeter' }, prot: { desc: 'Protractor', major: 10, minor: 1 }, digital: [{ href: 'media/bike.png', label: 'Bike picture' }], physical: ['Scrap paper'] }; it.blocks[0].cat = 'alt-p1'; it.catalogs = [{ id: 'alt-p1', cards: [{ support: 'ext:picture-symbols', html: 'x' }, { support: 'simplified-language-portions', html: 'Anna rides 12 km in half an hour.', lang: 'en' }] }]; it.blocks[1].state = 'described'; it.blocks[1].alt = 'A bicycle'; it.blocks[1].aria = { describedby: 'p1' }; it.blocks[4].crole = 'screen-reader-orientation'; it.blocks[4].aria = { label: 'Tip', live: 'polite', role: 'note' }; return itemXML(it); }));
console.log('errors:', errs); console.log(`${eng}: ${fails} failures`);
await b.close();
