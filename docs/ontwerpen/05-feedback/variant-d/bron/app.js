// ===== Step 5, variant D "Who sees what": the shell, the page, the Add feedback dialog, the who-sees-what table, =====
// the scoring workbook (Rules), Try it and the problem list. Shell ADR 0012, page ADR 0019, scoring ADR 0034.
const SAMPLES = /*SAMPLES*/null;
const $ = (s, r = document) => r.querySelector(s);
const h = (s) => esc(s);
const IC = {
  undo: 'M5 4 2 7l3 3 M2.5 7H10a3.5 3.5 0 0 1 0 7H7', redo: 'm11 4 3 3-3 3 M13.5 7H6a3.5 3.5 0 0 0 0 7h3',
  fb: 'M2.5 3h11v7.5H7L4 13v-2.5H2.5z M5 6h6 M5 8h4', pop: 'M2 3h12v9H2z M2 5.5h12 M5 8.5h6', hint: 'M8 1.8a4.2 4.2 0 0 0-2.4 7.6V11h4.8V9.4A4.2 4.2 0 0 0 8 1.8z M6 13.2h4',
  play: 'M5 3l8 5-8 5z', prev: 'M10 3 5 8l5 5', next: 'm6 3 5 5-5 5', chev: 'm6 4 4 4-4 4', warn: 'M8 2 1.5 13.5h13z M8 6.5v3.5 M8 11.8v.2', err: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z M5.5 5.5l5 5 M10.5 5.5l-5 5', ok: 'm3 8.5 3 3 7-7', who: 'M2 3h12v10H2z M2 6h12 M6 3v10',
};
const ico = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const isMac = /Mac/.test(navigator.platform);
const KEY = (k) => (isMac ? k.replace('Ctrl+', '⌘').replace('Shift+', '⇧').replace('Alt+', '⌥') : k);

const S = { docs: [], cur: 0, view: 'page', sel: null, showAs: null, pane: 'who', paneOpen: true, sheet: 'rules', row: 0, qn: false, undo: [], redo: [], info: {}, tri: null, menu: null, lastWhere: {}, secOpen: {}, ruleSeq: 1 };
const it = () => S.docs[S.cur];
let NID = 1; const nid = () => 'n' + NID++;
const fbOf = (fid) => it().fbs[fid];

// ---------------------------------------------------------------------------------------------------------------
// announcements: one role=status (vlak.md §4, R6)
let liveT;
function say(msg) { const el = $('#live'); clearTimeout(liveT); el.textContent = ''; liveT = setTimeout(() => { el.textContent = msg; }, 30); $('#smsg') && ($('#smsg').textContent = msg); }

// undo: snapshots of the current document
const snap = () => JSON.stringify(it());
function change(fn) { S.typing = null; S.undo.push({ cur: S.cur, s: snap() }); S.redo = []; fn(); memo.clear(); }
function restore(stack, other) { const u = stack.pop(); if (!u) { say('Nothing to undo.'); return; } other.push({ cur: u.cur, s: JSON.stringify(S.docs[u.cur]) }); S.cur = u.cur; S.docs[u.cur] = JSON.parse(u.s); memo.clear(); S.showAs = null; if (S.sel && S.sel.startsWith('fb') && !fbOf(S.sel.slice(3))) S.sel = firstStop(); render(); }

// ---------------------------------------------------------------------------------------------------------------
// page: stops for the block model (vlak.md §3: Esc selects, arrows move)
function stops(x = it()) {
  const out = [];
  x.body.forEach((b, i) => {
    if (b.t === 'fb') { out.push('fb-' + b.fid); return; }
    if (b.t === 'p') { out.push('b' + i); return; }
    out.push('q-' + b.rid);
    const q = x.qs.find((q) => q.rid === b.rid);
    if (q.kind === 'choice') for (const o of q.opts) { out.push(`o-${q.rid}-${o.id}`); for (const f of o.fb) out.push('fb-' + f); }
  });
  for (const f of x.modals) out.push('fb-' + f);
  return out;
}
const firstStop = () => stops()[0];
function ctxOf(k = S.sel) {
  const x = it();
  if (!k) return {};
  if (k.startsWith('fb-')) { const fb = fbOf(k.slice(3)); if (!fb) return {}; if (fb.inChoice) return { fb, rid: fb.inChoice.rid, oid: fb.inChoice.oid }; const i = x.body.findIndex((b) => b.fid === fb.fid); return { fb, i }; }
  if (k.startsWith('o-')) { const q = x.qs.find((q) => k.startsWith(`o-${q.rid}-`)); return { rid: q.rid, oid: k.slice(3 + q.rid.length), i: x.body.findIndex((b) => b.rid === q.rid) }; }
  if (k.startsWith('q-')) { const rid = k.slice(2); return { rid, i: x.body.findIndex((b) => b.rid === rid) }; }
  return { i: +k.slice(1) };
}

function pageHtml() {
  const x = it();
  const student = S.showAs ? exampleStudents(x).find((s) => s.key === S.showAs) : null;
  const run = student ? runStudent(x, student) : null;
  const resp = student ? student.attempts[student.attempts.length - 1] : null;
  const vis = (fb) => !run || fbVisible(x, fb, run.last.outcomes);
  const st = (k) => `data-k="${k}" tabindex="${S.sel === k ? 0 : -1}"`;
  const hiddenRow = (fb) => `<p class="hidrow"><button class="link" data-act="showall" data-k="hid-${fb.fid}" tabindex="-1">Not shown to this student: ${h(fbLabel(x, fb).toLowerCase())}. Show everything</button></p>`;
  const fbBlock = (fb) => {
    if (!vis(fb)) return hiddenRow(fb);
    const sel = S.sel === 'fb-' + fb.fid ? ' is-sel' : '';
    const tab = fb.kind === 'modal' ? `Pop-up after submitting · ${fb.sh === 'hide' ? 'hidden' : 'shown'} when ${condText(x, fb.cond)}` : `Feedback · ${fb.sh === 'hide' ? 'hidden' : 'shown'} when ${condText(x, fb.cond)}`;
    const warn = fbWarn(fb);
    return `<div class="obj fb ${fb.kind}${sel}" role="group" aria-roledescription="${fb.kind === 'modal' ? 'pop-up feedback' : 'feedback'}" aria-label="${h(fbLabel(x, fb))}${warn ? '. ' + h(warn) : ''}" ${st('fb-' + fb.fid)}>
      <div class="otab" aria-hidden="true">${ico(fb.kind === 'modal' ? 'pop' : 'fb')}${h(tab)}${warn ? ` <span class="flag">${ico('warn')}${h(warn)}</span>` : ''}</div>
      ${fb.kind === 'modal' ? `<div class="mtitle">${h(fb.title || 'Feedback')}</div>` : ''}
      <div class="fbt" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Feedback text" data-k="fbt-${fb.fid}" data-fid="${fb.fid}" tabindex="-1">${h(fb.text)}</div>
    </div>`;
  };
  const inlineFb = (fb) => {
    if (!vis(fb)) return `<span class="hidinl">(feedback not shown)</span>`;
    const sel = S.sel === 'fb-' + fb.fid ? ' is-sel' : '';
    return `<span class="fbi${sel}" role="group" aria-roledescription="feedback" aria-label="${h(fbLabel(x, fb))}" ${st('fb-' + fb.fid)}><span class="fbitag" aria-hidden="true">${ico('fb')}${fb.cond.t === 'chose' ? 'if chosen' : 'when ' + h(condText(x, fb.cond))}</span><span class="fbt" contenteditable="true" role="textbox" aria-label="Feedback text" data-k="fbt-${fb.fid}" data-fid="${fb.fid}" tabindex="-1">${h(fb.text)}</span></span>`;
  };
  const parts = [];
  if (S.info[S.cur] && !student) parts.push(`<div class="infobar" role="region" aria-label="Notice">${ico('ok')}<span>${h(S.info[S.cur])}</span><button class="btn small" data-act="openrules" data-k="info-rules">Show the rules</button><button class="btn small" data-act="dismiss" data-k="info-x">Dismiss</button></div>`);
  if (student) {
    const sc = run.last.outcomes.SCORE;
    parts.push(`<div class="banner" role="region" aria-label="Showing as a student"><b>Showing as: ${h(student.name)}</b> <span>${h(answersLine(x, student))} · score ${h(fmtVal(sc))}${x.adaptive ? ' · ' + h(run.last.status) : ''}</span><span class="muted">Editor labels are hidden; you can keep typing.</span><button class="btn small" data-act="showall" data-k="banner-all">Show everything</button></div>`);
  }
  x.body.forEach((b, i) => {
    if (b.t === 'p') { parts.push(`<p class="stop${S.sel === 'b' + i ? ' is-sel' : ''}" ${st('b' + i)}>${h(b.text)}</p>`); return; }
    if (b.t === 'fb') { parts.push(fbBlock(x.fbs[b.fid])); return; }
    const q = x.qs.find((q) => q.rid === b.rid);
    const sel = S.sel === 'q-' + q.rid ? ' is-sel' : '';
    const nq = qNum(x, q.rid);
    if (q.kind === 'choice') {
      const fbn = allFbs(x).filter((f) => f.cond.rid === q.rid).length;
      const rows = q.opts.map((o, j) => {
        const k = `o-${q.rid}-${o.id}`; const c = q.correct.includes(o.id);
        const picked = resp && [].concat(resp[q.rid] ?? []).includes(o.id);
        return `<div class="crow${c && !student ? ' correct' : ''}${S.sel === k ? ' is-sel' : ''}" role="group" aria-label="Answer ${String.fromCharCode(65 + j)}: ${h(o.text)}${c ? ', correct' : ''}${o.fb.length ? `, ${o.fb.length} feedback` : ''}" ${st(k)}>
          <span class="ctl ${q.card === 'single' ? 'radio' : 'box'}${picked ? ' on' : ''}" aria-hidden="true"></span><span class="ctext">${h(o.text)} ${o.fb.map((f) => inlineFb(x.fbs[f])).join(' ')}</span>${c && !student ? '<span class="okmark">Correct</span>' : ''}</div>`;
      }).join('');
      parts.push(`<div class="obj q${sel}" role="group" aria-roledescription="multiple choice question" aria-label="Question ${nq}, multiple choice, ${q.opts.length} answers${q.correct.length ? ', correct answer ' + h(q.correct.map((v) => optText(x, q.rid, v)).join(', ')) : ', no correct answer yet'}, ${fbn} feedback" ${st('q-' + q.rid)}>
        <div class="otab" aria-hidden="true">Multiple choice · Question ${nq}</div><p class="prompt">${h(q.prompt)}</p>${rows}
        <div class="ofoot" aria-hidden="true"><span class="sum">${q.correct.length ? `Correct: <b>${h(q.correct.map((v) => optText(x, q.rid, v)).join(', '))}</b> · ${fmtN(q.points)} point${q.points === 1 ? '' : 's'}` : 'No correct answer yet'} · Feedback: <b>${fbn ? fbSummary(q) : 'none'}</b></span><span class="kbd">${KEY('Ctrl+Shift+F')} adds feedback</span></div></div>`);
    } else if (q.kind === 'text') {
      const v = resp ? resp[q.rid] : null;
      parts.push(`<p class="stop tq${sel}" role="group" aria-roledescription="short answer question" aria-label="Question ${nq}, short answer, correct answer ${h(q.correct[0] ?? 'none')}" ${st('q-' + q.rid)}>${h(q.before)}<span class="blank">${student ? h(v ?? '') || '&nbsp;' : h(q.correct[0] ?? '')}</span>${h(q.after)}</p>`);
    } else {
      parts.push(`<p class="stop hq${sel}" role="group" aria-roledescription="hint button" aria-label="Hint button ${h(q.title)}. Asking for a hint does not cost an attempt" ${st('q-' + q.rid)}>${h(q.before)} <span class="hintbtn${resp && resp[q.rid] ? ' on' : ''}">${ico('hint')}${h(q.title)}</span></p>`);
    }
  });
  if (x.modals.length) {
    parts.push(`<div class="aftersub" aria-hidden="true"><span>After submitting (pop-ups)</span></div>`);
    x.modals.forEach((f) => parts.push(fbBlock(x.fbs[f])));
  }
  return `<div class="desk" id="desk"><div class="paper${student ? ' student' : ''}" id="paper" role="document" aria-label="Item text" aria-describedby="keyhelp">${parts.join('\n')}</div>
  <p id="keyhelp" class="sr">Arrow keys go from block to block. Enter edits feedback text, Escape goes back to the block. ${KEY('Ctrl+Shift+F')} adds feedback here. Shift+F10 opens the actions of the block.</p></div>`;
}
function fbSummary(q) {
  const x = it(); const fs = allFbs(x).filter((f) => f.cond.rid === q.rid);
  const n = (t) => fs.filter((f) => f.cond.t === t).length;
  return [n('right') && 'right', n('wrong') && 'wrong', n('empty') && 'not answered', n('chose') && `${n('chose')} per answer`].filter(Boolean).join(', ') || fs.length + '';
}
const answersLine = (x, st) => { const a = st.attempts[st.attempts.length - 1]; const parts = x.qs.filter((q) => q.kind !== 'hint').map((q) => `${x.qs.filter((q) => q.kind !== 'hint').length > 1 ? 'Q' + qNum(x, q.rid) + ' ' : ''}${ansText(x, q, a[q.rid])}`); if (st.attempts.length > 1 || hintQs(x).some((q) => a[q.rid])) parts.unshift(st.attempts.length > 1 ? 'hint first' : 'hint'); return parts.join(', '); };

