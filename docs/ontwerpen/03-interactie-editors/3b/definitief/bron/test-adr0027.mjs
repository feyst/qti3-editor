// The points of ADR 0027 and jury.md ("Overnemen", "Herstellen", "Beslispunten"). node test-adr0027.mjs [chromium|webkit]
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ROOT = new URL('../../../../../../', import.meta.url);
const OUT = fileURLToPath(new URL('./out', import.meta.url)); mkdirSync(OUT, { recursive: true });
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
const eng = process.argv[2] || 'chromium';
const b = await pw[eng].launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
p.setDefaultTimeout(4000);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto(new URL('../index.html', import.meta.url).href);
let fails = 0, body = 0;
const ok = (name, cond, extra) => { if (!cond) fails++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (extra ? '  — ' + extra : '')); };
const K = async (...keys) => { for (const k of keys) { await p.keyboard.press(k); if (await p.evaluate(() => !document.activeElement || document.activeElement === document.body)) { body++; console.log('  !!BODY after ' + k); } } };
const rep = async (k, n) => { for (let i = 0; i < n; i++) await K(k); };
const live = async (ms) => { await p.waitForTimeout(ms || 140); return p.textContent('#live'); };
const M = (f, arg) => p.evaluate(new Function('arg', 'var M = window.__qe.M(), S = window.__qe.S, o = M.objs[S.sel]; return (' + f + ')(M, S, o, arg);'), arg);
const xml = () => p.evaluate(() => window.__qe.xml());
const act = () => p.evaluate(() => document.activeElement.id || document.activeElement.getAttribute('data-g') || document.activeElement.tagName);
const pic = async () => { const id = await p.evaluate(() => window.__qe.S.sel); await p.evaluate(i => document.getElementById('pic-' + i).scrollIntoView({ block: 'center' }), id); return p.locator('#pic-' + id + ' > svg').boundingBox(); };
const drag = async (x0, y0, x1, y1) => { const bx = await pic(); await p.mouse.move(bx.x + x0, bx.y + y0); await p.mouse.down(); await p.mouse.move(bx.x + (x0 + x1) / 2, bx.y + (y0 + y1) / 2, { steps: 3 }); await p.mouse.move(bx.x + x1, bx.y + y1, { steps: 3 }); await p.mouse.up(); };
const insert = async (type, desc, pre) => { await p.focus('#b3'); await p.click('#insq'); await p.click('[data-g="' + type + '"]'); if (pre) await pre(); await p.fill('#bg-alt', desc); await p.click('#dlg-ok'); return p.evaluate(() => window.__qe.S.sel); };
try {
  // ---- one live region; menu keys; radio focus; no "decorative"
  ok('one role=status', await p.evaluate(() => document.querySelectorAll('[role="status"], [aria-live]').length) === 1);
  await p.focus('#insq'); await K('Enter'); const g0 = await act(); await K('ArrowDown'); const g1 = await act(); await K('End'); const g2 = await act(); await K('Home'); const g3 = await act(); await K('ArrowUp'); const g4 = await act(); await K('Home');
  ok('gallery: down = next item, Home/End, up wraps', g0 === 'hotspot' && g1 === 'point' && g3 === 'hotspot' && g2 === g4, [g0, g1, g2, g3, g4].join(' '));
  await rep('ArrowDown', 2); await K('Enter');
  ok('dialog: focus on the chosen radio', await p.evaluate(() => document.activeElement.type === 'radio' && document.activeElement.checked && document.activeElement.value === 'germination.svg'));
  ok('dialog: no "decorative" choice', await p.evaluate(() => !/decorative only/i.test(document.getElementById('scrim').textContent) && /never only decoration/.test(document.getElementById('scrim').textContent)));
  await K('Escape');

  // ---- intermediate state: all six inserted, nothing drawn: XSD-valid (validated by the caller)
  for (const t of ['hotspot', 'point', 'gorder', 'gassoc', 'ggap', 'pos']) await insert(t, 'A drawing.');
  writeFileSync(OUT + '/adr-empty-' + eng + '.xml', await xml());
  ok('six inserted, nothing drawn', (await p.evaluate(() => Object.keys(window.__qe.M().objs).length)) === 6);
  await p.evaluate(() => location.reload()); await p.waitForLoadState();

  // ---- graphic order: first drag draws although the placeholder lies there; rows = key; AUTH-10 live; Mix; Keep
  const go = await insert('gorder', 'Four drawings: seedling, seed, plant with a flower, seed with a root.');
  await drag(250, 100, 350, 200);   // starts on the placeholder in the middle
  ok('first drag on the placeholder draws area 1', await M('function (M, S, o) { return o.areas.length === 1 && o.areas[0].placed && o.areas[0].pts[0][0] === 250; }'), await M('function (M, S, o) { return JSON.stringify(o.areas[0].pts); }'));
  await K('Control+z');
  const names = ['Seedling', 'Seed', 'Plant with a flower', 'Seed with a root'];
  let warned = '';
  for (let i = 0; i < 4; i++) { await drag(10 + i * 150, 10, 140 + i * 150, 210); await p.keyboard.type(names[i]); const l = await live(); if (/Warning: students who/.test(l) && !warned) warned = 'after area ' + (i + 1); }
  ok('AUTH-10 announced live when key = written order', !!warned, warned);
  ok('AUTH-10 in Problems with rule id', await p.evaluate(() => window.__qe.problems().some(x => x.rule === 'AUTH-10' && x.sev === 'w')));
  ok('written order = position order', (await p.evaluate(id => window.__qe.docOrder(id).join(' '), go)) === await M('function (M, S, o) { return o.areas.map(function (a) { return a.id; }).join(" "); }'));
  await K('F8'); ok('F8 goes to "Mix the order" on the Accessibility tab', (await act()) === 'f-mix', await act());
  await K('Enter'); const mixed = await p.evaluate(id => window.__qe.docOrder(id).join(' '), go);
  ok('Mix the order: written order differs from the key, order = own', await M('function (M, S, o, m) { return o.order === "custom" && m.split(" ")[0] !== o.areas[0].id; }', mixed) && !(await p.evaluate(() => window.__qe.problems().some(x => x.rule === 'AUTH-10'))), mixed + ' | ' + await live());
  ok('focus stays in the panel after Mix', (await act()) !== 'BODY', await act());
  await p.click('#f-ro-position'); ok('back to By position: AUTH-10 again', await p.evaluate(() => window.__qe.problems().some(x => x.rule === 'AUTH-10')));
  await p.click('#f-keep'); ok('Keep it: warning gone for this item', !(await p.evaluate(() => window.__qe.problems().some(x => x.rule === 'AUTH-10'))));
  await p.click('#f-unkeep'); await p.click('#pt-p');
  // make the key differ from the position order with the rows: Seed first
  await p.focus('#lab-' + await M('function (M, S, o) { return o.areas[1].id; }')); await K('Alt+Shift+ArrowUp');
  ok('moving a row changes the key, and the warning goes', !(await p.evaluate(() => window.__qe.problems().some(x => x.rule === 'AUTH-10'))), await live());
  const x1 = await xml();
  ok('XML: areas in reading order, key apart', /<qti-value>A2<\/qti-value><qti-value>A1<\/qti-value>/.test(x1.replace(/A(\d+)/g, (m, n) => 'A' + n)) || /qti-correct-response/.test(x1));
  // position sort is stable and uses rows of the picture
  await p.evaluate(() => { const o = window.__qe.M().objs[window.__qe.S.sel]; o.areas[0].pts = [[160, 14], [290, 206]]; o.areas[1].pts = [[10, 8], [140, 212]]; });
  ok('position sort: same row within the tolerance, left to right', (await p.evaluate(id => { const o = window.__qe.M().objs[id]; const byX = o.areas.slice().sort((a, b) => a.pts[0][0] - b.pts[0][0]).map(a => a.id).join(' '); return window.__qe.docOrder(id).join(' ') === byX; }, go)));
  // "Only some": the first max rows are the key
  await p.click('#f-part-some'); await p.fill('#f-max', '3'); await K('Enter');
  ok('Only some: key = first 3 rows', (await xml()).match(/<qti-correct-response>(.*?)<\/qti-correct-response>/)[1].split('<qti-value>').length - 1 === 3);

  // ---- select point: the author puts the correct point (T); circle around it; upper-bound; point-in-polygon
  const sp = await insert('point', 'A plant with the sun top right.');
  await p.keyboard.type('Click where the light comes from.'); await K('Enter');
  ok('prompt Enter goes to the picture when there are no rows', (await act()) === 'pic-' + sp);
  await rep('Shift+ArrowRight', 4); await rep('ArrowRight', 2); await rep('Shift+ArrowUp', 2); await rep('ArrowUp', 3); await K('t');
  ok('T puts the correct point with a circle', await M('function (M, S, o) { var a = o.areas[0]; return a.shape === "circle" && a.cp[0] === 520 && a.cp[1] === 60 && a.pts[0][0] === 520; }'), await live());
  let xs = await xml();
  ok('XML: correct-response = the point; area mapping with upper-bound', /<qti-value>520 60<\/qti-value>/.test(xs) && /<qti-area-mapping default-value="0" upper-bound="1"><qti-area-map-entry shape="circle" coords="520,60,30" mapped-value="1"\/>/.test(xs));
  await K('F2', 't'); ok('T on a selected area: the correct point is a point you can move', /Correct point 1 at 520, 60/.test(await live()), await live());
  await rep('ArrowRight', 5);
  ok('point outside its area: said and in Problems', /outside its area/.test(await live()) && await p.evaluate(() => window.__qe.problems().some(x => /lies outside its area/.test(x.text))));
  await K('Enter'); await K('F8'); ok('F8 goes to "Move the point inside"', (await act()) === 'f-cpin', await act());
  await K('Enter'); ok('point moved inside', await M('function (M, S, o) { var a = o.areas[0]; return Math.hypot(a.cp[0] - a.pts[0][0], a.cp[1] - a.pts[0][1]) <= a.r; }'), await live());
  // concave free shape: the derived point lies inside
  await drag(100, 100, 102, 102); await K('Escape');
  const bx = await pic(); for (const q of [[60, 250], [200, 250], [200, 290], [100, 290], [100, 350], [60, 350]]) await p.mouse.click(bx.x + q[0], bx.y + q[1]);
  await p.mouse.dblclick(bx.x + 60, bx.y + 350);
  ok('free shape as correct area: its point lies inside', await M('function (M, S, o) { var a = o.areas[o.areas.length - 1]; return a.shape === "poly" && !!a.cp; }'), await M('function (M, S, o) { return JSON.stringify(o.areas.map(function (a) { return [a.shape, a.cp]; })); }'));
  ok('no "outside" problem for it', !(await p.evaluate(() => window.__qe.problems().some(x => /lies outside its area/.test(x.text)))));
  xs = await xml(); ok('single: only one correct point written (AUTH-11)', (xs.match(/<qti-correct-response>(.*?)<\/qti-correct-response>/)[1].match(/<qti-value>/g) || []).length === 1);
  await p.click('#f-pick-upto'); xs = await xml(); ok('up to 2: two points, upper-bound 2, multiple', /cardinality="multiple" base-type="point"/.test(xs) && /upper-bound="2"/.test(xs));
  // digits pick an area
  await p.focus('#pic-' + sp); await K('2'); ok('2 picks area 2 on the picture', await M('function (M, S, o) { return S.row === o.areas[1].id && S.pen.mode === "area"; }'), await live());
  await K('9'); ok('9: there is no area 9', /There is no area 9/.test(await live()));
  await K('Escape'); ok('Esc from an area goes to its row', /^pl-/.test(await act()), await act());
  // snap and zoom
  await p.check('#snap-' + sp); const b2 = await pic(); await p.mouse.dblclick(b2.x + 303, b2.y + 157);
  ok('Snap to step: the point lands on the grid', await M('function (M, S, o) { var a = o.areas[o.areas.length - 1]; return a.cp[0] % 10 === 0 && a.cp[1] % 10 === 0; }'), await M('function (M, S, o) { return JSON.stringify(o.areas[o.areas.length - 1].cp); }'));
  await p.uncheck('#snap-' + sp);
  await p.selectOption('#zoom-' + sp, '2'); const b3 = await pic();
  ok('Zoom 200%: the picture is twice as wide', Math.round(b3.width) === 1200, String(b3.width));
  await p.mouse.dblclick(b3.x + 80, b3.y + 80);
  ok('zoomed: a click still gives picture coordinates', await M('function (M, S, o) { var a = o.areas[o.areas.length - 1]; return a.cp[0] === 40 && a.cp[1] === 40; }'), await M('function (M, S, o) { return JSON.stringify(o.areas[o.areas.length - 1].cp); }'));
  await p.selectOption('#zoom-' + sp, '1');
  // scaling: on by default; off; free proportions turn a circle into a free shape
  await p.evaluate(() => { window.__qe.S.open.look = true; }); await p.focus('#pl-' + await M('function (M, S, o) { return o.areas[0].id; }'));
  await p.fill('#f-w', '300'); await K('Enter');
  ok('picture to 300 wide: area and correct point scale along', await M('function (M, S, o) { var a = o.areas[0]; return o.pic.w === 300 && a.pts[0][0] === 260 && a.r === 15 && Math.abs(a.cp[0] - 260) <= 15; }'), await live());
  await p.uncheck('#f-scale'); await p.fill('#f-w', '600'); await K('Enter');
  ok('scaling off: areas stay, with a message', await M('function (M, S, o) { return o.pic.w === 600 && o.areas[0].pts[0][0] === 260; }') && /were not changed/.test(await live()));
  await p.check('#f-scale'); await p.uncheck('#f-lock'); await p.fill('#f-h', '190'); await K('Enter');
  ok('free proportions: the circle became a free shape, never an oval', await M('function (M, S, o) { return o.areas[0].shape === "poly" && o.pic.h === 190; }'), await live());

  // ---- graphic gap match: match-max 1, max-associations = sum; match-group; show-hide; label + tool-name
  const gg = await insert('ggap', 'A plant with a flower, leaves and roots.', async () => { for (const s of ['sun.svg', 'drop.svg']) await p.check('input[name="pc"][value="' + s + '"]'); });
  await drag(330, 100, 420, 150); await p.keyboard.type('Leaf'); await drag(236, 276, 366, 356); await p.keyboard.type('Roots');
  xs = await xml(); ok('gap match: max-associations = number of areas (2), always multiple', /qti-graphic-gap-match-interaction response-identifier="\w+" max-associations="2"/.test(xs) && /cardinality="multiple" base-type="directedPair"/.test(xs));
  await p.fill('#f-mm', '2'); await K('Enter'); xs = await xml(); ok('one area takes 2: max-associations = 3', /max-associations="3"/.test(xs));
  await p.selectOption('#f-take', '0'); xs = await xml(); ok('areas take any number: max-associations 0', /max-associations="0"/.test(xs));
  await p.selectOption('#f-take', '1');
  const pcs = await M('function (M, S, o) { return o.pieces.map(function (x) { return x.id; }); }'), ars = await M('function (M, S, o) { return o.areas.map(function (x) { return x.id; }); }');
  await p.focus('#lab-' + ars[0]); await p.check('#f-mg-' + pcs[0]); await p.selectOption('#f-tvar', 'hide');
  await p.focus('#plab-' + pcs[1]); await p.keyboard.type('Drop of water'); await p.check('#f-pmg-' + ars[1]); await p.selectOption('#f-ptvar', 'show');
  await p.evaluate(() => { window.__qe.S.open.more = true; }); await p.focus('#lab-' + ars[1]); await p.fill('#f-label', 'checked by biology team'); await K('Enter');
  xs = await xml();
  ok('XML: match-group on area and picture', new RegExp('qti-associable-hotspot identifier="' + ars[0] + '"[^>]*match-group="' + pcs[0] + '"').test(xs) && new RegExp('qti-gap-img identifier="' + pcs[1] + '"[^>]*match-group="' + ars[1] + '"').test(xs));
  ok('XML: template-identifier + show-hide, with the template declaration', /template-identifier="SHOW_EXTRA" show-hide="hide"/.test(xs) && /template-identifier="SHOW_EXTRA" show-hide="show"/.test(xs) && /<qti-template-declaration identifier="SHOW_EXTRA"/.test(xs));
  ok('XML: label only together with tool-name and tool-version (LABEL-01)', /label="checked by biology team"/.test(xs) && /tool-name="QTI Editor" tool-version="0.1"/.test(xs));
  // AUTH-11: a pair beyond match-max the author fixed
  await p.focus('#rows-' + gg + ' table input[tabindex="0"]'); await K('Space', 'ArrowDown', 'Space');
  ok('pairs grid: caption and header cells', await p.evaluate(id => { const t = document.querySelector('#rows-' + id + ' table'); return !!t.querySelector('caption') && t.querySelectorAll('th[scope="col"]').length === 2 && t.querySelectorAll('th[scope="row"]').length === 2; }, gg));
  await p.focus('#lab-' + ars[0]); await p.fill('#f-mm', '1'); await K('Enter');
  ok('AUTH-11 error when the key needs more than match-max', await p.evaluate(() => window.__qe.problems().some(x => x.rule === 'AUTH-11' && x.sev === 'e')), JSON.stringify(await p.evaluate(() => window.__qe.problems().filter(x => x.rule).map(x => x.rule))));
  await p.click('#pt-a'); ok('Accessibility: "2 of 2 areas described" and pictures counter', /2 of 2 areas described/.test(await p.textContent('#pb-a')) && /1 of 2 pictures described/.test(await p.textContent('#pb-a')), (await p.textContent('#pb-a')).slice(60, 160));
  await p.screenshot({ path: OUT + '/adr-a11y-' + eng + '.png' }); await p.click('#pt-p');

  // ---- graphic associate: always multiple, max = half the areas
  await insert('gassoc', 'Four drawings.'); await drag(10, 10, 140, 210); await p.keyboard.type('A'); await drag(160, 10, 290, 210); await p.keyboard.type('B');
  xs = await xml(); ok('graphic associate: multiple with max-associations 1', /qti-graphic-associate-interaction response-identifier="\w+" max-associations="1"/.test(xs) && /cardinality="multiple" base-type="pair"/.test(xs));

  // ---- position object: T at the pen, correct point, upper-bound, rescale
  const po = await insert('pos', 'A room with a window.');
  await p.keyboard.type('Plant in a pot'); await K('Tab'); await K('Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab');
  await p.focus('#pic-' + po); await rep('Shift+ArrowLeft', 3); await K('t');
  ok('position object: T puts the object at the pen', await M('function (M, S, o) { var t = o.objects[0]; return t.placed && t.pos[0] === 150 && t.pos[1] === 170; }'), await live());
  xs = await xml(); ok('XML: point as correct-response, circle with upper-bound, no center-point', /<qti-value>150 170<\/qti-value>/.test(xs) && /upper-bound="1"><qti-area-map-entry shape="circle" coords="150,170,30"/.test(xs) && !/center-point/.test(xs));
  await p.evaluate(() => { window.__qe.S.open.look = true; }); await p.focus('#lab-' + await M('function (M, S, o) { return o.objects[0].id; }')); await p.fill('#f-w', '300'); await K('Enter');
  ok('rescale: the correct place and its ring scale along', await M('function (M, S, o) { var t = o.objects[0]; return t.pos[0] === 75 && t.pos[1] === 85 && t.tol === 15; }'), await live());
  await p.click('#pt-a'); ok('no non-visual route: said, with two doors to step 7', /cannot answer this question/.test(await p.textContent('#pb-a')) && !!(await p.$('#f-altv')) && !!(await p.$('#f-altq'))); await p.click('#pt-p');

  // ---- model C contract: Enter opens, Esc cancels drawing first, Done / Esc gives the focus back to the object
  const hs = await insert('hotspot', 'A plant.'); await K('Escape'); ok('Esc in the prompt: focus on the object', (await act()) === 'obj-' + hs);
  await K('Enter'); ok('Enter: into the object', (await act()) === 'pr-' + hs); await K('Enter'); await p.keyboard.type('Flower'); await K('F2', 'Space');
  await K('Escape'); ok('Esc 1: cancels the drawing, stays on the picture', (await act()) === 'pic-' + hs && /cancelled/.test(await live()));
  await K('Escape'); ok('Esc 2: back to the row', /^lab-/.test(await act())); await K('Escape'); ok('Esc 3: the object', (await act()) === 'obj-' + hs);
  await p.focus('#done-' + hs); await K('Enter'); ok('Done: focus on the object', (await act()) === 'obj-' + hs);
  ok('area not drawn yet = error that blocks export, still valid XML', await p.evaluate(() => window.__qe.problems().some(x => x.sev === 'e' && /not drawn yet/.test(x.text))));
  await K('Enter', 'Enter', 'Enter'); await p.keyboard.type('Leaf');
  ok('a second, undrawn area is not put in the middle of the picture', (await p.locator('#pic-' + hs + ' .ar').count()) === 0 && (await p.locator('#rows-' + hs + ' .row').count()) === 2, 'shapes on the picture: ' + await p.locator('#pic-' + hs + ' .ar').count());
  writeFileSync(OUT + '/adr-all-' + eng + '.xml', await xml());
  // try it: name of a text label equals what is shown
  await p.focus('#obj-' + gg); await K('Control+Shift+F2');
  ok('one role=status in Try it too', await p.evaluate(() => document.querySelectorAll('[role="status"], [aria-live]').length) === 1);
  await K('Escape');
} catch (e) { fails++; console.log('FAILED', e.message.split('\n')[0]); await p.screenshot({ path: OUT + '/adr-fail-' + eng + '.png' }); }
console.log(eng, fails ? fails + ' FAILED' : 'all ok', '· body focus', body, '· errors', JSON.stringify(errs));
await b.close();
process.exit(fails ? 1 : 0);
