// Walks the six paths of brief 11 through the real UI, mostly by keyboard, in Chromium or WebKit.
// Usage: node paths.mjs chromium|webkit   (saved XML to $OUT, default <tmpdir>/qti3-11-variant-b)
import { fileURLToPath, pathToFileURL } from 'url';
import path from 'path';
import fs from 'fs';
import os from 'os';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const PNPM = path.join(path.resolve(HERE, '../../../../..'), 'node_modules/.pnpm');
const { chromium, webkit } = await import(pathToFileURL(path.join(PNPM, 'playwright@1.65.1/node_modules/playwright/index.mjs')).href);
const URL = pathToFileURL(path.resolve(HERE, '../index.html')).href;
const ENGINE = process.argv[2] === 'webkit' ? 'webkit' : 'chromium';
const OUT = process.env.OUT || path.join(os.tmpdir(), 'qti3-11-variant-b');
fs.mkdirSync(OUT, { recursive: true });
const b = await (ENGINE === 'webkit' ? webkit : chromium).launch();
const ctx = await b.newContext({ viewport: { width: 1340, height: 1100 } }); const p = await ctx.newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
let fail = 0; let n = 0;
const ok = (name, cond, extra = '') => { n++; if (cond) console.log('PASS', name); else { fail++; console.log('FAIL', name, extra); } };
const ev = (f, a) => p.evaluate(f, a);
const key = async (k, t = 120) => { await p.keyboard.press(k); await p.waitForTimeout(t); };
const text = (s) => p.locator(s).innerText();
const choice = (id) => p.locator(`#pvhost qti-simple-choice[identifier="${id}"]`);
const openQ = async (title) => { await p.locator('#pkglist [role="option"]', { hasText: title }).click(); await p.waitForTimeout(150); };

// ===== Start =====
await p.goto(URL); await p.waitForTimeout(500);
ok('opens with 6 questions', (await p.locator('#pkglist [role="option"]').count()) === 6);
ok('Bees 1 has no problems', /No problems/.test(await text('#proof')));

// ===== Path 1: multiple choice, wrong twice, then right, then the right answer =====
await key('Control+F2', 600);
ok('p1 Ctrl+F2 opens Try as student', await ev(() => S.mode === 'try') && (await p.locator('#pvhost qti-simple-choice').count()) === 4);
ok('p1 defaults: 1 attempt, feedback, review and right answer on (ADR 0015)', (await p.locator('#st-att').inputValue()) === '1' && (await p.locator('#st-fb').inputValue()) === '1' && await p.locator('#st-rev').isChecked() && await p.locator('#st-sol').isChecked());
ok('p1 says it is one player', /one player: Citolab qti-components/.test(await text('#pvdesk')));
await p.locator('#st-att').focus(); await p.selectOption('#st-att', '3'); await p.waitForTimeout(400);
ok('p1 3 attempts', /Attempt 1 of 3/.test(await text('#pvbar')));
await choice('A').click(); await p.waitForTimeout(100); await key('Control+Enter', 400);
ok('p1 attempt 1 wrong: score 0, feedback WRONG', /Score 0 of 1/.test(await text('#whbody')) && /Shown · WRONG/.test(await text('#whbody')));
ok('p1 the player shows the engine\'s feedback', await ev(() => { const it = playerItem(); return [...it.querySelectorAll('qti-feedback-block')].filter((f) => f.showStatus === 'on').map((f) => f.getAttribute('identifier')).join() === 'WRONG'; }));
await choice('B').click(); await p.waitForTimeout(100); await key('Control+Enter', 400);
ok('p1 attempt 2 wrong', /Attempt 3 of 3/.test(await text('#pvbar')) && await ev(() => pvOf(cur()).log[1].answer === 'RESPONSE: B' && pvOf(cur()).log[1].score === '0'));
await choice('C').click(); await p.waitForTimeout(100); await key('Control+Enter', 400);
ok('p1 attempt 3 right: score 1, finished', /Score 1 of 1/.test(await text('#whbody')) && /finished/.test(await text('#pvbar')));
ok('p1 no difference between player and engine', (await p.locator('.differ').count()) === 0);
ok('p1 focus goes to the right answer button', await ev(() => document.activeElement.dataset.ph === 'solution'));
await key('Enter', 300);
ok('p1 right answer: C, cannot be changed', await ev(() => pvOf(cur()).phase === 'solution' && playerItem().readonly === true && JSON.stringify(playerItem().variables.find((v) => v.identifier === 'RESPONSE').value) === '"C"'));
ok('p1 path ticked', await ev(() => !!S.done.p1));
await p.locator('#pvbar [data-ph="review"]').click(); await p.waitForTimeout(200);
ok('p1 review shows the student\'s own last answer', await ev(() => pvOf(cur()).phase === 'review' && JSON.stringify(playerItem().variables.find((v) => v.identifier === 'RESPONSE').value) === '"C"'));
// no feedback after the last attempt; seen as scorer; show hidden
await p.selectOption('#st-att', '1'); await p.waitForTimeout(400);
await p.selectOption('#st-fb', '0'); await p.waitForTimeout(200);
await choice('A').click(); await key('Control+Enter', 400);
ok('p1 "No feedback": feedback hidden after the last attempt', /Hidden by the setting/.test(await text('#whbody')) && await ev(() => playerItem().classList.contains('pv-nofb')));
await p.selectOption('#st-fb', '1'); await p.waitForTimeout(200);
await p.selectOption('#st-view', 'scorer'); await p.waitForTimeout(400);
ok('p1 seen as scorer: the scorer note shows', await ev(() => { const r = playerItem().querySelector('qti-rubric-block'); return r && getComputedStyle(r).display !== 'none'; }));
await p.selectOption('#st-view', 'candidate'); await p.waitForTimeout(300);
await key('Control+Shift+8', 300);
ok('p1 Show hidden: hidden feedback as hidden text', await ev(() => [...playerItem().querySelectorAll('[data-pv-hidden]')].map((f) => f.getAttribute('data-pv-hidden')).join('|').includes('feedback RIGHT')));
await key('Control+Shift+8', 200);

