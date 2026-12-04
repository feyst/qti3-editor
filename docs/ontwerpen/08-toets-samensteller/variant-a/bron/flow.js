// ===== Test flow: a thin adapter over createTestSession of packages/qti-model (model-dev, ADR 0036/0037) ================
// The session plans the test with a seed (selection, ordering), walks it (pre-conditions, branch rules, EXIT_*), runs
// response processing and outcome processing at the moment the submission mode says, and keeps skipped items selected
// (ADR 0036). This file only turns the prototype's answer presets into responses and the session's decisions into the
// sentences of the Route list. It computes nothing itself.
const QtiFlow = (() => {
  const kids = (el) => el.children.filter((c) => c.kind === 'element' && c.ns === QTI_NS);
  const kid = (el, n) => kids(el).find((c) => c.name === n);
  const A = (el, a) => el.attributes[a];
  /** Every element with an identifier in the test, by identifier (for titles in the sentences). */
  const index = (test) => { const m = new Map(); const walk = (e) => { if (A(e, 'identifier') && !m.has(A(e, 'identifier'))) m.set(A(e, 'identifier'), e); kids(e).forEach(walk); }; walk(test); return m; };
  const label = (ix, id) => { const e = ix.get(id); return e && e.name !== 'qti-assessment-item-ref' ? A(e, 'title') || id : id; };
  /** Identifiers of the selected items in the plan, in planned order. */
  const planned = (plan) => { const out = []; const walk = (n) => { if (n.kind === 'item') out.push(n.identifier); n.children.forEach(walk); }; plan.parts.forEach(walk); return out; };
  /** What selection and ordering did, per section with qti-selection or qti-ordering shuffle. */
  function notesOf(test, plan) {
    const ix = index(test); const notes = []; const nodes = new Map();
    const walk = (n) => { if (n.kind === 'section') nodes.set(n.identifier, n); n.children.forEach(walk); }; plan.parts.forEach(walk);
    for (const [id, el] of ix) {
      if (el.name !== 'qti-assessment-section') continue;
      const all = kids(el).filter((c) => c.name === 'qti-assessment-item-ref' || c.name === 'qti-assessment-section' || c.name === 'qti-assessment-section-ref').map((c) => A(c, 'identifier'));
      const n = nodes.get(id); const got = n ? n.children.map((c) => c.identifier) : [];
      const sel = kid(el, 'qti-selection'); const ord = kid(el, 'qti-ordering');
      if (sel) { const out = all.filter((x) => !got.includes(x)); const req = kids(el).filter((c) => A(c, 'required') === 'true').length; notes.push({ section: id, text: `${label(ix, id)}: chose ${got.length} of ${all.length}${req ? ` (${req} required)` : ''}${out.length ? `; not selected: ${out.join(', ')}` : ''}` }); }
      if (ord && A(ord, 'shuffle') === 'true') notes.push({ section: id, text: `${label(ix, id)}: shuffled → ${got.join(', ')}` });
      if (kid(el, 'qti-adaptive-selection')) notes.push({ section: id, text: `${label(ix, id)}: chosen by an adaptive engine; not simulated (ADR 0015)` });
    }
    for (const m of plan.messages) notes.push({ section: '', text: `${m.code}${m.params ? ' ' + Object.entries(m.params).map(([k, v]) => `${k}=${v}`).join(', ') : ''}` });
    return notes;
  }
  const respOf = (item, how) => {
    const decl = kids(item).find((d) => d.name === 'qti-response-declaration'); const id = A(decl, 'identifier');
    const cr = kid(decl, 'qti-correct-response'); const right = cr ? kids(cr)[0].children.map((t) => t.value || '').join('') : null;
    const choices = []; const walk = (e) => { for (const c of kids(e)) { if (c.name === 'qti-simple-choice') choices.push(A(c, 'identifier')); walk(c); } }; walk(item);
    const wrong = choices.find((c) => c !== right) || 'X';
    const v = (s) => ({ cardinality: 'single', baseType: A(decl, 'base-type'), value: s });
    return how === 'right' ? { [id]: v(right) } : how === 'empty' ? {} : { [id]: v(wrong) };
  };
  /** The plan only (for the maximum on the Score sheet): which items a seed selects. */
  function selected(test, items, seed) { return planned(QtiE.createTestSession(test, { items, seed }).plan); }
  /** Runs the test with answers per item-ref identifier: 'right' | 'wrong' | 'empty' | 'wrong-right'. */
  function run(test, items, answers, seed) {
    const ix = index(test); const ts = QtiE.createTestSession(test, { items, seed });
    const steps = []; let nDec = 0; let part = null; let secs = [];
    const decisions = () => {
      for (const d of ts.decisions.slice(nDec)) {
        if (d.kind === 'branch-rule') steps.push({ k: 'branch', text: `After ${label(ix, d.owner)}: jump to ${d.target}? ${d.effect === 'ignored' ? 'ignored' : d.result ? 'yes' : 'no'}`, ok: d.result });
        else steps.push({ k: 'pre', text: `Only if … for ${label(ix, d.owner)}: ${d.effect === 'ignored' ? 'ignored' : d.result ? 'true, shown' : 'false, skipped'}`, ok: d.result });
      }
      nDec = ts.decisions.length;
    };
    const skippedStep = (nav) => { if (nav.skipped.length) steps.push({ k: 'jump', text: `→ skipped by ${nav.skipped[0].rule === 'branch-rule' ? 'a jump' : 'a condition'} of ${label(ix, nav.skipped[0].owner)}`, skipped: nav.skipped.map((s) => s.identifier) }); };
    const done = [];
    decisions();
    let pos = ts.position;
    while (pos) {
      if (pos.part !== part) { part = pos.part; secs = []; steps.push({ k: 'part', text: `${label(ix, part)} (${pos.navigationMode}, ${pos.submissionMode === 'simultaneous' ? 'all submitted at the end' : 'submitted per item'})` }); }
      for (const s of pos.sections) if (!secs.includes(s)) steps.push({ k: 'section', text: label(ix, s) });
      secs = [...pos.sections];
      const id = pos.item; const how = answers[id] || 'right'; const it = items[pos.href];
      const tries = how === 'wrong-right' ? ['wrong', 'right'] : [how]; let used = 0;
      for (const tr of tries) { const r = ts.submit(respOf(it, tr)); used++; if (!r.canRetry) break; }
      const max = pos.control.maxAttempts ?? 1;
      const step = { k: 'item', id, text: `${id}: ${how === 'wrong-right' ? (used > 1 ? 'wrong, then right (attempt 2)' : `wrong; no second attempt (max ${max})`) : how}`, attempts: used, max };
      steps.push(step); done.push([step, pos.session]);
      const nav = ts.next(); decisions(); skippedStep(nav); pos = nav.position;
    }
    // the score of each item as the session reports it (in a simultaneous part only known at the end)
    for (const [step, sess] of done) step.score = sess.reportedOutcomes.SCORE;
    return { steps, outcomes: ts.outcomes, notes: notesOf(test, ts.plan), records: ts.items() };
  }
  return { run, selected };
})();
