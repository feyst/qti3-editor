const pw=require('playwright-core');const fs=require('fs');
const axe=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
const BROWSER=process.env.SPIKE_BROWSER||'chromium';
const url=v=>'file://'+process.cwd()+'/dist/index.html#'+v;
const D=p=>p.evaluate(()=>{const e=document.activeElement;if(!e)return'null';const lbl=(e.getAttribute('aria-label')||e.textContent||'').trim().replace(/\s+/g,' ').slice(0,48);return e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'&&e.className?'.'+e.className.split(' ')[0]:'')+' "'+lbl+'"'});
const sel=p=>p.evaluate(()=>{const s=getSelection();const e=window.__editor.state.selection;return e.constructor.name+' '+(e.node?e.node.type.name:'')+' from='+e.from});
async function axTree(p){const c=await p.context().newCDPSession(p);await c.send('Accessibility.enable');const {nodes}=await c.send('Accessibility.getFullAXTree');
 const byId=new Map(nodes.map(n=>[n.nodeId,n]));
 const root=nodes.find(n=>n.role&&n.role.value==='document'||0);
 // find node for #page .ProseMirror
 const {root:dr}=await c.send('DOM.getDocument');const {nodeId}=await c.send('DOM.querySelector',{nodeId:dr.nodeId,selector:'.ProseMirror'});
 const {node:pm}=await c.send('DOM.describeNode',{nodeId});const start=nodes.find(n=>n.backendDOMNodeId===pm.backendNodeId);
 const out=[];(function walk(n,d){if(!n)return;const role=n.role&&n.role.value;const name=n.name&&n.name.value;const rd=(n.properties||[]).find(x=>x.name==='roledescription');
  if(!n.ignored&&!['none','generic','InlineTextBox','LineBreak'].includes(role)||(role==='generic'&&0))out.push('  '.repeat(d)+role+(name?' "'+String(name).slice(0,60)+'"':'')+(rd?' ['+rd.value.value+']':''));
  for(const id of n.childIds||[])walk(byId.get(id),d+(n.ignored||['none','generic'].includes(role)?0:1))})(start,0);
 return out;}
(async()=>{const b=await pw[BROWSER].launch();const res={};
for(const v of ['a','b','c']){const ctx=await b.newContext({viewport:{width:1000,height:800}});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(url(v));await p.waitForTimeout(500);
 console.log('\n==================== VARIANT',v,BROWSER,'errors:',errs);
 // axe
 await p.addScriptTag({content:axe});
 const r=await p.evaluate(()=>axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag22aa','best-practice']}));
 console.log('axe violations:',r.violations.map(x=>x.impact+' '+x.id+'('+x.nodes.length+')').join(', ')||'none');
 for(const x of r.violations)console.log('   ',x.id,x.nodes.slice(0,2).map(n=>n.target.join(' ')+' :: '+(n.failureSummary||'').split('\n')[1]).join(' | '));
 if(BROWSER==='chromium'){console.log('AX tree of editor:');console.log((await axTree(p)).join('\n'))}else{console.log('ARIA snapshot of editor:');console.log(await p.locator('.ProseMirror').ariaSnapshot())}
 const log=async(l)=>console.log('  '+l.padEnd(30),(await D(p)).padEnd(70),'|',await sel(p));
 const ann=async()=>{await p.waitForTimeout(120);return p.evaluate(()=>document.getElementById('announce').textContent)};
 console.log('KEYBOARD');
 await p.focus('#before');await p.keyboard.press('Tab');await log('Tab from before page');
 // into paragraph then caret passes text-entry
 await p.evaluate(()=>{const e=window.__editor;let pos=0;e.state.doc.descendants((n,p)=>{if(n.type.name==='textEntry')pos=p;});e.commands.setTextSelection(pos);e.view.focus()});
 await p.keyboard.press('ArrowRight');await log('ArrowRight over text entry');await p.keyboard.press('ArrowRight');await log('ArrowRight again');await p.keyboard.type('X');
 console.log('  typed after text entry ->',await p.evaluate(()=>window.__editor.getText().includes('in the process')?window.__editor.state.doc.child(1).textContent.slice(-20):'?'));
 await p.keyboard.press('Backspace');await p.keyboard.press('Backspace');await p.keyboard.press('Backspace');
 console.log('  Backspace x3 deletes text entry? ->',await p.evaluate(()=>{let n=0;window.__editor.state.doc.descendants(x=>{if(x.type.name==='textEntry')n++});return n===0?'yes (entry removed)':'no'}));
 await p.evaluate(()=>window.__editor.commands.undo());await p.evaluate(()=>window.__editor.commands.undo());
 // go to object
 await p.evaluate(()=>{const e=window.__editor;let pos=-1;e.state.doc.forEach((n,o)=>{if(n.type.name==='paragraph'&&pos<0&&o>10)pos=o});e.commands.setTextSelection(e.state.doc.child(1).nodeSize+e.state.doc.child(0).nodeSize-1);e.view.focus()});
 await log('caret at end of paragraph 1');
 await p.keyboard.press('ArrowDown');await log('ArrowDown into object');
 if(v!=='c'){await p.keyboard.press('Escape');await log('Escape (select object)');console.log('    announce:',await ann());}
 else{await log('(atom: selection after ArrowDown)')}
 await p.keyboard.press('Enter');await log('Enter (edit object)');
 if(v==='c'){console.log('    announce:',await ann());await p.keyboard.type(' now');await p.keyboard.press('Escape');await log('Esc in panel -> back');}
 else{await p.keyboard.type('!');await p.keyboard.press('Tab');await log('Tab (next control)');await p.keyboard.press('Shift+Tab');}
 if(v!=='c'){
  // mark correct via keyboard
  const mk=p.locator('.mark').nth(1);await mk.focus();await log('focus Mark correct B');await p.keyboard.press('Enter');await log('Enter on Mark correct');console.log('    announce:',await ann(),'| pressed:',await mk.getAttribute('aria-pressed'),'| name:',await mk.getAttribute('aria-label'));
  await p.keyboard.press('Escape');await log('Esc while on button (no effect expected)');
  await p.evaluate(()=>{const e=window.__editor;let pos=-1;e.state.doc.descendants((n,q)=>{if(n.type.name==='cprompt')pos=q+1});e.commands.setTextSelection(pos+3);e.view.focus()});await log('(test) caret back in prompt');
  await p.keyboard.press('Escape');await log('Escape from prompt');
 }
 // move
 if(v!=='c'){}
 await p.keyboard.press('Alt+Shift+ArrowDown');await log('Alt+Shift+Down');console.log('    announce:',await ann(),'| order:',await p.evaluate(()=>{const o=[];window.__editor.state.doc.forEach(n=>o.push(n.type.name));return o.join(',')}));
 await p.keyboard.press('Alt+Shift+ArrowUp');await log('Alt+Shift+Up');console.log('    order:',await p.evaluate(()=>{const o=[];window.__editor.state.doc.forEach(n=>o.push(n.type.name));return o.join(',')}));
 await p.keyboard.press('ArrowDown');await log('ArrowDown from object');
 await p.keyboard.press('ArrowUp');await log('ArrowUp back to object');
 await p.keyboard.press('Delete');await log('Delete object');console.log('    announce:',await ann());
 await p.keyboard.press('Control+z').catch(()=>{});await log('Ctrl+Z after delete');
 console.log('  focus never on body check:',await p.evaluate(()=>document.activeElement!==document.body));
 await p.screenshot({path:`spike-${v}-${BROWSER}.png`});
 await ctx.close();}
await b.close();})();