// ===== Path 2: feedback that never appears (FB-01 when tried) =====
await key('Escape', 300);
ok('p2 Esc goes back to editing', await ev(() => S.mode === 'edit'));
await openQ('Bees 2');
ok('p2 Bees 2: 2 warnings, found when tried', /2 warnings/.test(await text('#proof')) && /When tried \(2\)/.test(await text('#dock')));
await p.locator('[data-filter="tried"]').click(); await p.waitForTimeout(100);
await key('F8', 200);
ok('p2 F8 selects the first one', await ev(() => !!S.sel));
await key('F8', 200);
const fbRow = await ev(() => problemsOf(cur()).find((r) => r.key === S.sel));
ok('p2 FB-01: never appeared in the tries', fbRow.ruleId === 'FB-01' && /never appeared in 7 tries/.test(fbRow.text));
ok('p2 why: the rule runs before SCORE has a value', /When rule 1 runs, SCORE has no score yet: SCORE gets its value in rule 2/.test(await text('.prow.sel')));
ok('p2 the feedback is marked on the page', (await p.locator('#desk .fbox.sqb-warning').count()) === 1);
await p.locator('.prow.sel [data-fix]').first().focus(); await key('Enter', 400);
ok('p2 fixed: FB-01 gone, rule order changed', await ev(() => !problemsOf(cur()).some((r) => r.ruleId === 'FB-01')) && /^SCORE becomes/.test((await text('#scbody .rules li:first-child'))));
ok('p2 path ticked', await ev(() => !!S.done.p2));
await key('Control+F2', 600);
await choice('A').click(); await p.waitForTimeout(100); await key('Control+Enter', 400);
ok('p2 half right now shows PARTIAL', /Shown · PARTIAL/.test(await text('#whbody')) && /Score 0.5 of 1/.test(await text('#whbody')));

