import { pw, AxeBuilder, serve, OUTDIR } from './lib.mjs';
const srv = await serve();
for (const eng of ['chromium', 'webkit']) {
const b = await pw[eng].launch(); const p = await (await b.newContext({ viewport: { width: 1300, height: 1000 } })).newPage();
await p.goto(srv.url); await p.waitForTimeout(200);
const k = async (x) => { await p.keyboard.press(x); await p.waitForTimeout(50); };
await p.focus('#insq'); await k('Enter'); await k('Enter'); await p.keyboard.type('Q'); await k('Enter'); await p.keyboard.type('Bean'); await k('Control+Enter'); await k('Enter'); await p.keyboard.type('Moss'); 
await p.evaluate(() => { const ps=[...document.querySelectorAll('#page > p.blk')]; const pp = ps[ps.length-1]; pp.focus(); });
await p.focus('#insq'); await k('Enter'); for (let i=0;i<4;i++) await k('ArrowDown'); await k('Enter'); await p.keyboard.type('M'); await k('Enter'); await p.keyboard.type('Leaf');
console.log('== ' + eng); console.log(await p.locator('#page').ariaSnapshot());
await b.close(); }
srv.close();
