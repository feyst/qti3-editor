// Run from anywhere: node test-mouse.mjs [chromium|webkit]. Output (XML, screenshots) goes to ./out (not committed).
import { mkdirSync as __mk } from 'node:fs';
import { fileURLToPath as __f } from 'node:url';
const ROOT = new URL('../../../../../../', import.meta.url);
const OUT = __f(new URL('./out', import.meta.url)); __mk(OUT, { recursive: true });
// mouse gestures: double-click = circle, clicks = free shape, close on first point, drag area, drag point, midpoint
import { createRequire } from 'node:module';
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
const D = OUT;
const eng = process.argv[2] || 'chromium';
const b = await pw[eng].launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
p.setDefaultTimeout(4000);
const errs = []; p.on('pageerror', e => errs.push(String(e)));
await p.goto(new URL('../index.html', import.meta.url).href);
await p.click('#insq'); await p.click('[data-g="hotspot"]'); await p.fill('#bg-alt', 'A plant.'); await p.click('#dlg-ok');
const o = await p.evaluate(() => window.__qe.S.sel);
const areas = () => p.evaluate(id => JSON.stringify(window.__qe.M().objs[id].areas.map(a => [a.shape, a.pts, a.shape === 'circle' ? a.r : '', a.placed])), o);
const box = async () => { await p.evaluate(id => document.getElementById('pic-' + id).scrollIntoView({ block: 'center' }), o); return p.locator('#pic-' + o + ' > svg').boundingBox(); };
const at = async (x, y) => { const bx = await box(); return [bx.x + x, bx.y + y]; };
const click = async (x, y) => { const q = await at(x, y); await p.mouse.click(q[0], q[1]); };
const drag = async (x0, y0, x1, y1) => { const a = await at(x0, y0); await p.mouse.move(a[0], a[1]); await p.mouse.down(); await p.mouse.move((a[0] + a[0] + x1 - x0) / 2, (a[1] + a[1] + y1 - y0) / 2, { steps: 3 }); await p.mouse.move(a[0] + x1 - x0, a[1] + y1 - y0, { steps: 3 }); await p.mouse.up(); };
const live = async () => { await p.waitForTimeout(60); return p.textContent('#live'); };
try {
  let q = await at(300, 100); await p.mouse.dblclick(q[0], q[1]); console.log('dblclick:', await live(), await areas());
  await p.keyboard.type('Flower');
  await click(200, 150); await click(400, 150); await click(400, 210); await click(200, 210); console.log('4 clicks, hint:', await p.textContent('#hint-' + o));
  q = await at(200, 210); await p.mouse.dblclick(q[0], q[1]); console.log('poly by dblclick:', await live()); await p.keyboard.type('Leaves');
  await click(240, 270); await click(360, 270); await click(360, 350); await click(240, 350); await click(241, 271); console.log('poly closed on first point:', await live()); await p.keyboard.type('Roots');
  console.log(await areas());
  await drag(300, 310, 320, 320); console.log('drag area 3:', await p.textContent('#sb-msg'), await areas());
  await drag(260, 280, 250, 260); console.log('drag point 1 of area 3:', await areas());   // handle at first point (240+20, 270+10 after move)
  const mids = await p.locator('#pic-' + o + ' .mid').count(); console.log('midpoint handles:', mids);
  const m = await p.locator('#pic-' + o + ' .mid').first().boundingBox(); await p.mouse.click(m.x + m.width / 2, m.y + m.height / 2); console.log('after midpoint click:', await areas());
  await click(50, 50); await p.keyboard.press('Escape'); console.log('stray click + Esc:', await live(), (await areas()).length > 0);
  await click(60, 60); await p.focus('#lab-A1'); await p.waitForTimeout(50); console.log('stray click then leave: pen', await p.evaluate(() => JSON.stringify(window.__qe.S.pen)));
  await p.screenshot({ path: `${D}/mouse-${eng}.png` });
} catch (e) { console.log('FAILED', e.message.split('\n')[0]); await p.screenshot({ path: `${D}/fail7-${eng}.png` }); }
console.log('errors', errs);
await b.close();