// ===== Path 5 (same question): too few answers when answers are checked =====
await p.locator('#pvstart').click(); await p.waitForTimeout(400);
await p.selectOption('#st-val', '1'); await p.waitForTimeout(200);
await choice('A').click(); await p.waitForTimeout(100); await key('Control+Enter', 400);
ok('p5 not sent: the student sees the author\'s message', /The student sees “Choose two animals\.”/.test(await text('#pvfoot')));
ok('p5 the attempt does not count', await ev(() => pvOf(cur()).log.length === 0) && /Attempt 1 of 1/.test(await text('#pvbar')));
ok('p5 the check comes from rp.checkResponses (min-choices)', await ev(() => pvOf(cur()).vmsg[0].kind === 'min-choices'));
ok('p5 path ticked', await ev(() => !!S.done.p5));
await choice('C').click(); await p.waitForTimeout(100); await key('Control+Enter', 400);
ok('p5 two answers are sent: score 1', /Score 1 of 1/.test(await text('#whbody')) && (await p.locator('.vmsg').count()) === 0);

// ===== Path 3: draw five times, lock a value, the draw fails =====
await key('Escape', 300); await openQ('Bees 3'); await key('Control+F2', 600);
const a0 = await ev(() => fmtV(pvOf(cur()).tpl.templateValues.a));
const printed = () => ev(() => [...playerItem().querySelectorAll('qti-printed-variable')].map((x) => x.shadowRoot.textContent.trim()).join(','));
ok('p3 the player shows the engine\'s draw', (await printed()).startsWith(a0 + ','), await printed());
for (let i = 0; i < 5; i++) await key('F9', 250);
const draws = await ev(() => pvOf(cur()).draws.map((d) => `${d.vals.a},${d.vals.b}`));
ok('p3 five more draws, different values', draws.length === 6 && new Set(draws).size >= 4, draws.join(' '));
ok('p3 every draw meets a × b ≥ 20', draws.every((x) => x.split(',').reduce((m, v) => m * Number(v), 1) >= 20));
const aNow = await ev(() => fmtV(pvOf(cur()).tpl.templateValues.a)); const bNow = await ev(() => fmtV(pvOf(cur()).tpl.templateValues.b));
await p.locator('#pvhost qti-text-entry-interaction').click(); await p.keyboard.type(String(Number(aNow) * Number(bNow))); await key('Control+Enter', 400);
ok('p3 the right answer of this draw scores 1', /Score 1/.test(await text('#whbody')));
await p.locator('[data-lock="a"]').click(); await p.waitForTimeout(300);
ok('p3 a is locked at its value', (await p.locator('[data-lockv="a"]').inputValue()) === aNow);
await key('F9', 300);
ok('p3 draw again keeps the lock', await ev(() => fmtV(pvOf(cur()).tpl.templateValues.a)) === aNow);
await p.locator('[data-lockv="a"]').fill('2'); await p.locator('[data-lockv="a"]').press('Tab'); await p.waitForTimeout(400);
ok('p3 a = 2: no values in 100 draws, the reason shown', /No values found in 100 draws: with a = 2, the condition a × b ≥ 20 cannot be met/.test(await text('.drawfail')));
ok('p3 default values used', /a = 4, b = 6/.test(await text('.drawfail')) && (await printed()) === '4,6');
ok('p3 path ticked', await ev(() => !!S.done.p3));
await p.locator('#st-unlock').click(); await p.waitForTimeout(300);
ok('p3 unlock all: draws again', (await p.locator('.drawfail').count()) === 0);

// ===== Path 4: read aloud and glossary =====
await key('Escape', 300); await openQ('Bees 4'); await key('Control+F2', 600);
ok('p4 the catalog is not shown as text', await ev(() => getComputedStyle(playerItem().querySelector('qti-catalog-info')).display === 'none'));
await p.selectOption('#st-student', 'readgloss'); await p.waitForTimeout(200);
const bal = await text('#pvbal');
ok('p4 the voice reads each block', /The voice reads: “Bees carry pollen from flower to flower\.”/.test(bal));
ok('p4 spoken text instead of the written text', /small basket made of hairs/.test(bal));
ok('p4 glossary for “pollen”', /Glossary · “pollen” · English/.test(bal) && /fine yellow powder/.test(bal));
await p.selectOption('#st-lang', 'nl'); await p.waitForTimeout(200);
ok('p4 glossary in Dutch', /stuifmeel/.test(await text('#pvbal')));
await p.selectOption('#st-student', 'sr'); await p.waitForTimeout(200);
ok('p4 a screen reader reads “(Figure 2)” (only read-aloud skips it)', !/Skipped/.test(await text('#pvbal')));
await p.selectOption('#st-student', 'read'); await p.waitForTimeout(200);
ok('p4 path ticked', await ev(() => !!S.done.p4));

