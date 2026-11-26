const pw=require('playwright-core');
(async()=>{for(const n of ['chromium','webkit']){const b=await pw[n].launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/dist/index.html#b');await p.waitForTimeout(400);
await p.click('.mark >> nth=1');await p.waitForTimeout(200);
console.log(n,'after mouse click Mark correct: active=',await p.evaluate(()=>document.activeElement.tagName+'.'+document.activeElement.className),'pressed=',await p.getAttribute('.mark >> nth=1','aria-pressed'));
// mouse click on text entry then type
await p.click('.te');await p.keyboard.type('Z');console.log(n,'click on text entry + typing ->',await p.evaluate(()=>window.__editor.state.selection.constructor.name+' '+window.__editor.state.doc.child(1).textContent.slice(-25)));
await b.close()}})();
