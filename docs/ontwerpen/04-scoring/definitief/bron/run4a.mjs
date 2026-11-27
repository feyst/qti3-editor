// Paths 1 and 2 (layer 1, "Points"), keyboard first. Writes the QTI of both items to OUTDIR.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { open, OUTDIR } from './lib.mjs';
const engine = process.argv[2] || 'chromium';
const t = await open(engine); const { page } = t;
const val = (k) => page.$eval(`[data-k="${k}"]`, (e) => e.value);
const score = () => page.textContent('[data-out="SCORE"] td');
const xml = (f) => page.evaluate((f) => qte.xml(f), f);
const save = async (f) => writeFileSync(path.join(OUTDIR, `${engine}-${f}`), await xml(f));

// --- path 1: planets, 2 points with points per answer --------------------------------------------------------------
t.log('path 1');
await t.axe('item view');
await t.focus('door-0'); await t.key('Enter', 'open Scoring… from the question');
t.expect(await t.check('door') === 'how-RESPONSE', 'the door lands on “How points are given” of question 1');
await page.selectOption('[data-k="how-RESPONSE"]', 'map'); await t.check('choose points per answer');
t.expect((await page.textContent('#sheet-points')).includes('Points per answer'), 'points-per-answer table is shown');
t.expect(await val('mval-RESPONSE-MARS') === '1' && await val('mval-RESPONSE-VENUS') === '1', 'correct options start at 1 point each');
await t.focus('mval-RESPONSE-MOON'); await t.type('-1'); await t.key('Tab', 'leave Moon');
t.expect(await t.check('after tab') === 'mval-RESPONSE-VENUS', 'Tab after a change goes on to the next field (focus kept over the re-render)');
await t.focus('mval-RESPONSE-SUN'); await t.type('-1'); await t.key('Tab');
t.expect(await val('mlo-RESPONSE') === '0', 'total at least 0 (lower-bound) is set for a list answer');
const x1 = await xml('planets.xml');
t.expect(x1.includes('rptemplates/map_response.xml') && x1.includes('map-key="MOON" mapped-value="-1"') && x1.includes('lower-bound="0"'), 'QTI: map_response template, mapping with -1 and lower-bound 0');
t.expect(/identifier="MAXSCORE"[\s\S]*?<qti-value>2<\/qti-value>/.test(x1) && x1.includes('normal-maximum="2"'), 'QTI: MAXSCORE 2 and SCORE normal-maximum 2 (ADR 0029 §3)');
t.expect((await page.textContent('tfoot')).includes('2 (computed)'), 'Points sheet shows MAXSCORE 2 (computed)');
await t.axe('points sheet with mapping');
// tester: real engine
await t.focus('t-RESPONSE-MARS'); await t.key('Space', 'tick Mars'); await t.focus('t-RESPONSE-VENUS'); await t.key('Space', 'tick Venus');
t.expect(await score() === '2.0', 'tester: Mars + Venus gives 2.0');
await t.focus('t-RESPONSE-VENUS'); await t.key('Space'); await t.focus('t-RESPONSE-MOON'); await t.key('Space');
t.expect(await score() === '0.0', 'tester: Mars + Moon gives 0.0 (1 - 1)');
const r1 = await page.evaluate(() => qte.run('planets.xml', { RESPONSE: ['MOON', 'SUN'] }));
t.expect(r1.SCORE === '0.0', 'engine: Moon + Sun is held at the lower bound 0.0, not -2');
// layer 3 view of the same: the template written out, read-only
await t.key('Control+PageDown'); await t.key('Control+PageDown');
t.expect(await t.check('rules sheet') === 'sheettab-rules', 'Ctrl+PageDown twice reaches the Rules sheet');
t.expect((await page.textContent('#sheet-rules')).includes('POINTS(RESPONSE)'), 'Rules sheet shows the map_response template as rules');
t.expect(await page.$eval('#finput', (e) => e.readOnly), 'standard rules are read-only in the formula bar');
const tcol = await page.$$eval('tr[data-row]', (rs) => rs.map((r) => r.querySelector('td:nth-child(4)').textContent.trim()));
t.expect(tcol[0] === 'FALSE → no' && tcol[1].includes('not reached') && tcol[2] === 'yes' && tcol[3] === 'SCORE = 0.0', 'the engine trace also runs through the template (Mars + Moon: not empty, so the points: 0.0)');
await save('planets.xml');

// --- path 2: half of seven, number with a margin ---------------------------------------------------------------------
t.log('path 2');
await t.focus('doc-0'); await t.key('ArrowRight', 'next document tab');
t.expect((await page.textContent('#wtitle')).startsWith('half.xml'), 'half.xml is open');
t.expect((await page.textContent('#sheet-rules')).includes('Comparing decimal numbers exactly is unreliable'), 'match_correct on a float answer shows the EXPR-03 warning at the rule');
await t.key('Control+PageUp'); await t.key('Control+PageUp');
await t.focus('how-RESPONSE'); await page.selectOption('[data-k="how-RESPONSE"]', 'margin'); await t.check('choose margin');
t.expect(await page.$eval('[data-k="mtol-RESPONSE"]', (e) => e.getAttribute('aria-invalid')) === 'true', 'an empty margin is marked invalid');
await t.focus('mtol-RESPONSE'); await t.type('0.5'); await t.key('Tab');
t.expect((await page.textContent('#sheet-points')).includes('from 3 to 4'), 'the sheet says what is accepted: from 3 to 4');
const x2 = await xml('half.xml');
t.expect(x2.includes('<qti-equal tolerance-mode="absolute" tolerance="0.5">') && /<qti-equal[^>]*>\s*<qti-correct identifier="RESPONSE"\/>\s*<qti-variable identifier="RESPONSE"\/>/.test(x2), 'QTI: qti-equal with the correct answer first (margin around it), tolerance 0.5');
t.expect(!x2.includes('template='), 'QTI: written out (no template can do a margin)');
for (const [a, s] of [['3.9', '1.0'], ['4.0', '1.0'], ['4.1', '0.0'], ['3', '1.0']]) {
  const r = await page.evaluate((a) => qte.run('half.xml', { RESPONSE: a }), a);
  t.expect(r.SCORE === s, `engine: ${a} gives ${s}`);
}
await t.focus('t-RESPONSE'); await t.type('3.7'); await t.key('Tab');
t.expect(await score() === '1.0', 'tester: 3.7 gives 1.0');
await t.focus('medge-RESPONSE'); await t.key('Space', 'edges do not count');
t.expect((await page.evaluate(() => qte.run('half.xml', { RESPONSE: '4.0' }))).SCORE === '0.0', 'edges excluded: 4.0 now gives 0.0');
await t.key('Space', 'edges count again');
await t.axe('points sheet with margin');
await save('half.xml');
await t.done();