// ===== Adaptive: try again, a hint that does not count, completionStatus =====
await key('Escape', 300); await openQ('Bees 5'); await key('Control+F2', 600);
ok('a: adaptive, attempts setting does not apply', /Adaptive question/.test(await text('#pset')));
await p.locator('#pvhost qti-text-entry-interaction').click(); await p.keyboard.type('4'); await key('Control+Enter', 400);
ok('a: wrong: try again', /Shown · TRY/.test(await text('#whbody')) && /not said/.test(await text('#whbody')));
await p.locator('#pvhost qti-end-attempt-interaction').click(); await p.waitForTimeout(400);
ok('a: hint through the end-attempt button, does not count', /Shown · HINT/.test(await text('#whbody')) && /does not count/.test(await text('#whbody')));
await p.locator('#pvhost qti-text-entry-interaction').click(); await p.keyboard.press('Control+A'); await p.keyboard.type('6'); await key('Control+Enter', 400);
ok('a: right: finished, completionStatus completed', /finished/.test(await text('#whbody')) && await ev(() => pvOf(cur()).session.completionStatus === 'completed'));

// ===== Path 6: 30 problems, F8 through the errors, fix three =====
await key('Escape', 300); await openQ('Bees 6');
ok('p6 30 problems and 1 update', await ev(() => problemsOf(cur()).filter((r) => r.layer !== 'update').length === 30 && problemsOf(cur()).filter((r) => r.layer === 'update').length === 1));
ok('p6 20 errors, 10 warnings', /20 errors, 10 warnings/.test(await text('#proof')));
ok('p6 three layers in one list', await ev(() => ['xsd', 'rule', 'update'].every((l) => problemsOf(cur()).some((r) => r.layer === l)) && problemsOf(cur()).some((r) => r.tried)));
ok('p6 squiggles on the page', (await p.locator('#desk .sq-error, #desk .sqb-error').count()) >= 5 && (await p.locator('#desk .sq-warning, #desk .sqb-warning').count()) >= 3);
await p.locator('[data-filter="error"]').click(); await p.waitForTimeout(100);
ok('p6 grouped by rule (more than 12)', (await p.locator('#plist .pgh').count()) >= 2);
for (let i = 0; i < 3; i++) {
  await key('F8', 200);
  const sel = await ev(() => problemsOf(cur()).find((r) => r.key === S.sel));
  ok(`p6 F8 ${i + 1}: an error with a fix (${sel.ruleId})`, sel.sev === 'error' && sel.fixes.length > 0);
  if (i === 1) { ok('p6 the place is marked on the page', (await p.locator('#desk .is-target').count()) === 1); }
  await key('Tab', 60); await key('Enter', 300);
  if (await p.locator('#scrim').isVisible()) { ok('p6 describe the picture: a dialog asks for the text', await ev(() => document.activeElement.id === 'ask-v')); await p.keyboard.type('A bee on a lavender flower'); await key('Enter', 300); }
  ok(`p6 fix ${i + 1}: focus stays in the list`, await ev(() => !!document.activeElement.closest('#plist')));
}
ok('p6 17 errors left', /17 errors/.test(await text('#proof')));
ok('p6 path ticked', await ev(() => !!S.done.p6));
await key('Control+z', 300);
ok('p6 Ctrl+Z undoes the last fix', /18 errors/.test(await text('#proof')));
await p.locator('[data-filter="update"]').click(); await p.waitForTimeout(100);
ok('p6 updates are their own kind', /QTI 3\.0\.0/.test(await text('#plist')) && (await p.locator('#plist .prow').count()) === 1);
await p.locator('[data-filter="warning"]').click(); await p.waitForTimeout(100);
const w0 = await ev(() => counts(problemsOf(cur()).filter((r) => !S.ignored.has(r.key))).warning);
await p.locator('#plist .ptog').first().click(); await p.waitForTimeout(100); await p.locator('.prow.sel [data-ign]').click(); await p.waitForTimeout(100);
ok('p6 Ignore a warning', /9 warnings/.test(await text('#proof')) && w0 === 10);
await p.locator('[data-filter="all"]').click();
const why = await p.locator('#plist .prow').first();
ok('p6 Why links to the spec paragraph', await ev(() => { const r = problemsOf(cur()).find((x) => x.ruleId === 'AUTH-02'); return r.specRef.length > 0; }));
// the XSD layer has a fix too: put feedback text in a content body
await ev(() => { for (const r of problemsOf(cur()).filter((x) => x.layer === 'xsd')) { const f = r.fixes[0]; if (f) applyFix(cur(), f); } render(); });
ok('p6 XSD problems fixed', await ev(() => !problemsOf(cur()).some((r) => r.layer === 'xsd')));

