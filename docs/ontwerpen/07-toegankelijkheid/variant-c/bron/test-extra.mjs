// Every kind of note, tool and speech setting, ARIA, the rules of the model (CAT-02, CAT-03, IDREF-01), Read as, and axe.
//   node test-extra.mjs [chromium|webkit]     Output: out/*.xml, out/*.png
import { writeFileSync } from 'node:fs';
import { open, OUT, axeSrc } from './lib.mjs';
const eng = process.argv[2] || 'chromium';
const { b, p, errs, st, ok, act, K, T, live, xml, M } = await open(eng);
await p.evaluate(axeSrc());
let axeBad = 0, axeN = 0;
const axe = async name => { axeN++; const r = await p.evaluate(async () => (await window.axe.run(document.getElementById('win'))).violations.map(v => v.impact + ' ' + v.id + ' x' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(' | '))); if (r.length) { axeBad++; console.log('axe  ' + name + '\n       ' + r.join('\n       ')); } };
const shot = n => p.screenshot({ path: OUT + '/' + n + '-' + eng + '.png' });
const rules = () => p.evaluate(() => window.__qe.model().map(q => q.rule).join(','));
const rep = async (k, n) => { for (let i = 0; i < n; i++) await p.keyboard.press(k); };
const word = async (blk, w) => { await p.focus('#' + blk); const at = await p.evaluate(x => document.activeElement.textContent.indexOf(x), w); await p.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowUp' : 'Control+Home'); await rep('ArrowRight', at); await rep('Shift+ArrowRight', w.length); };
const alt = async n => { await K('Control+Alt+m'); for (let i = 0; i < n; i++) await K('ArrowDown'); await K('Enter'); };
const field = async (id, v) => { await p.fill('#' + id, v); await p.press('#' + id, 'Enter'); };
const changes = () => p.evaluate(() => window.__qe.readAs().changes.join(' | '));
try {
  await axe('start'); await shot('start');
  await p.click('#i-dec-b2');
  // ---- notes: a translation with languages, a second note on the same word, own support
  await word('b4', 'accurate'); await alt(2); await T('nauwkeurig'); await K('Tab');
  await p.click('[data-addentry]'); await T('genau');
  ok('a translation: a row per language, the first is the default', await M('function (M) { var k = M.cats[0].cards[0]; return k.support === "keyword-translation" && k.entries.length === 2 && k.entries[0].def && !k.entries[1].def; }'));
  await p.focus('#b4'); await word('b4', 'accurate'); await alt(1); await T('Exactly right, without mistakes.'); await K('Escape');
  ok('a second note on the same word goes into the same catalog (one card per support)', await M('function (M) { return M.cats.length === 1 && M.cats[0].cards.length === 2; }'));
  ok('a support that the word already has is not offered again on the note (CAT-02)', await p.evaluate(() => ![...document.querySelectorAll('#n-su-cat1-1 option')].some(o => o.value === 'keyword-translation')));
  let x = await xml();
  ok('XML: card entries with xml:lang and default, and the second card', /<qti-card support="keyword-translation">\s*<qti-card-entry xml:lang="nl" default="true">\s*<qti-html-content>nauwkeurig<\/qti-html-content>\s*<\/qti-card-entry>\s*<qti-card-entry xml:lang="de">\s*<qti-html-content>genau</.test(x) && /<qti-card support="glossary-on-screen">/.test(x) && (x.match(/<qti-catalog /g) || []).length === 1);
  await axe('notes in the margin'); await shot('notes');
  await p.focus('#n-su-cat1-0'); await field('p-ks', 'keyword-translation'); await p.focus('#n-su-cat1-1'); await field('p-ks', 'keyword-translation');
  ok('typing a support twice in Properties is refused with the rule', /already has a note for that support \(CAT-02\)/.test(await live()));
  await field('p-ks', 'my support'); ok('an own support needs the form ext:name', /ext:name/.test(await live()));
  await p.fill('#p-kd', 'data-video-label=Dutch'); await p.focus('#p-kl'); await p.selectOption('#p-kl', 'en');
  await p.focus('#b3'); await alt(5); await T('v equals s divided by t: speed is distance divided by time.');
  await p.focus('#b3'); await alt(15); await field('p-ks', 'ext:easy-read'); await field('p-kf', 'docs/easy-read.pdf');
  ok('a file that is not in the package: the model says so (CAT-03), with its own words', /CAT-03/.test(await rules()) && /The file "docs\/easy-read.pdf" is not in the package/.test(await p.textContent('#problems')), await rules());
  await K('F8'); ok('F8 goes to that note', /^n-/.test(await act()) && /not in the package/.test(await live()), await act());
  await field('p-kf', 'docs/tactile-chart.pdf'); ok('a file from the package: the problem is gone', !/CAT-03/.test(await rules()));
  x = await xml(); ok('XML: a long description and an ext: card with a file on the formula', /<div data-catalog-idref="cat2">/.test(x) && /<qti-card support="long-description">\s*<qti-html-content>v equals s/.test(x) && /<qti-card support="ext:easy-read">[\s\S]*<qti-file-href mime-type="application\/pdf">docs\/tactile-chart.pdf/.test(x));
  writeFileSync(OUT + '/notes-' + eng + '.xml', x);

  // ---- reading aloud: every way of saying, a pause, words not read, emphasis, language
  await word('b1', '50'); await K('Control+Alt+p'); ok('a number is proposed “as a number”', /Proposed: as a number/.test(await live()));
  const sid = await p.evaluate(() => window.__qe.S.pop);
  for (const [kind, re] of [['characters', /"say-as":\{"interpret-as":"characters"\}/], ['ordinal', /"interpret-as":"ordinal"/], ['date', /"interpret-as":"date"/], ['time', /"interpret-as":"time"/], ['telephone', /"interpret-as":"telephone"/], ['prosody', /"prosody":\{"rate":"slow"\}/]]) { await p.selectOption('#y-k-' + sid, kind); ok('  say ' + kind, re.test((await xml()).replace(/&quot;/g, '"')) && !/SSML-01/.test(await rules())); }
  await p.selectOption('#y-k-' + sid, 'phoneme'); await field('y-p-' + sid, 'ˈfɪfti'); await p.selectOption('#y-b-' + sid, 'strong');
  x = (await xml()).replace(/&quot;/g, '"'); ok('sounds in IPA and a pause after it, in one data-ssml; the model accepts it', /data-ssml="\{"phoneme":\{"ph":"ˈfɪfti","alphabet":"ipa"\},"break":\{"strength":"strong"\}\}">50</.test(x) && !/SSML-01/.test(await rules()), (x.match(/data-ssml="[^>]*>50/) || [''])[0]);
  await axe('say it differently'); await shot('say'); await p.click('[data-ydone]');
  await word('b1', 'cyclist'); await K('Control+Alt+r'); ok('Do not read aloud on a word', /“cyclist” is not read by the read-aloud voice/.test(await live()));
  await p.selectOption('#p-su', 'all'); await p.check('#p-em'); await p.selectOption('#p-la', 'nl'); await p.check('#p-vh');
  x = await xml(); ok('XML: class, lang and suppress-tts on the word', /<span class="qti-keyword-emphasis qti-visually-hidden" lang="nl" data-qti-suppress-tts="all">cyclist<\/span>/.test(x));
  await p.uncheck('#p-vh');
  // ---- ARIA on a block
  await p.focus('#b4'); await p.keyboard.press('End'); await field('p-al', 'Your explanation'); await p.selectOption('#p-ad', 'b1'); const d1 = await live(); await p.selectOption('#p-ali', 'polite'); await p.selectOption('#p-ro', 'note'); await p.selectOption('#p-cr', 'screen-reader-orientation');
  x = await xml(); ok('XML: aria-label, aria-describedby with an id the editor made, aria-live, role and content role', /<p id="desc-b1" data-catalog-idref/.test(x) === false && /id="desc-b1"/.test(x) && /<p role="note" aria-label="Your explanation" aria-describedby="desc-b1" aria-live="polite" data-qti-a11y-content-role="screen-reader-orientation">/.test(x) && /got the id desc-b1/.test(d1) && !/IDREF-01/.test(await rules()), (x.match(/<p role[^>]*>/) || [''])[0]);
  await axe('properties'); await shot('props'); await p.click('#showqn'); await axe('QTI names'); await p.click('#showqn');
  // ---- tools: every kind
  for (const n of [3, 4, 5, 6, 7]) { await p.click('#add-tool'); for (let i = 0; i < n; i++) await K('ArrowDown'); await K('Enter'); }
  await axe('tools'); await shot('tools');
  x = await xml();
  ok('XML: calculator, ruler, protractor, file and thing on the desk, in the order of the schema', /<qti-calculator>\s*<qti-calculator-type>graphing<[\s\S]*<qti-rule>\s*<qti-description>Ruler of 30 cm<\/qti-description>\s*<qti-rule-system-si>\s*<qti-minimum-length>30<\/qti-minimum-length>\s*<qti-minor-increment unit="Centimeter">0.1<[\s\S]*<qti-protractor>[\s\S]*<qti-increment-us>\s*<qti-minor-increment unit="Degree">1<[\s\S]*<qti-digital-material mime-type="application\/pdf" label="Formula sheet">\s*<qti-file-href>docs\/formula-sheet.pdf<[\s\S]*<qti-physical-material>scrap paper</.test(x));
  ok('the model reports nothing for the five tools', (await rules()) === '', await rules() + ' ' + await p.textContent('#problems'));
  await p.click('#tool-1'); await p.selectOption('#p-ts', 'us'); await field('p-tm', '12'); await field('p-td', ''); ok('a tool without a description is refused', /description is required/.test(await live()));
  ok('XML: the ruler in inches', /<qti-rule-system-us>\s*<qti-minimum-length>12<\/qti-minimum-length>\s*<qti-minor-increment unit="Inch"/.test(await xml()));
  writeFileSync(OUT + '/full-' + eng + '.xml', await xml());

  // ---- Read as
  await p.click('#as-keyword-translation'); ok('Read as translation: the default language', /“accurate” in paragraph 2 gets a translation of the word: nauwkeurig/.test(await changes()), await changes());
  await p.selectOption('#as-lang', 'de'); await p.click('#as-keyword-translation'); await p.click('#as-keyword-translation'); ok('a German student gets the German word', /a translation of the word: genau/.test(await changes()), await changes());
  await p.click('#as-emph'); await p.click('#as-calc'); await p.click('#as-sr');
  let c = await changes(); ok('emphasis, the calculator on screen, and a screen reader: “cyclist” is silent for it too, the formula is read', /“cyclist” is emphasised/.test(c) && /graphing calculator on screen/.test(c) && /“cyclist” in paragraph 1 is not read aloud/.test(c) && !/formula is not read aloud/.test(c), c);
  await axe('read as'); await shot('readas');
  await p.click('#as-tts'); c = await changes(); ok('the read-aloud voice: a pause after 50, and its sounds', /A pause after “50”/.test(c) && /“50” is said in the sounds/.test(c) && await p.evaluate(() => !window.__qe.S.as.sr));
  await p.click('#dt-al'); await axe('all alternatives'); await shot('all');
  ok('“All alternatives”: a row per place, a column per support in use, a tick where there is a note', await p.evaluate(() => { const t = document.querySelector('#dp-alts table'); return t.querySelectorAll('thead th').length === 5 && t.querySelectorAll('tbody tr').length >= 5 && t.querySelectorAll('tbody td button').length === 4; }));
  await p.click('#dp-alts tbody td button'); ok('a tick jumps to the note; the page shows everything again', /^n-/.test(await act()) && !(await p.evaluate(() => Object.values(window.__qe.S.as).some(Boolean))), await act());
  await p.click('.views [data-view="xml"]'); await axe('XML view'); await p.click('.views [data-view="page"]');
  await p.click('#nt-cat1-1 .nx'); ok('a note removed', await M('function (M) { return M.cats[0].cards.length === 1; }')); await p.focus('#b3'); await K('Control+z'); ok('Ctrl+Z puts it back', await M('function (M) { return M.cats[0].cards.length === 2; }'));
} catch (e) { st.fails++; console.log('FAILED', e.message.split('\n')[0], 'at', await act()); await shot('fail-extra'); }
console.log(eng, st.fails ? st.fails + ' FAILED' : 'all ok', '· axe:', axeN, 'states,', axeBad, 'with violations · errors', JSON.stringify(errs));
await b.close();
process.exit(st.fails || axeBad || errs.length ? 1 : 0);
