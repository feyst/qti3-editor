// ===== Test flow (selection, ordering, navigation): STAND-IN until model-dev's test session =========================
// Asked of model-dev (createTestSession: plan / next / submit / outcomes / trace). Until then this small walker drives the
// engine of packages/qti-model; it computes no value itself: random numbers (seededRandom), item scoring
// (createItemSession), conditions (evaluateRuleCondition) and test outcomes (runOutcomeProcessing on
// createTestEnvironment) all come from the engine. What it decides itself, following info §2.8:
//   - selection: `select` children, `required` ones always, `with-replacement` may repeat; selected keep their order;
//   - ordering: `shuffle` moves the non-`fixed` children; an invisible section with keep-together="false" mixes in;
//   - navigation in a linear part: pre-conditions before, branch rules after (item, section, part); targets forward,
//     EXIT_SECTION / EXIT_TESTPART / EXIT_TEST; nonlinear parts ignore both (TEST-01);
//   - outcome processing after each item (individual) or after the part (simultaneous, ADR 0036 §2);
//   - skipped items stay selected: in OUTCOMEMAX etc. they count (ADR 0036 §1).
const QtiFlow = (() => {
  const kids = (el) => el.children.filter((c) => c.kind === 'element' && c.ns === QTI_NS);
  const kid = (el, n) => kids(el).find((c) => c.name === n);
  const A = (el, a) => el.attributes[a];
  const STRUCT = ['qti-assessment-item-ref', 'qti-assessment-section', 'qti-assessment-section-ref'];

  /** Selected and ordered children of a section (recursive), with what fell out and why. */
  function arrange(sec, rnd, notes) {
    let ch = kids(sec).filter((c) => STRUCT.includes(c.name));
    const sel = kid(sec, 'qti-selection');
    if (sel) {
      const n = +A(sel, 'select'); const repl = A(sel, 'with-replacement') === 'true';
      const req = ch.filter((c) => A(c, 'required') === 'true');
      let picked = [...req];
      if (repl) { while (picked.length < n) picked.push(ch[Math.floor(rnd() * ch.length)]); }
      else { const pool = ch.filter((c) => !req.includes(c)); while (picked.length < n && pool.length) picked.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]); }
      const out = ch.filter((c) => !picked.includes(c));
      notes.push({ section: A(sec, 'identifier'), text: `${A(sec, 'title') || A(sec, 'identifier')}: chose ${picked.length} of ${ch.length}${req.length ? ` (${req.length} required)` : ''}${out.length ? `; not selected: ${out.map((c) => A(c, 'identifier')).join(', ')}` : ''}` });
      ch = repl ? picked : ch.filter((c) => picked.includes(c));
    }
    let units = ch.map((c) => (c.name === 'qti-assessment-section' ? { sec: c, kids: arrange(c, rnd, notes) } : { ref: c }));
    // an invisible section that need not keep together mixes into its parent's ordering
    units = units.flatMap((u) => (u.sec && A(u.sec, 'visible') === 'false' && A(u.sec, 'keep-together') === 'false' ? u.kids.map((k) => ({ ...k, from: u.sec })) : [u]));
    const ord = kid(sec, 'qti-ordering');
    if (ord && A(ord, 'shuffle') === 'true') {
      const fixed = (u) => A(u.sec || u.ref, 'fixed') === 'true';
      const free = units.filter((u) => !fixed(u));
      for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
      let k = 0; units = units.map((u) => (fixed(u) ? u : free[k++]));
      notes.push({ section: A(sec, 'identifier'), text: `${A(sec, 'title') || A(sec, 'identifier')}: shuffled → ${units.map((u) => A(u.sec || u.ref, 'identifier')).join(', ')}` });
    }
    return units;
  }
  /** The plan: per part, the flat sequence of section starts/ends and items. */
  function plan(test, seed) {
    const rnd = QtiE.seededRandom(seed); const notes = []; const parts = [];
    for (const part of kids(test).filter((c) => c.name === 'qti-test-part')) {
      const seq = [];
      const flat = (units, secs) => units.forEach((u) => { if (u.ref) seq.push({ t: 'item', el: u.ref, secs }); else { seq.push({ t: 'start', el: u.sec, secs }); flat(u.kids, [...secs, u.sec]); seq.push({ t: 'end', el: u.sec, secs }); } });
      flat(kids(part).filter((c) => STRUCT.includes(c.name)).map((c) => (c.name === 'qti-assessment-section' ? { sec: c, kids: arrange(c, rnd, notes) } : { ref: c })), []);
      parts.push({ el: part, seq });
    }
    return { parts, notes, rnd };
  }
  /** Effective item session control for a ref: the nearest level that sets the attribute (info §7.19). */
  function control(ref, secs, part, name, dflt) {
    for (const el of [ref, ...[...secs].reverse(), part]) { const c = kid(el, 'qti-item-session-control'); if (c && A(c, name) !== undefined) return A(c, name); }
    return dflt;
  }
  const respOf = (item, how) => {
    const decl = kids(item).find((d) => d.name === 'qti-response-declaration'); const id = A(decl, 'identifier');
    const cr = kid(decl, 'qti-correct-response'); const right = cr ? kids(cr)[0].children.map((t) => t.value || '').join('') : null;
    const choices = []; const walk = (e) => { for (const c of kids(e)) { if (c.name === 'qti-simple-choice') choices.push(A(c, 'identifier')); walk(c); } }; walk(item);
    const wrong = choices.find((c) => c !== right) || 'X';
    const v = (s) => ({ cardinality: 'single', baseType: A(decl, 'base-type'), value: s });
    return how === 'right' ? { [id]: v(right) } : how === 'empty' ? {} : { [id]: v(wrong) };
  };
  /** Runs the test with answers per item-ref identifier: 'right' | 'wrong' | 'empty' | 'wrong-right'. */
  function run(test, items, answers, seed) {
    const P = plan(test, seed); const steps = []; const sessions = {}; let outcomes = {};
    // every selected ref has a session from the start (not attempted): ADR 0036 §1
    for (const p of P.parts) for (const s of p.seq) if (s.t === 'item') { const it = items[A(s.el, 'href')]; if (it) sessions[A(s.el, 'identifier')] = { item: it, responses: {}, outcomes: {}, attempted: false, selected: true }; }
    const op = () => { const env = QtiE.createTestEnvironment(test, sessions); const r = QtiE.runOutcomeProcessing(test, { environment: env }); outcomes = r.outcomes; return r; };
    const cond = (rule) => { const env = QtiE.createTestEnvironment(test, sessions); const ctx = QtiE.createContext(test, { environment: env }); for (const [k, v] of Object.entries(outcomes)) ctx.values.set(k, v); return QtiE.evaluateRuleCondition(rule, ctx); };
    const label = (el) => (el.name === 'qti-assessment-item-ref' ? A(el, 'identifier') : A(el, 'title') || A(el, 'identifier'));
    op();
    let exitTest = false;
    for (let pi = 0; pi < P.parts.length && !exitTest; pi++) {
      const part = P.parts[pi]; const pel = part.el; const linear = A(pel, 'navigation-mode') === 'linear'; const simul = A(pel, 'submission-mode') === 'simultaneous';
      const pre = (el) => { if (!linear && el !== pel) return true; for (const r of kids(el).filter((c) => c.name === 'qti-pre-condition')) { const ok = cond(r); steps.push({ k: 'pre', el, text: `Only if … for ${label(el)}: ${ok ? 'true, shown' : 'false, skipped'}`, ok }); if (!ok) return false; } return true; };
      const branch = (el) => { if (!linear && el !== pel) return null; for (const r of kids(el).filter((c) => c.name === 'qti-branch-rule')) { const ok = cond(r); steps.push({ k: 'branch', el, text: `After ${label(el)}: jump to ${A(r, 'target')}? ${ok ? 'yes' : 'no'}`, ok, target: A(r, 'target') }); if (ok) return A(r, 'target'); } return null; };
      if (!pre(pel)) continue;
      steps.push({ k: 'part', el: pel, text: `${label(pel)} (${linear ? 'linear' : 'nonlinear'}, ${simul ? 'all submitted at the end' : 'submitted per item'})` });
      const seq = part.seq; let i = 0;
      const jumpTo = (target, from) => {
        if (target === 'EXIT_TEST') { exitTest = true; return seq.length; }
        if (target === 'EXIT_TESTPART') return seq.length;
        if (target === 'EXIT_SECTION') { const sec = from.t === 'end' ? from.secs[from.secs.length - 1] : from.secs[from.secs.length - 1]; if (!sec) return seq.length; const e = seq.findIndex((s, j) => j > i && s.t === 'end' && s.el === sec); return e < 0 ? seq.length : e; }
        const j = seq.findIndex((s, k) => k > i && (s.t === 'start' || s.t === 'item') && A(s.el, 'identifier') === target);
        if (j >= 0) return j;
        const other = P.parts.findIndex((pp) => A(pp.el, 'identifier') === target); if (other > pi) { pi = other - 1; return seq.length; }
        return seq.length;
      };
      while (i < seq.length && !exitTest) {
        const s = seq[i];
        if (s.t === 'start') { if (!pre(s.el)) { i = seq.findIndex((x, j) => j > i && x.t === 'end' && x.el === s.el) + 1; steps.push({ k: 'skip', el: s.el, text: `${label(s.el)} skipped` }); continue; } steps.push({ k: 'section', el: s.el, text: label(s.el) }); i++; continue; }
        if (s.t === 'end') { const tg = branch(s.el); if (tg) { const j = jumpTo(tg, s); steps.push({ k: 'jump', el: s.el, text: `→ ${tg}`, skipped: seq.slice(i + 1, j).filter((x) => x.t === 'item').map((x) => A(x.el, 'identifier')) }); i = j; continue; } i++; continue; }
        const ref = s.el; const id = A(ref, 'identifier');
        if (!pre(ref)) { i++; continue; }
        const it = items[A(ref, 'href')];
        if (!it) { steps.push({ k: 'error', el: ref, text: `${id}: item not in the package` }); i++; continue; }
        const max = +control(ref, s.secs, pel, 'max-attempts', '1');
        const sess = QtiE.createItemSession(it, { maxAttempts: max, random: P.rnd });
        const how = answers[id] || 'right';
        const tries = how === 'wrong-right' ? ['wrong', 'right'] : [how];
        let used = 0;
        for (const tr of tries) { if (sess.state === 'closed') break; sess.submit(respOf(it, tr)); used++; }
        const out = sess.reportedOutcomes || sess.outcomes;
        sessions[id] = { item: it, responses: sess.responses, outcomes: out, attempted: true, selected: true };
        steps.push({ k: 'item', el: ref, id, text: `${id}: ${how === 'wrong-right' ? (used > 1 ? 'wrong, then right (attempt 2)' : 'wrong; no second attempt (max ' + max + ')') : how}`, score: out.SCORE, attempts: used, max });
        if (!simul) op();
        const tg = branch(ref); if (tg) { const j = jumpTo(tg, s); steps.push({ k: 'jump', el: ref, text: `→ ${tg}`, skipped: seq.slice(i + 1, j).filter((x) => x.t === 'item').map((x) => A(x.el, 'identifier')) }); i = j; continue; }
        i++;
      }
      if (simul) op();
      const tg = !exitTest && branch(pel); if (tg) { if (tg === 'EXIT_TEST') exitTest = true; else { const k = P.parts.findIndex((pp) => A(pp.el, 'identifier') === tg); if (k > pi) pi = k - 1; } steps.push({ k: 'jump', el: pel, text: `→ ${tg}` }); }
    }
    const final = op();
    return { steps, outcomes: final.outcomes, notes: P.notes, sessions, plan: P };
  }
  return { plan, run, control };
})();