// ===== Scale: 200 questions =====
await p.locator('#openbank').click(); await p.waitForTimeout(800);
ok('s 200 questions, 60 listed', (await p.locator('#pkglist [role="option"]').count()) === 60 && /and 140 more/.test(await text('#pkgbody')));
await p.locator('[data-scope="pkg"]').click(); await p.waitForTimeout(300);
ok('s whole package grouped by rule', (await p.locator('#plist .ruleg').count()) >= 4 && /AUTH-02/.test(await text('#plist')));
await p.locator('#plist [data-pg]').first().click(); await p.waitForTimeout(100);
ok('s a group opens to its questions', (await p.locator('#plist [data-open]').count()) > 0);
await p.locator('#pkgtry').click(); await p.waitForTimeout(4000);
ok('s every question tried (layer 3)', await ev(() => !!S.pkgFull) && /When tried/.test(await text('#plist')));
await p.locator('#plist [data-open]').first().click(); await p.waitForTimeout(200);
ok('s a question opens from the list', await ev(() => S.scope === 'doc' && W.cur.id.startsWith('bank-')));
await key('Control+s', 2500);
ok('s Ctrl+S: full check, saving goes on', /Saved Question bank\.zip\. Full check/.test(await text('#sb-msg')));
await p.locator('#pkgfilter').fill('Bank 17 '); await p.waitForTimeout(150);
ok('s filter finds a question', (await p.locator('#pkglist [role="option"]').count()) === 1);
await key('F6', 100); await key('F6', 100);
ok('s F6 moves between panes', await ev(() => !!document.activeElement.closest('#desk, #plist, #scbody, #pkglist')));

// ===== the saved XML =====
await p.locator('#openbank').click(); await p.waitForTimeout(400);
// redo the fixes of paths 2 and 6 on the fresh package, through the same actions
await ev(async () => { await FILL['2'](); await FILL['6'](); });
await p.waitForTimeout(1500);
await ev(() => { const d = docOf('bees-6'); for (const r of problemsOf(d).filter((x) => x.layer === 'xsd')) applyFix(d, r.fixes[0]); });
// bees-6 is saved with the errors it still has (ADR 0022); the copy "-fixed" has every fix applied
const left = await ev(() => { const d = docOf('bees-6'); for (let k = 0; k < 60; k++) { const r = problemsOf(d).find((x) => x.fixes.length && x.sev === 'error'); if (!r) break; const f = r.fixes[0]; applyFix(d, f, f.ask ? 'A bee' : undefined); } return problemsOf(d).filter((x) => x.sev === 'error').map((x) => x.ruleId); });
ok('x bees-6 after every fix: only errors without a fix are left', left.every((r) => ['RP-02', 'EXPR-01', 'AUTH-01'].includes(r)), left.join());
const saved = await ev(() => window.__savedXML());
const six = saved.find((s) => s.id === 'bees-6'); six.id = 'bees-6-fixed';
for (const s of saved) fs.writeFileSync(path.join(OUT, `${ENGINE}-${s.id}.xml`), s.xml);
ok('x saved XML of 6 questions, written as QTI 3.0.1', saved.length === 6 && saved.every((s) => s.xml.includes('imsqti_asiv3p0p1_v1p0.xsd')));
ok('x no console errors', errors.length === 0, errors.join(' | '));
ok('All paths ticked', await ev(() => ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'].every((k) => S.done[k])), await ev(() => JSON.stringify(S.done)));
console.log(`${ENGINE}: ${n} checks, ${fail} failures`);
await b.close();
process.exit(fail ? 1 : 0);
