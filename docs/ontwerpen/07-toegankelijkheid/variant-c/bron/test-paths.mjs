// The six paths of the brief, keyboard only (no mouse, no programmatic focus). The check is the validation layer of packages/qti-model.
//   node test-paths.mjs [chromium|webkit]     Output: out/*.xml
import { writeFileSync } from 'node:fs';
import { open, OUT } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, tabTo, xml, M } = await open(eng);
const id = re => new Function('return ' + re + '.test(document.activeElement.id)');
const done = () => p.evaluate(() => [...document.querySelectorAll('#path li.done')].map(l => l.dataset.s).join(','));
const rules = () => p.evaluate(() => window.__qe.model().map(q => q.rule).join(','));
const rep = async (k, n) => { for (let i = 0; i < n; i++) await p.keyboard.press(k); };
// select a word in the paragraph that has the focus, with the keyboard
const selectWord = async w => { const at = await p.evaluate(x => document.activeElement.textContent.indexOf(x), w); await p.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home'); await rep('ArrowRight', at); await rep('Shift+ArrowRight', w.length); };
try {
  ok('one role=status', await p.evaluate(() => document.querySelectorAll('[role="status"]').length) === 1);
  ok('starts in the text; the validation layer of packages/qti-model is on the page', (await act()) === 'b1' && await p.evaluate(() => typeof QtiRp.validate === 'function' && typeof QtiRp.checkSerializable === 'function'));
  ok('the check comes from the model: the undescribed picture is ALT-01, with the model’s own words', (await rules()) === 'ALT-01' && /Picture is not described yet/.test(await p.textContent('#problems')));

  // ---- 1 a sign-language video for a paragraph
  await K('Control+Alt+m'); ok('Add alternative: a menu of the fifteen supports, the first is a sign-language video', await p.evaluate(() => document.querySelectorAll('#menu [role="menuitem"]').length === 16 && /sign-language video/.test(document.activeElement.textContent)));
  await K('Enter'); const m1 = await live();
  ok('a note in the margin next to paragraph 1, with the first video of the package; focus on its file', (await act()) === 'n-fi-cat1-0' && (await p.inputValue('#n-fi-cat1-0')) === 'media/p1-ngt.mp4' && /A note in the margin next to paragraph 1: a sign-language video/.test(m1) && await p.evaluate(() => !!document.querySelector('#mc-b1 #nt-cat1-0')), m1);
  let x = await xml();
  ok('XML: the paragraph points to a catalog; the catalog has a sign-language card with the file', /<p data-catalog-idref="cat1">A cyclist/.test(x) && /<qti-catalog id="cat1">\s*<qti-card support="sign-language">\s*<qti-file-href mime-type="video\/mp4">media\/p1-ngt.mp4<\/qti-file-href>/.test(x));
  ok('the model finds nothing new (CAT-01, CAT-03, IDREF-01 hold)', (await rules()) === 'ALT-01');
  await K('Escape'); ok('Esc in the note: back in the paragraph', (await act()) === 'b1');
  console.log('  paths: ' + await done());

  // ---- 2 a word with a definition
  await selectWord('speed'); await K('Control+Alt+m'); await K('ArrowDown', 'Enter'); const m2 = await live();
  ok('with “speed” selected: a definition next to that word; focus in its text', (await act()) === 'n-tx-cat2-0' && /next to “speed”: a definition/.test(m2), m2);
  await T('How far something goes in a certain time.'); await K('Escape');
  x = await xml();
  ok('XML: the word in a span that points to its own catalog with a glossary card', /speed is|<span data-catalog-idref="cat2">speed<\/span>/.test(x) && /<span data-catalog-idref="cat2">speed<\/span>/.test(x) && /<qti-catalog id="cat2">\s*<qti-card support="glossary-on-screen">\s*<qti-html-content>How far something goes in a certain time\.<\/qti-html-content>/.test(x));
  ok('the word is marked in the text and the note says which word', await p.evaluate(() => !!document.querySelector('#b1 .mk.has-note') && /“speed”/.test(document.querySelector('#nt-cat2-0 .nwhere').textContent)));
  console.log('  paths: ' + await done());

  // ---- 3 say "km/h" differently, and listen
  ok('back in the paragraph', (await act()) === 'b1'); await selectWord('km/h'); await K('Control+Alt+p');
  ok('Say it differently: a sentence under the paragraph, “as these words” proposed, focus on the words', /^y-a-/.test(await act()) && /Type what the voice should say/.test(await live()), await act());
  await T('kilometres per hour'); await K('Enter');
  ok('the line says what the voice will say', /The voice says: “kilometres per hour”/.test(await p.textContent('[id^="heard-"]')));
  await tabTo(id('/^hear-/')); await K('Enter'); ok('Listen: the voice of this computer gets exactly those words', await p.evaluate(() => window.__qe.S.lastSpoken) === 'kilometres per hour' && /kilometres per hour/.test(await live()), await live());
  x = await xml(); ok('XML: data-ssml as JSON with sub and alias; the model accepts it (SSML-01)', /<span data-ssml="\{&quot;sub&quot;:\{&quot;alias&quot;:&quot;kilometres per hour&quot;\}\}">km\/h<\/span>/.test(x) && !/SSML-01/.test(await rules()));
  await K('Tab', 'Enter'); ok('Done: back in the paragraph', (await act()) === 'b1', await act());
  console.log('  paths: ' + await done());

  // ---- 4 a picture as decoration, a formula not read aloud
  await tabTo(id('/^b2$/')); await K('Enter', 'Tab'); ok('on the picture: Enter goes to its description, Tab to “Decoration”', (await act()) === 'i-dec-b2', await act());
  await K('Enter'); ok('decoration: said, and the error of the model is gone', /skipped when the page is read/.test(await live()) && (await rules()) === '' && /No problems/.test(await p.textContent('#sb-probs')), await rules());
  await tabTo(id('/^b3$/')); await K('Control+Alt+r'); const m4 = await live();
  ok('Do not read aloud on the formula: only the read-aloud voice skips it, and it says what that means', /not read by the read-aloud voice/.test(m4) && /still shown/.test(m4) && (await act()) === 'q-su-b3', m4);
  x = await xml(); ok('XML: empty alt with role presentation; suppress-tts on the formula', /<img src="images\/ribbon.png" alt="" width="400" height="24" role="presentation"\/>/.test(x) && /<div data-qti-suppress-tts="computer-read-aloud"><math/.test(x));
  console.log('  paths: ' + await done());

  // ---- 5 a basic calculator
  await tabTo(id('/^add-tool$/'), true); await K('Enter', 'Enter'); const m5 = await live();
  ok('Tool › a basic calculator: it stands in the line above the text', (await act()) === 'tool-0' && /may use a basic calculator/.test(m5) && /a basic calculator/.test(await p.textContent('#toolsline')), m5);
  x = await xml(); ok('XML: companion materials with the calculator, its kind and the required description', /<qti-companion-materials-info>\s*<qti-calculator>\s*<qti-calculator-type>basic<\/qti-calculator-type>\s*<qti-description>Basic calculator<\/qti-description>\s*<\/qti-calculator>/.test(x));
  ok('the file is still valid for the model (XSD check included)', (await rules()) === '');
  writeFileSync(OUT + '/paths-' + eng + '.xml', x);
  console.log('  paths: ' + await done());

  // ---- 6 read as: sign language and the read-aloud voice
  await tabTo(id('/^as-tts$/')); await K('Enter'); await K('ArrowRight', 'ArrowRight', 'Enter'); const m6 = await live();
  ok('two supports on; it says how many things change', await p.evaluate(() => { const S = window.__qe.S; return S.as.tts && S.as['sign-language']; }) && /read-aloud voice and sign-language video gets: \d+ things change/.test(m6), m6);
  const ch = await p.evaluate(() => window.__qe.readAs().changes.join(' | '));
  ok('what changes, read from the file: the video for paragraph 1, “km/h” as words, the formula silent, the picture skipped', /Paragraph 1 gets a sign-language video: media\/p1-ngt.mp4/.test(ch) && /“km\/h” is said as “kilometres per hour”/.test(ch) && /The formula is not read aloud/.test(ch) && /The picture is skipped: it is marked as decoration/.test(ch) && !/definition/.test(ch), ch);
  ok('on the page: the video next to paragraph 1, and the words the voice reads; no editor labels, no definition', await p.evaluate(() => /p1-ngt\.mp4/.test(document.getElementById('mc-b1').textContent) && /Her average speed is 12\.5 kilometres per hour\./.test(document.getElementById('spt-b1').textContent) && !document.querySelector('#page .otab') && !/How far something goes/.test(document.getElementById('page').textContent)));
  ok('the list “What changes” is open under the page', await p.evaluate(() => !document.getElementById('dp-changes').hidden && document.querySelectorAll('#chlist li').length >= 4));
  await K('Escape'); ok('Esc: everything again, with all notes', !(await p.evaluate(() => Object.values(window.__qe.S.as).some(Boolean))) && await p.evaluate(() => !!document.querySelector('#nt-cat2-0')) && /shows everything again/.test(await live()));
  ok('all six paths ticked', (await done()) === 'p1,p2,p3,p4,p5,p6', await done());
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await p.screenshot({ path: OUT + '/fail-' + eng + '.png' }); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· keys', st.keys, '· body focus', st.body, '· errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || st.body || errs.length ? 1 : 0);
