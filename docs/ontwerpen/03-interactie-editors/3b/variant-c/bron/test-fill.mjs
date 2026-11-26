// Run from anywhere: node test-fill.mjs [chromium|webkit]. Output (XML, screenshots) goes to ./out (not committed).
import { mkdirSync as __mk } from 'node:fs';
import { fileURLToPath as __f } from 'node:url';
const ROOT = new URL('../../../../../../', import.meta.url);
const OUT = __f(new URL('./out', import.meta.url)); __mk(OUT, { recursive: true });
import { createRequire } from 'node:module';
import fs from 'node:fs';
const require = createRequire(new URL('node_modules/.pnpm/playwright@1.65.1/node_modules/playwright/', ROOT));
const pw = require('playwright');
const D = OUT;
const b = await pw[process.argv[2] || 'chromium'].launch();
const p = await b.newPage({ viewport: { width: 1320, height: 1100 } });
const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(new URL('../index.html', import.meta.url).href);
await p.screenshot({ path: D + '/s0.png' });
await p.click('#fill-all');
fs.writeFileSync(D + '/fill.xml', await p.evaluate(() => window.__qe.xml()));
await p.screenshot({ path: D + '/s1.png' });
for (const i of [1,2,3,4,5]) { await p.evaluate(i => document.querySelectorAll('.obj')[i].scrollIntoView(), i); await p.screenshot({ path: D + '/s1-' + i + '.png' }); }
console.log('errors', errs);
await b.close();
