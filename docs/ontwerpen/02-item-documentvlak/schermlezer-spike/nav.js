const pw=require('playwright-core');
(async()=>{const b=await pw[process.env.SPIKE_BROWSER||'chromium'].launch({});for(const v of ['a','b','c']){const p=await b.newPage({viewport:{width:1000,height:800}});await p.goto('file://'+process.cwd()+'/dist/index.html#'+v);await p.waitForTimeout(500);
const info=()=>p.evaluate(()=>{const s=window.__editor.state.selection;const $f=s.$from;const path=[];for(let d=1;d<=$f.depth;d++)path.push($f.node(d).type.name);return s.constructor.name+' in ['+path.join('>')+'] '+(s.node?s.node.type.name:'')+' active='+document.activeElement.tagName+'.'+(document.activeElement.className||'')});
// caret at start of last paragraph
await p.evaluate(()=>{const e=window.__editor;const d=e.state.doc;let pos=0;d.forEach((n,o)=>{pos=o});e.commands.setTextSelection(pos+1);e.view.focus()});
console.log('\n',v,'start of last paragraph:',await info());
const seq=[];for(let i=0;i<7;i++){await p.keyboard.press('ArrowUp');seq.push(await info())}
console.log(seq.map((s,i)=>'  Up'+(i+1)+' '+s).join('\n'));
// from heading down
await p.evaluate(()=>{window.__editor.commands.setTextSelection(1);window.__editor.view.focus()});
const s2=[];for(let i=0;i<8;i++){await p.keyboard.press('ArrowDown');s2.push(await info())}
console.log(s2.map((s,i)=>'  Down'+(i+1)+' '+s).join('\n'));
await p.close()}await b.close()})();