// warnings shown on the object itself: never shown in any example (only a hint; FB-01 is in Problems)
function fbWarn(fb) {
  const x = it(); const sts = exampleStudents(x);
  if (fb.sh === 'hide' || !sts.length) return '';
  const any = sts.some((s) => fbVisible(x, fb, runStudent(x, s).last.outcomes));
  return any ? '' : 'Not shown to any example student';
}

// ---------------------------------------------------------------------------------------------------------------
// the who-sees-what table (bottom pane): feedback × example students, filled by the item session
function whoHtml() {
  const x = it(); const sts = exampleStudents(x);
  const fbs = stops().filter((k) => k.startsWith('fb-')).map((k) => x.fbs[k.slice(3)]);
  if (!fbs.length) return `<p class="empty">This item has no feedback yet. Select a question or an answer and press ${KEY('Ctrl+Shift+F')}, or use Insert › Feedback.</p>`;
  const runs = sts.map((s) => runStudent(x, s));
  const head = sts.map((s, i) => `<th scope="col"><button class="colbtn" data-act="showas" data-v="${h(s.key)}" data-k="col-${h(s.key)}" aria-pressed="${S.showAs === s.key}" title="Show the page as this student">${h(s.name)}</button><span class="ans">${h(answersLine(x, s))}${s.alias.length ? ' · also: ' + h(s.alias.join(', ')) : ''}</span></th>`).join('');
  const rows = fbs.map((fb) => {
    const cells = runs.map((r, i) => { const v = fbVisible(x, fb, r.last.outcomes); return `<td class="${v ? 'yes' : 'no'}">${v ? `${ico('ok')}<span>Shown</span>` : '<span class="dash" aria-hidden="true">–</span><span class="sr">Not shown</span>'}</td>`; }).join('');
    const w = fbWarn(fb);
    return `<tr><th scope="row"><button class="rowbtn" data-act="goto" data-v="fb-${fb.fid}" data-k="row-${fb.fid}">${ico(fb.kind === 'modal' ? 'pop' : 'fb')}<span>${h((fb.text || '(empty)').slice(0, 42))}${fb.text.length > 42 ? '…' : ''}</span></button><span class="cond">${h(fb.kind === 'modal' ? 'Pop-up' : fb.inChoice ? 'In an answer' : 'In the text')} · when ${h(condText(x, fb.cond))}${w ? ` · <span class="warn-t">${h(w)}</span>` : ''}</span></th>${cells}</tr>`;
  }).join('');
  const foot = runs.map((r) => `<td class="n">${h(fmtVal(r.last.outcomes.SCORE))}${x.adaptive ? `<span class="ans">${h(r.last.status)}</span>` : ''}</td>`).join('');
  return `<div class="whowrap"><table class="who"><caption class="sr">Who sees which feedback: one column per example student, worked out by the item session</caption><thead><tr><th scope="col" class="corner">Feedback</th>${head}</tr></thead><tbody>${rows}</tbody><tfoot><tr><th scope="row">Score${x.adaptive ? ' · status' : ''}</th>${foot}</tr></tfoot></table></div>
  <p class="whonote">Worked out by the item session of the editor (${x.adaptive ? 'adaptive: attempt by attempt, hints do not count' : 'one attempt each'}). A column header shows the page as that student. Your own students come from Try it (${KEY('Ctrl+F2')}) › Keep as example student.</p>`;
}

// problems from the rule catalog (ADR 0007), with jumps
function problems(x = it()) {
  const xml = writeItem(x);
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return QtiRp.validate(QtiRp.parseXml(xml)).map((p) => {
    let el = doc.documentElement;
    for (const s of p.location.steps.slice(1)) { const c = [...el.children].filter((e) => e.localName === s.name)[s.index]; if (!c) break; el = c; }
    let target = null;
    if (/feedback/.test(el.localName)) { const kind = el.localName === 'qti-modal-feedback' ? 'modal' : el.localName === 'qti-feedback-inline' ? 'inline' : 'block'; const fb = allFbs(x).find((f) => f.kind === kind && markOf(x, f.cond).out === el.getAttribute('outcome-identifier') && markOf(x, f.cond).id === el.getAttribute('identifier')); if (fb) target = 'fb-' + fb.fid; }
    return { id: p.ruleId, sev: p.severity, msg: QtiRp.formatMessage(p), target, spec: p.specRef.join(', ') };
  }).concat(fb01Extra(x, doc));
}
/** FB-01 for the shape of ADR 0029 §2b: the catalog only checks constant assignments, so a mark that is added with
 * qti-multiple(FEEDBACK, mark) and never with this value is checked here, with the catalog's own message. */
function fb01Extra(x, doc) {
  const out = [];
  const sets = [...doc.getElementsByTagNameNS(QTI_NS, 'qti-set-outcome-value')];
  for (const fb of allFbs(x)) {
    const m = markOf(x, fb.cond); const mine = sets.filter((s) => s.getAttribute('identifier') === m.out);
    if (!mine.length) continue; // the catalog reports never-set itself
    const fromVariable = mine.some((s) => [...s.getElementsByTagNameNS(QTI_NS, 'qti-variable')].some((v) => v.getAttribute('identifier') !== m.out));
    const ids = mine.flatMap((s) => [...s.getElementsByTagNameNS(QTI_NS, 'qti-base-value')].map((b) => b.textContent.trim()));
    if (!fromVariable && !ids.includes(m.id)) out.push({ id: 'FB-01', sev: 'warning', msg: QtiRp.formatMessage({ messageKey: 'validation.FB-01.identifier-never-set', params: { identifier: m.out, shown: m.id } }), target: 'fb-' + fb.fid, spec: 'info§5.49, info§5.93' });
  }
  return out;
}
function problemsHtml() {
  const ps = problems();
  if (!ps.length) return `<p class="empty">${ico('ok')} No problems.</p>`;
  return `<ul class="plist">${ps.map((p, i) => `<li class="${p.sev}"><span class="sev">${ico(p.sev === 'error' ? 'err' : 'warn')}${p.sev === 'error' ? 'Error' : p.sev === 'warning' ? 'Warning' : 'Note'}</span><span class="pm">${h(p.msg)} <span class="qn">${h(p.id)} · ${h(p.spec)}</span></span>${p.target ? `<button class="btn small" data-act="goto" data-v="${p.target}" data-k="prob-${i}">Go to</button>` : ''}${p.id === 'ADAPT-01' && it().mode === 'custom' ? `<button class="btn small" data-act="fixadapt" data-k="prob-fix-${i}">Add a rule that ends the item when the answers are right</button>` : ''}</li>`).join('')}</ul>`;
}

