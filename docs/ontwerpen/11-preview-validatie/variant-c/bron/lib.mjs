// Shared set-up of the tests: Playwright from the repo, the page, a keyboard helper that watches the focus.
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const ROOT = new URL('../../../../../', import.meta.url);
export const OUT = fileURLToPath(new URL('./out', import.meta.url)); mkdirSync(OUT, { recursive: true });
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
export const axeSrc = () => readFileSync(new URL('node_modules/.pnpm/axe-core@4.14.1/node_modules/axe-core/axe.min.js', ROOT), 'utf8');
export async function open(eng) {
  const b = await pw[eng].launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 1100 } });
  p.setDefaultTimeout(4000);
  const errs = []; p.on('pageerror', e => { if (!/XMLHttpRequest cannot load file/.test(String(e))) errs.push(String(e)); });
  await p.goto(new URL('../index.html', import.meta.url).href);
  const st = { fails: 0, body: 0, keys: 0 };
  const ok = (name, cond, extra) => { if (!cond) st.fails++; console.log((cond ? 'ok   ' : 'FAIL ') + name + (extra ? '  — ' + extra : '')); };
  const act = () => p.evaluate(() => { const a = document.activeElement; return !a || a === document.body ? 'BODY' : (a.id || a.tagName); });
  // every key is checked: the focus may never fall on body (Tab past the first or last control of the page is the browser's)
  const K = async (...ks) => { for (const k of ks) { const edge = await p.evaluate(() => { const f = [...document.querySelectorAll('button, input, select, textarea, [tabindex="0"]')].filter(e => e.offsetParent && e.tabIndex >= 0); return document.activeElement === f[0] || document.activeElement === f[f.length - 1]; }); const from = await act(); await p.keyboard.press(k); st.keys++; if ((await act()) === 'BODY') { await p.waitForTimeout(40); if ((await act()) === 'BODY' && !(/Tab$/.test(k) && edge)) { st.body++; console.log('  !!BODY after ' + k + ' from ' + from); } } } };
  const T = s => p.keyboard.type(s);
  const live = async () => { await p.waitForTimeout(90); return p.textContent('#live'); };
  const tabTo = async (pred, back) => { for (let i = 0; i < 200; i++) { if (await p.evaluate(pred)) return; await K(back ? 'Shift+Tab' : 'Tab'); } throw new Error('tabTo failed: ' + pred); };
  const xml = () => p.evaluate(() => window.__qe.xml());
  const M = (f, arg) => p.evaluate(new Function('arg', 'var M = window.__qe.M(), S = window.__qe.S; return (' + f + ')(M, S, arg);'), arg);
  return { b, p, errs, st, ok, act, K, T, live, tabTo, xml, M };
}