// ---------------------------------------------------------------------------------------------------------------
// properties (side panel)
function propsHtml() {
  const x = it(); const c = ctxOf();
  const sec = (id, title, body, open = true) => `<details class="sec" ${(S.secOpen[id] ?? open) ? 'open' : ''} data-sec="${id}"><summary data-k="sum-${id}">${ico('chev', 'i chev')}${h(title)}</summary><div class="secbody">${body}</div></details>`;
  const fbList = (pred, addLabel, addCtx) => { const fs = allFbs(x).filter(pred); return `${fs.length ? `<ul class="fblist">${fs.map((f) => `<li><button class="link" data-act="goto" data-v="fb-${f.fid}" data-k="pl-${f.fid}">${h(f.text.slice(0, 40) || '(empty)')}</button> <span class="muted">${h(f.kind === 'modal' ? 'pop-up' : f.inChoice ? 'in answer' : 'in text')}, when ${h(condText(x, f.cond))}</span></li>`).join('')}</ul>` : '<p class="muted">None yet.</p>'}<button class="btn" data-act="addfb" data-k="p-addfb">${ico('fb')}${h(addLabel)}<span class="k">${KEY('Ctrl+Shift+F')}</span></button>`; };
  if (c.fb) {
    const fb = c.fb; const m = markOf(x, fb.cond);
    const sits = situations(x).filter((s) => !s.off);
    const cur = sits.findIndex((s) => sameCond(s.c, fb.cond));
    const condSel = fb.cond.t === 'custom' || x.mode === 'custom' ? `<p>${h(cap(condText(x, fb.cond)))}.</p><p class="help">${x.mode === 'custom' ? 'Scoring is custom: the rules decide. ' + h(setBy(fb)) : ''}</p>${x.mode === 'custom' ? '<button class="btn" data-act="openrules" data-k="p-rules">Open the rules</button>' : ''}`
      : `<div class="field"><label for="p-cond">Show it when</label><select class="sel" id="p-cond" data-k="p-cond">${sits.map((s, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>${h(s.label)}</option>`).join('')}</select></div>${fb.cond.t === 'atLeast' || fb.cond.t === 'below' ? `<div class="field"><label for="p-n">Score</label><input class="num" id="p-n" data-k="p-n" type="number" step="0.5" value="${fmtN(fb.cond.n)}"></div>` : ''}`;
    const look = fb.inChoice ? `<p>Inside the answer “${h(optText(x, fb.inChoice.rid, fb.inChoice.oid))}”, on the same line.</p>` : `<div class="field"><span class="lbl" id="p-kind-l">Show it as</span><div role="radiogroup" aria-labelledby="p-kind-l"><label class="chk"><input type="radio" name="p-kind" value="block" data-k="p-kind-block" ${fb.kind === 'block' ? 'checked' : ''}>In the text</label><label class="chk"><input type="radio" name="p-kind" value="modal" data-k="p-kind-modal" ${fb.kind === 'modal' ? 'checked' : ''}>Pop-up after submitting</label></div></div>${fb.kind === 'modal' ? `<div class="field"><label for="p-title">Pop-up title</label><input class="inp" id="p-title" data-k="p-title" value="${h(fb.title)}"><span class="help">Players may leave the title out (info §5.93).</span><span class="qn">title</span></div>` : ''}`;
    const qtiNames = `<div class="field"><label for="p-out">Feedback variable</label><input class="inp mono" id="p-out" data-k="p-out" value="${h(m.out)}" ${x.mode === 'custom' ? '' : 'aria-describedby="p-ro"'}><span class="qn">outcome-identifier</span></div>
      <div class="field"><label for="p-id">Value</label><input class="inp mono" id="p-id" data-k="p-id" value="${h(m.id)}" ${x.mode === 'custom' ? '' : 'aria-describedby="p-ro"'}><span class="qn">identifier</span></div>
      ${x.mode === 'custom' ? '' : '<p class="help" id="p-ro">Made by the editor from “Show it when”. Typing your own makes the scoring custom (your own rules); Ctrl+Z goes back.</p>'}
      <div class="field"><span class="lbl" id="p-sh-l">When it applies</span><div role="radiogroup" aria-labelledby="p-sh-l"><label class="chk"><input type="radio" name="p-sh" value="show" data-k="p-sh-show" ${fb.sh !== 'hide' ? 'checked' : ''}>Show it (usual)</label><label class="chk"><input type="radio" name="p-sh" value="hide" data-k="p-sh-hide" ${fb.sh === 'hide' ? 'checked' : ''}>Hide it; show it otherwise</label></div><span class="qn">show-hide${fb.kind === 'modal' ? ' (always written on a pop-up)' : ''}</span></div>
      ${fb.kind !== 'modal' ? `<div class="field"><label for="p-xid">Id</label><input class="inp mono" id="p-xid" data-k="p-xid" value="${h(fb.attrs.id || '')}"><span class="qn">id</span></div><div class="field"><label for="p-cls">Classes</label><input class="inp mono" id="p-cls" data-k="p-cls" value="${h(fb.attrs.class || '')}"><span class="qn">class</span></div><div class="field"><label for="p-lang">Language</label><input class="inp mono" id="p-lang" data-k="p-lang" value="${h(fb.attrs['xml:lang'] || '')}" placeholder="same as the item"><span class="qn">xml:lang</span></div><p class="help">Also here in the full app: dir, label, role, xml:base, data-* (ADR 0019, group J).</p>` : ''}`;
    const a11y = fb.kind === 'modal' ? '<p class="help">A pop-up is a dialog of the player; it gets the focus when it opens.</p>' : `<label class="chk"><input type="checkbox" data-k="p-live" ${fb.live ? 'checked' : ''}>Read it out when it appears</label><p class="help">Writes <span class="mono">aria-live="polite"</span>, so a screen reader announces the feedback when it shows up without a new page (hints, step-by-step items).</p><p class="help">${x.adaptive ? 'A question inside this feedback is allowed here (step-by-step item, SHOW-02): Insert › Question works inside the frame.' : 'A question inside feedback is only possible in a step-by-step (adaptive) item (SHOW-02).'}</p>`;
    return `<div class="ptitle"><b>${fb.kind === 'modal' ? 'Pop-up feedback' : 'Feedback'}</b><span class="muted">${h(fbLabel(x, fb))}</span> <span class="qn">${fb.kind === 'modal' ? 'qti-modal-feedback' : fb.kind === 'inline' ? 'qti-feedback-inline' : 'qti-feedback-block'}</span></div>
      ${sec('when', 'When students see it', condSel)}${sec('look', 'Where and how', look)}${sec('vars', 'Feedback variable and more', qtiNames, false)}${sec('a11y', 'Accessibility', a11y, false)}
      <div class="secbody"><button class="btn danger" data-act="delfb" data-k="p-del">Delete this feedback</button></div>`;
  }
  if (c.oid) {
    const q = x.qs.find((q) => q.rid === c.rid);
    return `<div class="ptitle"><b>Answer “${h(optText(x, c.rid, c.oid))}”</b><span class="muted">Question ${qNum(x, c.rid)}${q.correct.includes(c.oid) ? ' · correct answer' : ''}</span></div>${sec('fb', 'Feedback in this answer', fbList((f) => f.inChoice && f.inChoice.oid === c.oid && f.inChoice.rid === c.rid, 'Add feedback for this answer'))}`;
  }
  if (c.rid) {
    const q = x.qs.find((q) => q.rid === c.rid);
    if (q.kind === 'hint') return `<div class="ptitle"><b>Hint button</b><span class="muted">“${h(q.title)}”, does not cost an attempt</span> <span class="qn">qti-end-attempt-interaction count-attempt="false"</span></div>${sec('fb', 'The hint', fbList((f) => f.cond.t === 'hint' && f.cond.rid === q.rid, 'Add the hint text'))}`;
    return `<div class="ptitle"><b>Question ${qNum(x, q.rid)}</b><span class="muted">${q.kind === 'choice' ? 'Multiple choice' : 'Short answer'} · ${q.correct.length ? 'correct: ' + h(q.correct.map((v) => optText(x, q.rid, v)).join(', ')) : 'no correct answer'}</span></div>${sec('fb', 'Feedback for this question', fbList((f) => f.cond.rid === q.rid, 'Add feedback'))}${sec('sc', 'Scoring', `<p>${fmtN(q.points)} point${q.points === 1 ? '' : 's'} when right. <button class="link" data-act="openrules" data-k="p-sc">Scoring…</button></p>`, false)}`;
  }
  return `<div class="ptitle"><b>Item</b><span class="muted">${h(x.title)}</span></div>${sec('fb', 'All feedback in this item', fbList(() => true, 'Add feedback'))}${sec('item', 'Item', `<p>${x.adaptive ? 'Step by step (adaptive): students may try again; ' + (hintQs(x).length ? 'hints do not cost an attempt.' : 'the rules decide when it ends.') : 'One attempt: feedback shows after submitting.'} <span class="qn">adaptive="${x.adaptive}"</span></p>`, false)}`;
}
function setBy(fb) {
  const x = it(); const m = markOf(x, fb.cond); const rows = ruleRows(x); const r = rows.find((r) => r.kind === 'set' && r.node.id === m.out && JSON.stringify(r.node.x).includes(JSON.stringify(m.id)));
  if (!r) return `No rule puts ${m.id} in ${m.out} yet (FB-01).`;
  const cond = rows.slice(0, rows.indexOf(r)).reverse().find((p) => p.depth < r.depth && p.x);
  return `Set by rule ${r.no}${cond ? `: if ${sayExpr(cond.x, sayEnv())}` : ''}.`;
}

// ---------------------------------------------------------------------------------------------------------------
// scoring workbook (ADR 0034): Points · Variables · Rules. This variant adds the Feedback group to Rules.
const sayEnv = () => { const x = it(); return { label: (id) => (x.qs.some((q) => q.rid === id) ? cap(qName(x, id)) : id), optLabel: (v) => { for (const q of x.qs) if (q.opts) { const o = q.opts.find((o) => o.id === v); if (o) return '“' + o.text + '”'; } return v; } }; };
function rulesOf(x) { return x.mode === 'custom' ? x.rules : x.mode === 'template' ? [] : standardRules(x) || []; }
function groupOf(r) { const s = JSON.stringify(r); if (s.includes('"completionStatus"')) return 'Finish'; if (s.includes('"member"')) return 'Hints'; if (/"id":"FEEDBACK/.test(s)) return 'Feedback'; return 'Score'; }
function ruleRows(x) {
  const rows = []; let no = 0;
  const walk = (rules, depth, path) => rules.forEach((r, i) => {
    const p = path.concat(i);
    if (r.t === 'cond') r.br.forEach((b, j) => { rows.push({ kind: b.t, depth, x: b.x, node: b, rule: r, path: p.concat(j), no: b.t === 'if' ? ++no : no }); walk(b.rules, depth + 1, p.concat(j, 'r')); });
    else rows.push({ kind: r.t, depth, node: r, x: r.x, path: p, no: ++no });
  });
  rulesOf(x).forEach((r, i) => { const g = x.mode === 'custom' ? null : groupOf(r); if (g && (!rows.length || rows[rows.length - 1].group !== g) && !rows.some((q) => q.kind === 'group' && q.g === g)) rows.push({ kind: 'group', g, group: g, depth: 0 }); const start = rows.length; walk([r], 0, [i]); for (let k = start; k < rows.length; k++) rows[k].group = g; });
  return rows;
}
/** "In words" for a rule row; a feedback mark names the feedback it shows, so the rule and the page meet. */
function rowWords(r, env) {
  const x = it();
  if (r.kind === 'set' && /^FEEDBACK/.test(r.node.id)) {
    const n = r.x; const id = n && n.q === 'multiple' && n.k[1] && n.k[1].q === 'base-value' ? n.k[1].text : null;
    const fbs = allFbs(x).filter((f) => { const m = markOf(x, f.cond); return m.out === r.node.id && (id === null || m.id === id); });
    const what = fbs.length ? fbs.map((f) => `“${(f.text || '(empty)').slice(0, 40)}”`).join(', ') : id ? `nothing yet (no feedback waits for ${id})` : 'the feedback of the chosen answer';
    return id === null && n && n.q === 'variable' ? `show the feedback in the chosen answer of ${env.label(n.a.identifier)}` : `show ${what}`;
  }
  if (r.kind === 'set' && r.node.id === 'completionStatus') return 'the item is finished';
  return r.x ? (r.kind === 'set' ? `${env.label(r.node.id)} becomes ${sayExpr(r.x, env)}` : `if ${sayExpr(r.x, env)}`) : r.kind === 'else' ? 'otherwise' : '';
}
const rowFormula = (r) => r.kind === 'set' || r.kind === 'lookup' ? `${r.node.id} := ${printFormula(r.x)}` : r.kind === 'else' ? 'OTHERWISE' : r.kind === 'exit' ? 'EXIT' : `${r.kind === 'if' ? 'IF' : 'ELSE IF'} ${printFormula(r.x)}`;
function scoringHtml() {
  const x = it();
  const tabs = [['points', 'Points'], ['variables', 'Variables'], ['rules', 'Rules']];
  const mode = x.mode === 'custom' ? `<div class="mode custom"><div class="txt"><b>Scoring is custom.</b> Your rules decide the score and which feedback shows. New feedback on the page gets its rule at the end of these rules; you can change it here.</div><div class="acts"><button class="btn" data-act="addrule" data-k="m-addrule">${ico('fb')}Add a feedback rule…<span class="k">${KEY('Ctrl+Shift+F')}</span></button></div></div>`
    : x.mode === 'template' ? `<div class="mode"><div class="txt"><b>Standard scoring (template match_correct).</b> As soon as you add feedback, the editor writes these rules out in full, with the same score (ADR 0014).</div></div>`
    : `<div class="mode"><div class="txt"><b>Standard scoring.</b> The editor writes these rules from the questions and from the feedback on the page; the group <i>Feedback</i> follows the page. ${x.adaptive ? 'Feedback about the answers is only worked out when no hint was asked (ADR 0029 §2b).' : ''}</div><div class="acts"><button class="btn" data-act="custom" data-k="m-custom">Edit the rules myself…</button></div></div>`;
  let body = '';
  if (S.sheet === 'rules') {
    const rows = ruleRows(x);
    const sel = Math.min(S.row, Math.max(0, rows.length - 1));
    const env = sayEnv();
    body = `${mode}<div class="fbar"><label class="namebox sel" for="finput">${rows[sel] && rows[sel].no ? 'Rule ' + rows[sel].no : 'Rule'}</label><span class="fx" aria-hidden="true">fx</span><input class="finput" id="finput" data-k="finput" aria-label="Formula of the selected rule" aria-describedby="fhint" value="${h(rows[sel] && rows[sel].kind !== 'group' ? rowFormula(rows[sel]) : '')}" ${x.mode === 'custom' && rows[sel] && rows[sel].x ? '' : 'readonly'}><span></span><div class="fhint" id="fhint">${x.mode === 'custom' ? 'Enter applies the formula of the condition or value. Esc goes back to the rules.' : 'Read-only: the editor writes standard rules.'}</div></div>
    ${x.mode === 'template' ? `<p class="lead" style="padding:12px 18px">The template gives 1 point when the answer is the correct answer, otherwise 0.</p>` : `<div class="sheet"><table class="tg" role="treegrid" aria-label="Rules" id="tg"><colgroup><col style="width:70px"><col><col style="width:38%"></colgroup><thead><tr role="row"><th role="columnheader">Rule</th><th role="columnheader">Formula</th><th role="columnheader">In words</th></tr></thead><tbody>${rows.map((r, i) => r.kind === 'group'
      ? `<tr role="row" class="grp" data-row="${i}" data-k="row${i}" tabindex="${i === sel ? 0 : -1}" aria-level="1" aria-selected="${i === sel}"><td role="gridcell" colspan="3"><b>${h(r.g)}</b>${r.g === 'Feedback' ? ' <span class="muted">— written from the feedback on the page</span>' : ''}</td></tr>`
      : `<tr role="row" data-row="${i}" data-k="row${i}" tabindex="${i === sel ? 0 : -1}" aria-level="${r.depth + (x.mode === 'custom' ? 1 : 2)}" aria-selected="${i === sel}" class="${r.group === 'Feedback' || /FEEDBACK/.test(rowFormula(r)) ? 'fbrow' : ''}"><td role="gridcell" class="stepno">${r.kind === 'if' || r.kind === 'set' || r.kind === 'lookup' ? r.no : ''}</td><td role="gridcell"><span class="fx-f" style="padding-left:${r.depth * 18}px">${h(rowFormula(r))}</span></td><td role="gridcell" class="say">${h(rowWords(r, env))}</td></tr>`).join('')}</tbody></table></div>`}`;
  } else if (S.sheet === 'points') {
    body = `${mode}<div class="sheet"><table class="t pts"><thead><tr><th scope="col">Question</th><th scope="col">How points are given</th><th scope="col" class="n">Points</th></tr></thead><tbody>${scoredQs(x).map((q) => `<tr><th scope="row">Question ${qNum(x, q.rid)}</th><td>Correct answer (${h(q.correct.map((v) => optText(x, q.rid, v)).join(', '))})</td><td class="n">${fmtN(q.points)}</td></tr>`).join('')}</tbody><tfoot><tr><th scope="row">Maximum</th><td></td><td class="n">${x.mode === 'custom' ? h((x.outs.find((o) => o.id === 'MAXSCORE') || {}).def?.[0] ?? '—') + ' (set by you)' : fmtN(maxScore(x)) + ' (computed)'}</td></tr></tfoot></table></div>`;
  } else {
    const outs = x.mode === 'custom' ? x.outs : stdOutcomes(x);
    body = `${mode}<div class="sheet"><table class="t vt"><thead><tr><th scope="col">Variable</th><th scope="col">Kind</th><th scope="col">Used by</th></tr></thead><tbody>${outs.map((o) => { const users = allFbs(x).filter((f) => markOf(x, f.cond).out === o.id); return `<tr><th scope="row" class="mono">${h(o.id)}</th><td>${h(o.a.cardinality)} ${h(o.a['base-type'])}</td><td>${users.length ? users.length + ' feedback' : o.id === 'SCORE' ? 'the score' : o.id === 'MAXSCORE' ? 'the maximum' : '—'}</td></tr>`; }).join('')}</tbody></table><p class="help">Feedback variables are made by the editor: FEEDBACK (a list of marks such as RESPONSE_RIGHT) and FEEDBACK_&lt;question&gt; for feedback per chosen answer (ADR 0029 §2b).</p></div>`;
  }
  return `<div class="book"><div class="sheetwrap" id="sheetwrap">${body}</div><div class="sheettabs" role="tablist" aria-label="Sheets">${tabs.map(([k, l]) => `<button role="tab" class="sheettab" data-act="sheet" data-v="${k}" data-k="sheettab-${k}" aria-selected="${S.sheet === k}" tabindex="${S.sheet === k ? 0 : -1}">${l}</button>`).join('')}<span class="grow"></span><span class="hint">${KEY('Ctrl+PageDown')} next sheet</span></div></div>`;
}

// ---------------------------------------------------------------------------------------------------------------
// Try it (preview, Ctrl+F2): the candidate's view; the item session decides; Result panel on the right
function startTry() { const x = it(); S.tri = { resp: {}, session: QtiRp.createItemSession(QtiRp.parseXml(writeItem(x)).root, { maxAttempts: x.adaptive ? 0 : 1 }), attempts: [], log: [], outcomes: null }; }
function tryHtml() {
  const x = it(); const T = S.tri; const o = T.outcomes;
  const vis = (fb) => o && fbVisible(x, fb, o);
  const closed = T.session.state === 'closed';
  const fbHtml = (fb) => (vis(fb) ? `<div class="cfb"${fb.live ? ' aria-live="polite"' : ''}>${h(fb.text)}</div>` : '');
  const parts = x.body.map((b, i) => {
    if (b.t === 'p') return `<p>${h(b.text)}</p>`;
    if (b.t === 'fb') return fbHtml(x.fbs[b.fid]);
    const q = x.qs.find((q) => q.rid === b.rid);
    if (q.kind === 'choice') return `<fieldset class="cq"><legend>${h(q.prompt)}</legend>${q.opts.map((op) => `<label class="copt"><input type="${q.card === 'single' ? 'radio' : 'checkbox'}" name="t-${q.rid}" value="${h(op.id)}" data-k="t-${q.rid}-${op.id}" ${[].concat(T.resp[q.rid] ?? []).includes(op.id) ? 'checked' : ''} ${closed ? 'disabled' : ''}>${h(op.text)} ${op.fb.map((f) => (vis(x.fbs[f]) ? `<span class="cfbi">${h(x.fbs[f].text)}</span>` : '')).join('')}</label>`).join('')}</fieldset>`;
    if (q.kind === 'text') return `<p><label>${h(q.before)}<input class="inp cin" data-k="t-${q.rid}" data-rid="${q.rid}" value="${h(T.resp[q.rid] ?? '')}" aria-label="Question ${qNum(x, q.rid)}" ${closed ? 'disabled' : ''}></label>${h(q.after)}</p>`;
    return `<p>${h(q.before)} <button class="btn" data-act="tryhint" data-v="${q.rid}" data-k="t-${q.rid}" ${closed ? 'aria-disabled="true"' : ''}>${ico('hint')}${h(q.title)}</button></p>`;
  });
  return `<div class="desk"><div class="paper cand" role="region" aria-label="Try it: the item as a student sees it">${parts.join('\n')}<p class="cbtns"><button class="btn primary" data-act="trysubmit" data-k="t-submit" ${closed ? 'aria-disabled="true"' : ''}>Submit answer</button> ${closed ? '<span class="muted">The item is finished for this student.</span>' : ''}</p></div></div>`;
}
function resultHtml() {
  const x = it(); const T = S.tri; const o = T.outcomes;
  const row = (k) => `<tr><th scope="row">${k}</th><td>${o ? h(fmtVal(o[k] ?? null)) : '—'}</td></tr>`;
  const outs = (x.mode === 'custom' ? x.outs : stdOutcomes(x)).map((d) => d.id).filter((k) => k !== 'MAXSCORE');
  return `<div class="ptitle"><b>Result</b><span class="muted">Worked out by the item session</span></div><div class="try"><div class="result"><table>${outs.map(row).join('')}${x.adaptive ? row('completionStatus') : ''}<tr><th scope="row">numAttempts</th><td>${T.session.numAttempts}</td></tr></table></div>
  <h3>Attempts</h3>${T.log.length ? `<ol class="alog">${T.log.map((l) => `<li>${h(l)}</li>`).join('')}</ol>` : '<p class="muted">None yet.</p>'}
  <p><button class="btn" data-act="keep" data-k="t-keep" ${T.attempts.length ? '' : 'aria-disabled="true"'}>Keep as example student</button> <button class="btn" data-act="tryagain" data-k="t-again">Start again</button></p><p class="help">A kept student becomes a column in “Who sees what”.</p></div>`;
}
function tryValues() { const x = it(); const r = {}; for (const q of x.qs) if (q.kind !== 'hint') r[q.rid] = S.tri.resp[q.rid] ?? null; return r; }
function trySubmit(hintRid) {
  const x = it(); const T = S.tri; if (T.session.state === 'closed') { say('The item is finished. Start again to try once more.'); return; }
  const resp = { ...tryValues() }; if (hintRid) resp[hintRid] = true;
  const before = T.outcomes;
  const r = T.session.submit(toValues(x, resp)); T.outcomes = r.outcomes; T.attempts.push(resp);
  const shown = allFbs(x).filter((f) => fbVisible(x, f, r.outcomes));
  const fresh = shown.filter((f) => !(before && fbVisible(x, f, before)));
  T.log.push(`${hintRid ? 'Hint asked' : 'Submitted'}: score ${fmtVal(r.outcomes.SCORE)}${x.adaptive ? ', ' + T.session.completionStatus : ''}${r.counted ? '' : ' (no attempt used)'}; feedback: ${shown.filter((f) => f.kind !== 'modal').map((f) => '“' + f.text + '”').join(', ') || 'none'}`);
  render();
  const modals = x.modals.map((f) => x.fbs[f]).filter((f) => fbVisible(x, f, r.outcomes));
  const inText = fresh.filter((f) => f.kind !== 'modal');
  say(`${hintRid ? 'Hint asked' : 'Answer submitted'}. ${inText.length ? 'Feedback: ' + inText.map((f) => f.text).join(' ') : 'No feedback in the text.'}`);
  if (modals.length) openModal(modals, hintRid ? 't-' + hintRid : 't-submit');
}
function openModal(fbs, back) {
  const fb = fbs[0];
  showDialog(`<div class="dlg cmodal" role="dialog" aria-modal="true" aria-labelledby="cm-t" aria-describedby="cm-b"><h2 id="cm-t">${h(fb.title || 'Feedback')}</h2><div class="dlgbody" id="cm-b">${fbs.map((f) => `<p>${h(f.text)}</p>`).join('')}</div><div class="dlgbtns"><button class="btn primary" data-act="dlgclose" data-k="cm-ok">OK</button></div></div>`, back, 'cm-ok');
}

// ---------------------------------------------------------------------------------------------------------------
// dialogs
let dlgBack = null;
function showDialog(html, back, focusK) {
  dlgBack = back; const s = document.createElement('div'); s.className = 'scrim'; s.id = 'scrim'; s.innerHTML = html; document.body.appendChild(s);
  $('#app').setAttribute('inert', ''); (focusK ? $(`[data-k="${focusK}"]`, s) : s.querySelector('input:checked, input, button')).focus();
}
function closeDialog(focus) { const s = $('#scrim'); if (s) s.remove(); $('#app').removeAttribute('inert'); const k = focus || dlgBack; const el = k && $(`[data-k="${k}"]`); if (el) el.focus(); else focusSel(); }

/** Add feedback (Ctrl+Shift+F): where + when, built from the item. */
function addFeedbackDialog(force = {}) {
  const x = it(); const c = ctxOf();
  if (S.view === 'scoring' && x.mode === 'custom') return addRuleDialog();
  if (S.view !== 'page') { S.view = 'page'; render(); }
  const q = c.rid && x.qs.find((q) => q.rid === c.rid);
  const wheres = [];
  const belowWhat = q ? (q.kind === 'hint' ? 'the hint button' : qName(x, q.rid)) : c.fb ? 'this feedback' : 'this paragraph';
  wheres.push(['below', `In the text, under ${belowWhat}`]);
  if (c.oid) wheres.push(['answer', `Inside the answer “${optText(x, c.rid, c.oid)}”`]);
  if (q && q.kind === 'choice') wheres.push(['each', `Inside every answer of ${qName(x, q.rid)}: one piece per answer`]);
  wheres.push(['modal', 'In a pop-up after submitting']);
  let where = force.where || (c.oid ? 'answer' : c.fb && c.fb.kind === 'modal' ? 'modal' : ['below', 'modal'].includes(S.lastWhere[S.cur]) ? S.lastWhere[S.cur] : 'below');
  const sits = situations(x);
  const used = (s) => allFbs(x).some((f) => sameCond(f.cond, s.c) && f.cond.t !== 'atLeast');
  let wi = force.cond ? sits.findIndex((s) => sameCond(s.c, force.cond)) : -1;
  if (wi < 0 && q) wi = sits.findIndex((s) => !s.off && !used(s) && s.c.rid === q.rid && s.c.t !== 'chose' && (q.kind !== 'hint' || s.c.t === 'hint'));
  if (wi < 0) wi = sits.findIndex((s) => !s.off && !used(s) && s.c.t !== 'chose');
  if (wi < 0) wi = 0;
  const groups = [...new Set(sits.map((s) => s.g))];
  const whenHtml = groups.map((g) => `<div role="group" aria-label="${h(g)}" class="sitg"><div class="sith" aria-hidden="true">${h(g)}</div>${sits.map((s, i) => s.g !== g ? '' : `<label class="sit${s.off ? ' off' : ''}"><input type="radio" name="when" value="${i}" data-k="w-${i}" ${i === wi ? 'checked' : ''} ${s.off ? 'disabled aria-describedby="why-' + i + '"' : ''}>${s.c.t === 'atLeast' || s.c.t === 'below' ? h(s.label.replace(' …', '')) + ` <input class="num" type="number" step="0.5" min="0" value="${fmtN(s.c.n)}" data-k="wn-${i}" aria-label="Score for: ${h(s.label.replace(' …', ''))}">` : h(s.label)}${s.off ? `<span class="why" id="why-${i}">${h(s.off)}</span>` : ''}${used(s) ? '<span class="used">has feedback</span>' : ''}</label>`).join('')}</div>`).join('')
    + `<div role="group" aria-label="Step by step" class="sitg"><div class="sith" aria-hidden="true">Step by step</div><label class="sit"><input type="radio" name="when" value="step" data-k="w-step">After a wrong answer, let the student try again (step-by-step item)</label></div>`;
  showDialog(`<div class="dlg wide" role="dialog" aria-modal="true" aria-labelledby="af-t" aria-describedby="af-note"><h2 id="af-t">Add feedback</h2><div class="dlgbody">
    <fieldset class="dfs"><legend>Where do students see it?</legend>${wheres.map(([v, l]) => `<label class="chk"><input type="radio" name="where" value="${v}" data-k="wh-${v}" ${v === where ? 'checked' : ''}>${h(l)}</label>`).join('')}</fieldset>
    <fieldset class="dfs" id="af-when"><legend>When do they see it?</legend>${whenHtml}</fieldset>
    <p class="help" id="af-note" role="status"></p></div>
    <div class="dlgbtns"><button class="btn primary" data-act="af-ok" data-k="af-ok">Add</button><button class="btn" data-act="dlgclose" data-k="af-cancel">Cancel</button></div></div>`, S.sel ? (S.sel) : null, 'wh-' + where);
  const upd = () => {
    const w = $('input[name="where"]:checked').value; const wv = ($('input[name="when"]:checked') || {}).value;
    const fixed = w === 'answer' || w === 'each';
    document.querySelectorAll('#af-when input[name="when"]').forEach((r) => { const s = sits[+r.value]; r.disabled = fixed || !!(s && s.off); });
    let note = '';
    if (w === 'answer') note = `Shown when the student chose “${optText(x, c.rid, c.oid)}”.`;
    else if (w === 'each') note = `Each piece is shown when the student chose that answer: ${q.opts.length} pieces.`;
    else if (wv === 'step') note = 'Standard scoring can only do hints. This makes the item step by step (adaptive) with your own rules: Scoring › Rules gets a rule for this feedback, and you decide when the item ends (ADAPT-01). Ctrl+Z undoes it.';
    else if (x.mode === 'custom') note = 'Scoring is custom: the rule for this feedback is added at the end of your rules (Scoring › Rules).';
    else if (x.mode === 'template') note = 'The standard template only sets the score. The editor writes it out as rules so it can show feedback; the score stays the same.';
    $('#af-note').textContent = note;
    $('[data-k="af-ok"]').textContent = wv === 'step' && !fixed ? 'Make it step by step' : fixed && w === 'each' ? `Add ${q.opts.length} pieces` : 'Add';
  };
  $('#scrim').addEventListener('change', upd); $('#scrim').addEventListener('input', (e) => { const m = /^wn-(\d+)$/.exec(e.target.dataset.k || ''); if (m) { $(`[data-k="w-${m[1]}"]`).checked = true; upd(); } }); upd();
  $('#scrim').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); $('[data-k="af-ok"]').click(); } });
  S.afCtx = { c, sits, q };
}
function addFeedbackOk() {
  const x = it(); const { c, sits, q } = S.afCtx;
  const where = $('input[name="where"]:checked').value; const wv = ($('input[name="when"]:checked') || {}).value;
  let cond = null;
  if (where === 'answer') cond = { t: 'chose', rid: c.rid, v: c.oid };
  else if (where !== 'each' && wv !== 'step') { cond = clone(sits[+wv].c); if (cond.t === 'atLeast' || cond.t === 'below') { const n = +$(`[data-k="wn-${wv}"]`).value; if (!(n >= 0)) { $('#af-note').textContent = 'Type a score of 0 or more.'; return; } cond.n = n; } }
  closeDialog(null);
  S.lastWhere[S.cur] = where;
  if (wv === 'step' && where !== 'answer' && where !== 'each') return makeStepByStep(where, c);
  let made = [];
  let notice = null;
  change(() => {
    const mk = (kind, cnd, place) => { const fb = { fid: nid(), kind, cond: cnd, sh: 'show', title: kind === 'modal' ? (cnd.t === 'right' ? 'Well done' : cnd.t === 'wrong' ? 'Not quite' : 'Feedback') : '', text: '', live: kind === 'modal' ? '' : 'polite', attrs: {} }; x.fbs[fb.fid] = fb; place(fb); made.push(fb); return fb; };
    if (where === 'each') for (const o of q.opts) mk('inline', { t: 'chose', rid: q.rid, v: o.id }, (fb) => { fb.inChoice = { rid: q.rid, oid: o.id }; o.fb.push(fb.fid); });
    else if (where === 'answer') { const o = x.qs.find((qq) => qq.rid === c.rid).opts.find((o) => o.id === c.oid); mk('inline', cond, (fb) => { fb.inChoice = { rid: c.rid, oid: c.oid }; o.fb.push(fb.fid); }); }
    else if (where === 'modal') mk('modal', cond, (fb) => x.modals.push(fb.fid));
    else { const i = c.i ?? x.body.length - 1; mk('block', cond, (fb) => x.body.splice(i + 1, 0, { t: 'fb', fid: fb.fid })); }
    if (x.mode === 'custom') notice = addCustomRules(x, made);
    else notice = settleMode(x);
  });
  const first = made[0];
  S.sel = 'fb-' + first.fid; render('fbt-' + first.fid);
  const where2 = where === 'modal' ? 'Pop-up' : where === 'each' ? `${made.length} pieces of feedback` : 'Feedback';
  if (notice === 'template-out') { S.info[S.cur] = 'Scoring is now written out as rules, so that it can show feedback. The score stays the same. Ctrl+Z undoes it.'; render('fbt-' + first.fid); }
  say(`${where2} added, shown when ${where === 'each' ? 'the student chose that answer' : condText(x, first.cond)}. Type the text; Escape goes back to the block.${notice === 'template-out' ? ' Scoring is now written out as rules; the score stays the same.' : ''}${typeof notice === 'string' && notice.startsWith('rule') ? ' ' + notice.slice(5) : ''}`);
}
/** Custom scoring: new feedback gets a rule at the end of the author's rules (never anywhere else). */
function condExpr(c) {
  switch (c.t) {
    case 'right': return matchX(c.rid);
    case 'wrong': return E('or', [E('is-null', [V(c.rid)]), E('not', [matchX(c.rid)])]);
    case 'empty': return E('is-null', [V(c.rid)]);
    case 'atLeast': return E('gte', [V('SCORE'), BV('float', fmtN(c.n))]);
    case 'below': return E('lt', [V('SCORE'), BV('float', fmtN(c.n))]);
    case 'hint': return V(c.rid);
    default: return null;
  }
}
function ensureOut(x, id, card = 'multiple') { if (!x.outs.some((o) => o.id === id)) x.outs.push({ id, a: { identifier: id, cardinality: card, 'base-type': 'identifier' }, def: null }); }
function addCustomRules(x, made) {
  const nos = [];
  for (const fb of made) {
    const m = markOf(x, fb.cond);
    if (fb.cond.t === 'chose') { const q = x.qs.find((q) => q.rid === fb.cond.rid); ensureOut(x, m.out, q.card); if (!JSON.stringify(x.rules).includes(`"id":"${m.out}"`)) x.rules.push(SET(m.out, V(q.rid))); }
    else { ensureOut(x, 'FEEDBACK'); x.rules.push(IF(condExpr(fb.cond), [addMark(m.id)])); }
    fb.cond = { t: 'custom', out: m.out, v: m.id };
    nos.push(ruleRows(x).filter((r) => r.no).pop().no);
  }
  return `rule A rule for it was added at the end of your rules (rule ${nos[nos.length - 1]}).`;
}
function makeStepByStep(where, c) {
  const x = it();
  let fb;
  change(() => {
    if (x.mode !== 'custom') { x.rules = clone(standardRules(x) || [SET('SCORE', BV('float', '0'))]); x.outs = clone(stdOutcomes(x)); for (const f of allFbs(x)) f.cond = { t: 'custom', ...((m) => ({ out: m.out, v: m.id }))(markOf(x, f.cond)) }; x.mode = 'custom'; }
    x.adaptive = true;
    const q = scoredQs(x)[0];
    fb = { fid: nid(), kind: where === 'modal' ? 'modal' : 'block', cond: { t: 'wrong', rid: q.rid }, sh: 'show', title: where === 'modal' ? 'Try again' : '', text: '', live: where === 'modal' ? '' : 'polite', attrs: {} };
    x.fbs[fb.fid] = fb;
    if (where === 'modal') x.modals.push(fb.fid); else x.body.splice((c.i ?? x.body.length - 1) + 1, 0, { t: 'fb', fid: fb.fid });
    addCustomRules(x, [fb]);
  });
  S.sel = 'fb-' + fb.fid; S.info[S.cur] = 'This item is now step by step (adaptive) with your own rules. Add a rule that ends the item (see Problems), or Ctrl+Z to go back.';
  render('fbt-' + fb.fid);
  say('The item is now step by step, with your own rules. Feedback added, shown when the answer is wrong. The problem list says what is still missing.');
}
function fixAdapt() {
  const x = it();
  change(() => { const qs = scoredQs(x); const cnd = qs.length === 1 ? matchX(qs[0].rid) : E('and', qs.map((q) => matchX(q.rid))); x.rules.push(IF(cnd, [SET('completionStatus', BV('identifier', 'completed'))])); });
  S.info[S.cur] = null; render('tab-problems'); say('Rule added: the item ends when the answers are right. No problems.');
}

/** Rules sheet, custom scoring: Add a feedback rule (formula, with a quick choice that fills it). */
function addRuleDialog() {
  const x = it(); const sits = situations(x).filter((s) => !s.off && s.c.t !== 'chose');
  const env = sayEnv();
  const ruled = (fb) => JSON.stringify(x.rules).includes(JSON.stringify(markOf(x, fb.cond).id));
  const free = allFbs(x).filter((f) => markOf(x, f.cond).out === 'FEEDBACK' && !ruled(f));
  showDialog(`<div class="dlg wide" role="dialog" aria-modal="true" aria-labelledby="ar-t"><h2 id="ar-t">Add a feedback rule</h2><div class="dlgbody">
    <div class="field"><label for="ar-fb">Which feedback</label><select class="sel" id="ar-fb" data-k="ar-fb">${free.map((f) => `<option value="${f.fid}">“${h(f.text.slice(0, 40) || '(empty)')}” (${f.kind === 'modal' ? 'pop-up' : 'in the text'})</option>`).join('')}<option value="new-block">New feedback in the text, under the last question</option><option value="new-modal">New pop-up after submitting</option></select></div>
    <div class="field"><label for="ar-quick">Start from</label><select class="sel" id="ar-quick" data-k="ar-quick"><option value="">(type a formula)</option>${sits.map((s, i) => `<option value="${i}">${h(s.label.replace(' …', ' ' + fmtN(s.c.n ?? '')))}</option>`).join('')}</select></div>
    <div class="field"><label for="ar-f">When (formula)</label><input class="finput" id="ar-f" data-k="ar-f" aria-describedby="ar-say" value=""><div class="say" id="ar-say" role="status">Pick a start or type a formula, for example SCORE &gt;= 3.</div></div>
    </div><div class="dlgbtns"><button class="btn primary" data-act="ar-ok" data-k="ar-ok">Add rule</button><button class="btn" data-act="dlgclose" data-k="ar-cancel">Cancel</button></div></div>`, 'm-addrule', 'ar-fb');
  const sayIt = () => { const v = $('#ar-f').value.trim(); if (!v) return; try { const n = parseFormula(v); $('#ar-say').textContent = 'In words: if ' + sayExpr(n, env); $('#ar-f').removeAttribute('aria-invalid'); } catch (e) { $('#ar-say').textContent = e.message; $('#ar-f').setAttribute('aria-invalid', 'true'); } };
  $('#ar-quick').addEventListener('change', () => { const s = sits[+$('#ar-quick').value]; if (s) { $('#ar-f').value = printFormula(condExpr(s.c)); sayIt(); } });
  $('#ar-f').addEventListener('input', sayIt);
  $('#scrim').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'ar-f') { e.preventDefault(); $('[data-k="ar-ok"]').click(); } });
  S.arCtx = { sits };
}
function addRuleOk() {
  const x = it(); const src = $('#ar-f').value.trim(); let n;
  try { n = parseFormula(src); } catch (e) { $('#ar-say').textContent = e.message; $('#ar-f').setAttribute('aria-invalid', 'true'); $('#ar-f').focus(); return; }
  const errs = []; const t = checkExpr(n, declEnv(x), errs);
  if (errs.some((e) => e.sev !== 'warning') || (t && t.b !== 'boolean' && t.b !== 'any')) { $('#ar-say').textContent = (errs[0] && errs[0].msg) || 'The formula must be true or false, for example SCORE >= 3.'; $('#ar-f').setAttribute('aria-invalid', 'true'); $('#ar-f').focus(); return; }
  const which = $('#ar-fb').value; const qi = $('#ar-quick').value;
  closeDialog(null);
  let fb; let no;
  change(() => {
    const strip = (k) => ({ q: k.q, a: k.a, k: k.k.map(strip), ...(k.text !== undefined ? { text: k.text } : {}) });
    const quick = qi !== '' && printFormula(condExpr(S.arCtx.sits[+qi].c)) === printFormula(n) ? S.arCtx.sits[+qi].c : null;
    let mark = quick ? markOf(x, quick).id : null;
    if (which.startsWith('new')) {
      if (!mark || JSON.stringify(x.rules).includes(JSON.stringify(mark))) mark = 'RULE_' + (ruleRows(x).filter((r) => r.no).pop().no + 1);
      fb = { fid: nid(), kind: which === 'new-modal' ? 'modal' : 'block', cond: { t: 'custom', out: 'FEEDBACK', v: mark }, sh: 'show', title: which === 'new-modal' ? 'Feedback' : '', text: '', live: which === 'new-modal' ? '' : 'polite', attrs: {} };
      x.fbs[fb.fid] = fb;
      if (fb.kind === 'modal') x.modals.push(fb.fid); else { const last = x.body.map((b) => b.t).lastIndexOf('q'); x.body.splice(last + 1, 0, { t: 'fb', fid: fb.fid }); }
    } else { fb = x.fbs[which]; mark = markOf(x, fb.cond).id; }
    ensureOut(x, 'FEEDBACK');
    x.rules.push(IF(strip(n), [addMark(mark)]));
    no = ruleRows(x).filter((r) => r.kind === 'if').pop().no;
  });
  S.row = ruleRows(x).findIndex((r) => r.no === no && r.kind === 'if');
  render('row' + S.row);
  say(`Rule ${no} added: if ${sayExpr(n, sayEnv())}, the feedback “${fb.text || 'new, still empty'}” shows. Go to it from Who sees what, or with View › Page.`);
}
function declEnv(x) { const m = new Map(); for (const q of x.qs) m.set(q.rid, { kind: 'response', b: q.bt, c: q.card }); for (const o of x.outs) m.set(o.id, { kind: 'outcome', b: o.a['base-type'], c: o.a.cardinality }); m.set('completionStatus', { kind: 'outcome', b: 'identifier', c: 'single' }); return { decl: (id) => m.get(id) }; }

/** Standard → custom ("Edit the rules myself"). */
function goCustom() {
  const x = it();
  change(() => { if (x.mode === 'template') settleMode(x); x.rules = clone(standardRules(x) || []); x.outs = clone(stdOutcomes(x)); for (const f of allFbs(x)) { const m = markOf(x, f.cond); f.cond = { t: 'custom', out: m.out, v: m.id }; } x.mode = 'custom'; });
  render('m-addrule'); say('Scoring is now custom. The rules stay the same; you can change them. Ctrl+Z goes back to standard scoring.');
}

/** Insert › Hint button (ADR 0032 point 3): the item becomes adaptive; then write the hint. */
function insertHint() {
  const x = it(); const c = ctxOf();
  if (x.mode === 'custom') { say('Scoring is custom: add the hint button in the full editor and give it a rule in Scoring › Rules.'); return; }
  if (S.view !== 'page') { S.view = 'page'; }
  let rid;
  change(() => { let n = 1; while (x.qs.some((q) => q.rid === 'HINT_' + n)) n++; rid = 'HINT_' + n; x.qs.push({ rid, kind: 'hint', card: 'single', bt: 'boolean', correct: [], points: 1, title: 'Show hint', before: 'Not sure?' }); const at = c.i ?? x.body.length - 1; x.body.splice(at + 1, 0, { t: 'q', rid }); x.adaptive = true; settleMode(x); });
  S.sel = 'q-' + rid; S.info[S.cur] = 'This item is now adaptive, so that asking for a hint does not cost an attempt. Ctrl+Z undoes it.';
  render();
  say('Hint button added. The item is now adaptive; a hint does not cost an attempt. Write the hint text.');
  addFeedbackDialog({ where: 'below', cond: { t: 'hint', rid } });
}

// ---------------------------------------------------------------------------------------------------------------
// menus (menubar, Shift+F10 actions)
const MENUS = () => {
  const x = it(); const c = ctxOf();
  return [
    ['File', [['Save (shows the QTI)', 'xml', 'Ctrl+S']]],
    ['Edit', [['Undo', 'undo', 'Ctrl+Z'], ['Redo', 'redo', 'Ctrl+Y'], ['Delete feedback', 'delfb', 'Delete', c.fb ? '' : 'Select a piece of feedback first.']]],
    ['View', [['Page', 'v-page'], ['Scoring', 'v-scoring'], ['QTI (read-only)', 'xml'], ['Try it', 'v-try', 'Ctrl+F2'], ['Who sees what', 'pane-who'], ['Problems', 'pane-problems', 'F8'], [S.qn ? 'Hide QTI names' : 'Show QTI names', 'qn']]],
    ['Insert', [['Feedback…', 'addfb', 'Ctrl+Shift+F'], ['Pop-up after submitting…', 'addmodal'], ['Feedback in every answer', 'addeach', '', c.rid && x.qs.find((q) => q.rid === c.rid).kind === 'choice' ? '' : 'Select a multiple-choice question first.'], ['Hint button', 'hint', '', x.mode === 'custom' ? 'Scoring is custom: hint buttons need your own rules.' : ''], ['Feedback rule…', 'addrule', '', x.mode === 'custom' ? '' : 'Only with custom scoring; standard rules follow the page.'], ['Test feedback…', 'none', '', 'Test feedback belongs to a test: Test › Feedback (step 8).']]],
  ];
};
function menubarHtml() { return MENUS().map(([t], i) => `<li role="none"><button class="mtop" role="menuitem" aria-haspopup="menu" aria-expanded="${S.menu === i}" data-act="menu" data-v="${i}" data-k="menu-${i}" tabindex="${i === 0 ? 0 : -1}">${t}</button>${S.menu === i ? `<ul class="menu" role="menu" aria-label="${t}">${MENUS()[i][1].map(([l, a, k, off], j) => `<li role="none"><button class="mi" role="menuitem" data-act="mi" data-v="${a}" data-k="mi-${i}-${j}" tabindex="-1" ${off ? `aria-disabled="true" title="${h(off)}"` : ''}>${h(l)}${off ? `<span class="sr">. ${h(off)}</span>` : ''}${k ? `<span class="k">${h(KEY(k))}</span>` : ''}</button></li>`).join('')}</ul>` : ''}</li>`).join(''); }
function ctxMenu() {
  const c = ctxOf(); const x = it();
  const items = [['Add feedback…', 'addfb', 'Ctrl+Shift+F']];
  if (c.rid && x.qs.find((q) => q.rid === c.rid).kind === 'choice') items.push(['Feedback in every answer', 'addeach']);
  if (c.fb) items.push(['Delete feedback', 'delfb', 'Delete']);
  const el = $(`[data-k="${S.sel}"]`); const r = el.getBoundingClientRect(); const a = $('#app').getBoundingClientRect();
  const m = document.createElement('ul'); m.className = 'menu ctx'; m.id = 'ctx'; m.setAttribute('role', 'menu'); m.setAttribute('aria-label', 'Actions'); m.style.left = (r.left - a.left + 20) + 'px'; m.style.top = (r.top - a.top + 24) + 'px';
  m.innerHTML = items.map(([l, v, k], j) => `<li role="none"><button class="mi" role="menuitem" data-act="mi" data-v="${v}" data-k="ctx-${j}" tabindex="-1">${h(l)}${k ? `<span class="k">${h(KEY(k))}</span>` : ''}</button></li>`).join('');
  $('#app').appendChild(m); $('[data-k="ctx-0"]').focus();
}
const closeCtx = () => { const m = $('#ctx'); if (m) { m.remove(); focusSel(); } };

// ---------------------------------------------------------------------------------------------------------------
// render
function toolbarHtml() {
  const x = it(); const sts = exampleStudents(x);
  return `<button class="tbtn" data-act="undo" data-k="tb-undo" aria-label="Undo" title="Undo (${KEY('Ctrl+Z')})">${ico('undo')}</button><button class="tbtn" data-act="redo" data-k="tb-redo" aria-label="Redo" title="Redo (${KEY('Ctrl+Y')})">${ico('redo')}</button><span class="tb-sep"></span>
  <button class="tbtn" data-act="addfb" data-k="tb-addfb" title="Add feedback (${KEY('Ctrl+Shift+F')})">${ico('fb')}Add feedback</button><button class="tbtn" data-act="hint" data-k="tb-hint" ${x.mode === 'custom' ? 'aria-disabled="true" title="Scoring is custom: hint buttons need your own rules."' : ''}>${ico('hint')}Hint button</button><span class="tb-sep"></span>
  <label class="tb-lbl" for="showas">Show as</label><select class="sel" id="showas" data-k="showas" ${S.view !== 'page' ? 'disabled' : ''}><option value="">Author (everything)</option>${sts.map((s) => `<option value="${h(s.key)}" ${S.showAs === s.key ? 'selected' : ''}>Student: ${h(s.name)}</option>`).join('')}</select>
  <button class="tbtn" data-act="prevst" data-k="tb-prev" aria-label="Previous student" title="Previous student" ${S.view !== 'page' ? 'aria-disabled="true"' : ''}>${ico('prev')}</button><button class="tbtn" data-act="nextst" data-k="tb-next" aria-label="Next student" title="Next student" ${S.view !== 'page' ? 'aria-disabled="true"' : ''}>${ico('next')}</button>
  <span class="grow"></span><button class="tbtn" data-act="v-try" data-k="tb-try" aria-pressed="${S.view === 'try'}" title="Try it (${KEY('Ctrl+F2')})">${ico('play')}Try it</button>`;
}
function render(focusK) {
  const ae = document.activeElement; const keep = focusK || (ae && ae.dataset && ae.dataset.k);
  const x = it();
  $('#wtitle').textContent = `${x.file} — QTI Editor`;
  $('#menubar').innerHTML = menubarHtml();
  $('#toolbar').innerHTML = toolbarHtml();
  $('#doctabs').innerHTML = S.docs.map((d, i) => `<button role="tab" class="doctab" aria-selected="${i === S.cur}" tabindex="${i === S.cur ? 0 : -1}" data-act="doc" data-v="${i}" data-k="doc-${i}">${h(d.file)}</button>`).join('');
  const ps = problems();
  let main;
  if (S.view === 'page') main = pageHtml();
  else if (S.view === 'scoring') main = scoringHtml();
  else if (S.view === 'xml') main = `<div class="desk xmlv"><pre class="xml" tabindex="0" data-k="xmlpre" aria-label="QTI of this item, read-only">${h(writeItem(x))}</pre></div>`;
  else main = tryHtml();
  const pane = S.view === 'page' && S.paneOpen ? `<section class="pane" aria-label="Feedback overview"><div class="panetabs"><div class="tabl" role="tablist" aria-label="Overview">${[['who', 'Who sees what'], ['problems', `Problems (${ps.length})`]].map(([k, l]) => `<button role="tab" class="sheettab" id="tab-${k}" data-act="pane" data-v="${k}" data-k="tab-${k}" aria-selected="${S.pane === k}" aria-controls="panebody" tabindex="${S.pane === k ? 0 : -1}">${l}</button>`).join('')}</div><span class="grow"></span><button class="tbtn" data-act="closepane" data-k="pane-x" aria-label="Close the overview">×</button></div><div class="panebody" id="panebody" role="tabpanel" aria-labelledby="tab-${S.pane}">${S.pane === 'who' ? whoHtml() : problemsHtml()}</div></section>` : '';
  $('#docbody').innerHTML = `<div class="mainarea">${main}</div>${pane}`;
  $('#side').innerHTML = `<div class="sidehead" id="sidehead">${S.view === 'try' ? 'Result' : 'Properties'}</div><div class="sidebody${S.qn ? ' show-qn' : ''}">${S.view === 'try' ? resultHtml() : propsHtml()}</div>`;
  const nfb = allFbs(x).length; const errs = ps.filter((p) => p.sev === 'error').length;
  $('#status').innerHTML = `<button data-act="pane-who" data-k="st-who">${ico('who')}Feedback: ${nfb}</button><button data-act="pane-problems" data-k="st-prob">${ico(ps.length ? 'warn' : 'ok')}${ps.length ? `${ps.length} problem${ps.length > 1 ? 's' : ''}${errs ? ` (${errs} error${errs > 1 ? 's' : ''})` : ''}` : 'No problems'}</button><span class="modepill">${x.mode === 'custom' ? 'Scoring: custom' : x.mode === 'template' ? 'Scoring: standard (template)' : x.mode === 'none' ? 'Scoring: none' : 'Scoring: standard'}${x.adaptive ? ' · adaptive' : ''}</span><span class="grow" id="smsg"></span><span class="views">${[['page', 'Page'], ['scoring', 'Scoring'], ['xml', 'QTI'], ['try', 'Try it']].map(([k, l]) => `<button data-act="v-${k}" data-k="view-${k}" aria-pressed="${S.view === k}">${l}</button>`).join('')}</span>`;
  // focus: the same control, never body (vlak.md §4)
  const el = keep && $(`[data-k="${CSS.escape(keep)}"]`);
  if (el && !el.closest('[hidden]')) { el.focus(); if (el.isContentEditable) caretEnd(el); }
  if (!$('#scrim') && (!el || document.activeElement !== el)) focusSel();
}
/** After typing: refresh the overview and Properties without touching the page (the caret stays). */
function refreshPanels() { const pb = $('#panebody'); if (pb && !pb.contains(document.activeElement)) pb.innerHTML = S.pane === 'who' ? whoHtml() : problemsHtml(); const sb = $('#side .sidebody'); if (sb && !sb.contains(document.activeElement) && S.view === 'page') sb.innerHTML = propsHtml(); }
function caretEnd(el) { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function focusSel() {
  const k = S.view === 'page' ? S.sel : S.view === 'scoring' ? (S.sheet === 'rules' && $('#tg') ? 'row' + S.row : 'sheettab-' + S.sheet) : S.view === 'xml' ? 'xmlpre' : 't-submit';
  const el = k && $(`[data-k="${CSS.escape(k)}"]`);
  if (el) el.focus(); else { const any = $('#paper [tabindex="0"]') || $('[data-k="tb-addfb"]'); any.focus(); }
}
function select(k, focus = true) { S.sel = k; render(focus ? k : undefined); }
function setView(v) { if (v === 'try') { startTry(); S.showAs = null; } S.view = v; render(); focusSel(); if (v === 'try') say('Try it: answer as a student. The item session works out score and feedback. Escape goes back to the page.'); }

// ---------------------------------------------------------------------------------------------------------------
// events
function act(a, v, el) {
  const x = it();
  if (el && el.getAttribute('aria-disabled') === 'true') { say(el.title || 'Not available here.'); return; }
  switch (a) {
    case 'doc': S.cur = +v; S.sel = firstStop(); S.showAs = null; S.row = 0; if (S.view === 'try') startTry(); render('doc-' + v); break;
    case 'menu': S.menu = S.menu === +v ? null : +v; render(S.menu === null ? 'menu-' + v : `mi-${v}-0`); break;
    case 'mi': { const m = S.menu; S.menu = null; if ($('#ctx')) $('#ctx').remove(); render(); if (m !== null) $(`[data-k="menu-${m}"]`); act(v); break; }
    case 'addfb': addFeedbackDialog(); break;
    case 'addmodal': addFeedbackDialog({ where: 'modal' }); break;
    case 'addeach': addFeedbackDialog({ where: 'each' }); break;
    case 'addrule': if (x.mode === 'custom') { if (S.view !== 'scoring') { S.view = 'scoring'; S.sheet = 'rules'; render(); } addRuleDialog(); } break;
    case 'af-ok': addFeedbackOk(); break;
    case 'ar-ok': addRuleOk(); break;
    case 'dlgclose': closeDialog(); break;
    case 'hint': insertHint(); break;
    case 'undo': restore(S.undo, S.redo); say('Undone.'); break;
    case 'redo': restore(S.redo, S.undo); say('Redone.'); break;
    case 'delfb': { const c = ctxOf(); if (!c.fb) { say('Select a piece of feedback first.'); return; } const all = stops(); const next = all[all.indexOf(S.sel) + 1] || all[all.indexOf(S.sel) - 1]; change(() => { const f = c.fb; delete x.fbs[f.fid]; x.body = x.body.filter((b) => b.fid !== f.fid); x.modals = x.modals.filter((m) => m !== f.fid); for (const q of x.qs) if (q.opts) for (const o of q.opts) o.fb = o.fb.filter((y) => y !== f.fid); settleMode(x); }); S.sel = next === 'fb-' + c.fb.fid ? firstStop() : next; render(S.sel); say('Feedback deleted. Ctrl+Z restores it.'); break; }
    case 'goto': S.view = 'page'; S.showAs = null; select(v); say(`${$(`[data-k="${v}"]`)?.getAttribute('aria-label') || 'Selected'}.`); break;
    case 'showas': S.showAs = S.showAs === v ? null : v; render('col-' + v); announceShow(); break;
    case 'showall': S.showAs = null; render(S.sel); announceShow(); break;
    case 'prevst': case 'nextst': { const sts = exampleStudents(x); const i = sts.findIndex((s) => s.key === S.showAs); const j = a === 'nextst' ? (i + 1) % sts.length : i <= 0 ? sts.length - 1 : i - 1; S.showAs = sts[j].key; render(a === 'nextst' ? 'tb-next' : 'tb-prev'); announceShow(); break; }
    case 'pane': S.pane = v; render('tab-' + v); break;
    case 'pane-who': case 'pane-problems': S.view = 'page'; S.paneOpen = true; S.pane = a.slice(5); render('tab-' + S.pane); break;
    case 'closepane': S.paneOpen = false; render(S.sel); say('Overview closed. View › Who sees what opens it again.'); break;
    case 'dismiss': S.info[S.cur] = null; render(S.sel); break;
    case 'openrules': S.view = 'scoring'; S.sheet = 'rules'; { const rows = ruleRows(x); const g = rows.findIndex((r) => r.group === 'Feedback' || (r.kind !== 'group' && /FEEDBACK/.test(rowFormula(r)))); S.row = Math.max(0, g); } render('row' + S.row); break;
    case 'custom': goCustom(); break;
    case 'fixadapt': fixAdapt(); break;
    case 'sheet': S.sheet = v; render('sheettab-' + v); break;
    case 'v-page': case 'v-scoring': case 'v-try': case 'v-xml': setView(a.slice(2)); break;
    case 'xml': setView('xml'); break;
    case 'qn': S.qn = !S.qn; render(); say(S.qn ? 'QTI names shown in Properties.' : 'QTI names hidden.'); break;
    case 'tryhint': trySubmit(v); break;
    case 'trysubmit': trySubmit(null); break;
    case 'tryagain': startTry(); render('t-submit'); say('Started again.'); break;
    case 'keep': { const T = S.tri; x.kept = x.kept || []; const n = x.kept.length + 1; x.kept.push({ key: 'kept-' + n, name: `My student ${n}`, attempts: clone(T.attempts) }); memo.clear(); render('t-keep'); say(`Kept as “My student ${n}”: a new column in Who sees what.`); break; }
    case 'none': break;
  }
}
function announceShow() {
  const x = it(); if (!S.showAs) { say('Page shows everything again, with editor labels.'); return; }
  const st = exampleStudents(x).find((s) => s.key === S.showAs); const r = runStudent(x, st);
  const fbs = allFbs(x); const n = fbs.filter((f) => fbVisible(x, f, r.last.outcomes)).length;
  say(`Page now shows: ${st.name} (${answersLine(x, st)}). Score ${fmtVal(r.last.outcomes.SCORE)}. ${n} of ${fbs.length} feedback shown, ${fbs.length - n} hidden.`);
}
function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (S.menu !== null && !e.target.closest('.menubar')) { S.menu = null; render(); }
  if ($('#ctx') && !e.target.closest('#ctx')) $('#ctx').remove();
  if (b) { e.preventDefault(); act(b.dataset.act, b.dataset.v, b); return; }
  const st = e.target.closest('#paper [data-k]');
  if (st && S.view === 'page') { const k = st.dataset.k; if (k.startsWith('fbt-')) { if (S.sel !== 'fb-' + st.dataset.fid) { S.sel = 'fb-' + st.dataset.fid; render(k); } return; } select(k); }
  const row = e.target.closest('tr[data-row]'); if (row) { S.row = +row.dataset.row; render('row' + S.row); }
}
function onInput(e) {
  const t = e.target; const x = it();
  if (t.dataset.fid && t.isContentEditable) { const fb = x.fbs[t.dataset.fid]; if (S.typing !== fb.fid) { S.undo.push({ cur: S.cur, s: snap() }); S.redo = []; S.typing = fb.fid; } fb.text = t.innerText.replace(/\n+$/, ''); memo.clear(); clearTimeout(S.refT); S.refT = setTimeout(refreshPanels, 250); return; }
  if (t.closest('.cand')) { if (t.dataset.rid) S.tri.resp[t.dataset.rid] = t.value; else { const q = x.qs.find((q) => t.name === 't-' + q.rid); if (q) S.tri.resp[q.rid] = q.card === 'single' ? t.value : [...document.querySelectorAll(`input[name="t-${q.rid}"]:checked`)].map((i) => i.value); } }
}
function onChange(e) {
  const t = e.target; const x = it(); const c = ctxOf(); const k = t.dataset.k;
  if (k === 'showas') { S.showAs = t.value || null; render('showas'); announceShow(); return; }
  if (!c.fb || !k || !k.startsWith('p-')) return;
  const fb = c.fb;
  change(() => {
    if (k === 'p-cond') { const s = situations(x).filter((s) => !s.off)[+t.value]; fb.cond = clone(s.c); }
    if (k === 'p-n') { const n = +t.value; if (n >= 0) fb.cond.n = n; }
    if (k.startsWith('p-kind-')) { const to = t.value; if (to !== fb.kind) { if (to === 'modal') { x.body = x.body.filter((b) => b.fid !== fb.fid); x.modals.push(fb.fid); fb.live = ''; fb.title = fb.title || 'Feedback'; } else { x.modals = x.modals.filter((m) => m !== fb.fid); const last = x.body.map((b) => b.t).lastIndexOf('q'); x.body.splice(last + 1, 0, { t: 'fb', fid: fb.fid }); fb.live = 'polite'; } fb.kind = to; } }
    if (k === 'p-title') fb.title = t.value;
    if (k.startsWith('p-sh-')) fb.sh = t.value;
    if (k === 'p-live') fb.live = t.checked ? 'polite' : '';
    if ((k === 'p-out' || k === 'p-id') && x.mode !== 'custom') { if (x.mode === 'template') settleMode(x); x.rules = clone(standardRules(x) || []); x.outs = clone(stdOutcomes(x)); for (const f of allFbs(x)) { const m = markOf(x, f.cond); f.cond = { t: 'custom', out: m.out, v: m.id }; } x.mode = 'custom'; S.info[S.cur] = 'Scoring is now custom: you typed your own feedback variable or value, so the rules are yours to write (Scoring › Rules). Ctrl+Z goes back.'; }
    if (k === 'p-out' || k === 'p-id') { const m = markOf(x, fb.cond); fb.cond = { t: 'custom', out: k === 'p-out' ? t.value.trim() : m.out, v: k === 'p-id' ? t.value.trim() : m.id }; }
    const at = { 'p-xid': 'id', 'p-cls': 'class', 'p-lang': 'xml:lang' }[k]; if (at) { if (t.value.trim()) fb.attrs[at] = t.value.trim(); else delete fb.attrs[at]; }
    settleMode(x);
  });
  // render after the focus has moved on (Tab out of a field), so it stays on the control it went to
  setTimeout(() => { const a = document.activeElement; render(a && a.dataset && a.dataset.k ? a.dataset.k : k); say(`Feedback changed: ${fbLabel(x, fb).toLowerCase()}.`); }, 0);
}
const REGIONS = ['#menubar', '#toolbar', '#doctabs', '#paper, .sheetwrap, .cand, .xmlv', '.pane', '#side', '#status'];
function f6(back) {
  const ae = document.activeElement; let i = REGIONS.findIndex((r) => ae.closest(r)); const n = REGIONS.length;
  for (let s = 1; s <= n; s++) { const r = $(REGIONS[(i + (back ? -s : s) + n * 2) % n]); if (!r) continue; const f = r.matches('#paper') ? $(`[data-k="${S.sel}"]`) : r.querySelector('[tabindex="0"], button:not([tabindex="-1"]), select, input, summary, [contenteditable]:not([tabindex="-1"])'); if (f) { f.focus(); return; } }
}
function onKey(e) {
  const t = e.target; const k = e.key; const mod = e.ctrlKey || e.metaKey; const x = it();
  if ($('#scrim')) {
    if (k === 'Escape') { e.preventDefault(); closeDialog(); return; }
    if (k === 'Tab') { const f = [...$('#scrim').querySelectorAll('input:not([disabled]), select, button')].filter((el) => el.type !== 'radio' || el.checked || !$('#scrim').querySelector(`input[name="${el.name}"]:checked`)); const i = f.indexOf(t); if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); } }
    return;
  }
  if ($('#ctx')) { const items = [...$('#ctx').querySelectorAll('.mi')]; const i = items.indexOf(t); if (k === 'Escape' || k === 'Tab') { e.preventDefault(); closeCtx(); } else if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); items[(i + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); } return; }
  if (mod && e.shiftKey && (k === 'F' || k === 'f')) { e.preventDefault(); if (t.isContentEditable && t.dataset.fid) S.sel = 'fb-' + t.dataset.fid; addFeedbackDialog(); return; }
  if (mod && k === 'F2') { e.preventDefault(); setView(S.view === 'try' ? 'page' : 'try'); return; }
  if (mod && !e.shiftKey && (k === 'z' || k === 'Z') && !t.isContentEditable && t.tagName !== 'INPUT') { e.preventDefault(); act('undo'); return; }
  if (mod && (k === 'y' || k === 'Y' || (e.shiftKey && (k === 'z' || k === 'Z'))) && !t.isContentEditable && t.tagName !== 'INPUT') { e.preventDefault(); act('redo'); return; }
  if (k === 'F6') { e.preventDefault(); f6(e.shiftKey); return; }
  if (k === 'F8') { e.preventDefault(); const ps = problems(); S.view = 'page'; S.paneOpen = true; S.pane = 'problems'; const p = ps.find((p) => p.target); if (p && !e.shiftKey) { S.sel = p.target; render(p.target); say(p.msg); } else render('tab-problems'); return; }
  if (mod && (k === 'PageDown' || k === 'PageUp') && S.view === 'scoring') { e.preventDefault(); const o = ['points', 'variables', 'rules']; S.sheet = o[(o.indexOf(S.sheet) + (k === 'PageDown' ? 1 : 2)) % 3]; render('sheettab-' + S.sheet); return; }
  if (e.altKey && !mod && /^[fevi]$/i.test(k)) { e.preventDefault(); const i = 'fevi'.indexOf(k.toLowerCase()); S.menu = i; render(`mi-${i}-0`); return; }
  // menus
  if (t.closest('.menubar')) {
    const top = t.classList.contains('mtop'); const mi = t.classList.contains('mi');
    if (k === 'Escape') { e.preventDefault(); const m = S.menu; S.menu = null; render(m !== null ? 'menu-' + m : undefined); if (m === null) focusSel(); return; }
    if (mi && (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End')) { e.preventDefault(); const items = [...t.closest('.menu').querySelectorAll('.mi')]; const i = items.indexOf(t); const j = k === 'Home' ? 0 : k === 'End' ? items.length - 1 : (i + (k === 'ArrowDown' ? 1 : -1) + items.length) % items.length; items[j].focus(); return; }
    if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); const n = MENUS().length; const cur = S.menu ?? +t.dataset.k.split('-')[1]; const j = (cur + (k === 'ArrowRight' ? 1 : -1) + n) % n; if (S.menu !== null) { S.menu = j; render(`mi-${j}-0`); } else $(`[data-k="menu-${j}"]`).focus(); return; }
    if (top && (k === 'ArrowDown' || k === 'Enter' || k === ' ')) { e.preventDefault(); S.menu = +t.dataset.v; render(`mi-${S.menu}-0`); return; }
    return;
  }
  // page block model
  if (S.view === 'page' && t.closest('#paper')) {
    if (t.isContentEditable) {
      if (k === 'Escape') { e.preventDefault(); select('fb-' + t.dataset.fid); say(`${fbLabel(x, x.fbs[t.dataset.fid])}. Block selected.`); }
      else if (k === 'Enter' && x.fbs[t.dataset.fid].kind === 'inline') e.preventDefault();
      return;
    }
    const all = stops(); const i = all.indexOf(t.dataset.k);
    if (i >= 0) {
      if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); const j = Math.max(0, Math.min(all.length - 1, i + (k === 'ArrowDown' ? 1 : -1))); if (j === i) say(k === 'ArrowDown' ? 'Already at the end.' : 'Already at the top.'); select(all[j]); return; }
      if (k === 'Home' || k === 'End') { e.preventDefault(); select(all[k === 'Home' ? 0 : all.length - 1]); return; }
      if (k === 'Enter' && t.dataset.k.startsWith('fb-')) { e.preventDefault(); const ed = $(`[data-k="fbt-${t.dataset.k.slice(3)}"]`); if (ed) { ed.focus(); caretEnd(ed); } return; }
      if (k === 'Enter' && t.dataset.k.startsWith('hid')) return;
      if (k === 'Delete' && t.dataset.k.startsWith('fb-')) { e.preventDefault(); act('delfb'); return; }
      if ((k === 'F10' && e.shiftKey) || k === 'ContextMenu') { e.preventDefault(); ctxMenu(); return; }
      if (mod && k === 'Enter' && t.dataset.k.startsWith('o-')) { e.preventDefault(); const c = ctxOf(); const q = x.qs.find((q) => q.rid === c.rid); change(() => { q.correct = q.card === 'single' ? [c.oid] : q.correct.includes(c.oid) ? q.correct.filter((v) => v !== c.oid) : [...q.correct, c.oid]; settleMode(x); }); render(S.sel); say(`Answer “${optText(x, c.rid, c.oid)}” marked correct.`); return; }
    }
    return;
  }
  if (S.view === 'try' && k === 'Escape') { e.preventDefault(); setView('page'); return; }
  // rules treegrid
  if (t.closest('#tg') && t.dataset.row !== undefined) {
    const n = ruleRows(x).length;
    if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'Home' || k === 'End') { e.preventDefault(); S.row = k === 'Home' ? 0 : k === 'End' ? n - 1 : Math.max(0, Math.min(n - 1, S.row + (k === 'ArrowDown' ? 1 : -1))); render('row' + S.row); return; }
    if (k === 'Enter' || k === 'F2') { e.preventDefault(); $('#finput').focus(); return; }
  }
  if (t.id === 'finput') {
    if (k === 'Escape') { e.preventDefault(); render('row' + S.row); return; }
    if (k === 'Enter' && !t.readOnly) { e.preventDefault(); applyFormula(t.value); return; }
  }
  if (t.closest('.sheettabs') && (k === 'ArrowRight' || k === 'ArrowLeft')) { e.preventDefault(); const o = ['points', 'variables', 'rules']; S.sheet = o[(o.indexOf(S.sheet) + (k === 'ArrowRight' ? 1 : 2)) % 3]; render('sheettab-' + S.sheet); return; }
  if ((t.closest('.panetabs') || t.closest('#doctabs')) && (k === 'ArrowRight' || k === 'ArrowLeft') && t.getAttribute('role') === 'tab') { e.preventDefault(); const tabs = [...t.parentElement.querySelectorAll('[role="tab"]')]; const j = (tabs.indexOf(t) + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length; tabs[j].click(); return; }
}
function applyFormula(src) {
  const x = it(); const rows = ruleRows(x); const r = rows[S.row];
  const body = src.replace(/^\s*(ELSE IF|IF)\s+/i, '').replace(/^\s*[\w.]+\s*:=\s*/, '');
  let n; try { n = parseFormula(body); } catch (e) { $('#fhint').innerHTML = `<span class="err">${h(e.message)}</span>`; $('#finput').setAttribute('aria-invalid', 'true'); say(e.message); return; }
  const strip = (k) => ({ q: k.q, a: k.a, k: k.k.map(strip), ...(k.text !== undefined ? { text: k.text } : {}) });
  change(() => { r.node.x = strip(n); });
  render('row' + S.row); say(`Rule ${r.no} changed: ${sayExpr(n, sayEnv())}.`);
}

// ---------------------------------------------------------------------------------------------------------------
// start
for (const [f, xml] of Object.entries(SAMPLES)) { if (f.startsWith('6-')) continue; S.docs.push(readItem(xml, f.replace(/^\d-/, ''))); }
S.sel = firstStop();
document.addEventListener('click', onClick);
document.addEventListener('keydown', onKey);
document.addEventListener('input', onInput);
document.addEventListener('change', onChange);
document.addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.sec) S.secOpen[d.dataset.sec] = d.open; }, true);
// a stop that gets the focus (Tab, a click, a test) becomes the selection: Properties follow it
document.addEventListener('focusin', (e) => { const el = e.target; if (S.view !== 'page' || !el.closest || !el.closest('#paper') || el.isContentEditable) return; const k = el.dataset.k; if (k && stops().includes(k) && S.sel !== k) { S.sel = k; render(k); } });
render(); $('#paper [tabindex="0"]').focus();
window.qte = {
  S, it, xml: () => writeItem(it()), students: () => exampleStudents(it()).map((s) => ({ key: s.key, name: s.name })),
  who: () => { const x = it(); return Object.fromEntries(exampleStudents(x).map((s) => { const r = runStudent(x, s); return [s.key, { score: fmtVal(r.last.outcomes.SCORE), status: r.last.status, shown: allFbs(x).filter((f) => fbVisible(x, f, r.last.outcomes)).map((f) => f.text) }]; })); },
  problems: () => problems().map((p) => p.id + ' ' + p.sev),
  open: (xml, name) => { S.docs.push(readItem(xml, name)); S.cur = S.docs.length - 1; S.sel = firstStop(); render(); return { mode: it().mode, conds: allFbs(it()).map((f) => f.cond.t) }; },
  sample: (f) => SAMPLES[f],
  reread: () => { const x = readItem(writeItem(it()), 'reread.xml'); return { mode: x.mode, conds: allFbs(x).map((f) => f.cond.t), same: writeItem(x) === writeItem(it()) }; },
};
