import { Editor, Node, mergeAttributes } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';

const V = (location.hash || '#a').slice(1); // a | b | c
const LET = 'ABCDEFGH';
const $ = (id) => document.getElementById(id);
const say = (t) => { const s = $('announce'); s.textContent = ''; setTimeout(() => (s.textContent = t), 30); };

/* ---------- prompt, choice, interaction (variants a and b: node views with content) ---------- */
const Prompt = Node.create({
  name: 'cprompt', content: 'inline*', defining: true,
  parseHTML: () => [{ tag: 'p[data-prompt]', priority: 1000 }],
  renderHTML: () => ['p', { 'data-prompt': '', class: 'prompt', 'data-ph': 'Type the question' }, 0],
});
const SimpleChoice = Node.create({
  name: 'simpleChoice', content: 'inline*', defining: true,
  addAttributes: () => ({ correct: { default: false } }),
  parseHTML: () => [{ tag: 'div[data-choice]' }],
  renderHTML: () => ['div', { 'data-choice': '' }, 0],
  addNodeView() {
    return ({ node, view, getPos }) => {
      const dom = document.createElement('div'); dom.className = 'choice';
      dom.setAttribute('role', 'group'); dom.setAttribute('aria-roledescription', 'answer');
      const radio = document.createElement('span'); radio.className = 'radio'; radio.setAttribute('aria-hidden', 'true'); radio.contentEditable = 'false';
      const contentDOM = document.createElement('span'); contentDOM.className = 'ctext';
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'mark'; btn.contentEditable = 'false';
      btn.addEventListener('mousedown', (e) => e.preventDefault());
      btn.addEventListener('click', () => {
        const pos = getPos(); const $p = view.state.doc.resolve(pos); const parent = $p.parent; const start = $p.start();
        const tr = view.state.tr; let off = start;
        parent.forEach((child, o) => { if (child.type.name === 'simpleChoice') tr.setNodeMarkup(start + o, undefined, { correct: start + o === pos ? !child.attrs.correct : false }); });
        view.dispatch(tr); say('Answer marked.');
      });
      dom.append(radio, contentDOM, btn);
      const render = (n) => { dom.dataset.correct = n.attrs.correct; btn.setAttribute('aria-pressed', String(n.attrs.correct)); btn.textContent = n.attrs.correct ? '✓ Correct' : 'Mark correct'; };
      render(node);
      return { dom, contentDOM, update: (n) => { if (n.type.name !== 'simpleChoice') return false; render(n); return true; }, stopEvent: (e) => e.target === btn, ignoreMutation: (m) => m.type === 'attributes' || m.target === btn || btn.contains(m.target) || m.target === radio };
    };
  },
});
const ChoiceInteraction = Node.create({
  name: 'choiceInteraction', group: 'block', content: 'cprompt simpleChoice+', isolating: true, defining: true,
  parseHTML: () => [{ tag: 'div[data-choice-interaction]' }],
  renderHTML: () => ['div', { 'data-choice-interaction': '' }, 0],
  addNodeView() {
    if (V === 'c') return null;
    return ({ node }) => {
      const dom = document.createElement('div'); dom.className = 'obj'; dom.tabIndex = -1;
      dom.setAttribute('role', 'group'); dom.setAttribute('aria-roledescription', 'multiple choice question');
      const tab = document.createElement('span'); tab.className = 'tab'; tab.contentEditable = 'false'; tab.setAttribute('aria-hidden', 'true'); tab.textContent = 'Multiple choice';
      const contentDOM = document.createElement('div'); contentDOM.className = 'items';
      dom.append(tab, contentDOM);
      return { dom, contentDOM, update: (n) => n.type.name === 'choiceInteraction', ignoreMutation: (m) => m.type === 'attributes' || m.target === tab };
    };
  },
});

/* ---------- inline text entry (atom) ---------- */
const TextEntry = Node.create({
  name: 'textEntry', group: 'inline', inline: true, atom: true, selectable: true,
  addAttributes: () => ({ answer: { default: 'oxygen' } }),
  parseHTML: () => [{ tag: 'span[data-text-entry]' }],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes({ 'data-text-entry': '' }, HTMLAttributes)],
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement('span'); dom.className = 'te'; dom.contentEditable = 'false';
      if (V === 'a') { dom.setAttribute('role', 'group'); dom.setAttribute('aria-roledescription', 'answer box'); dom.setAttribute('aria-label', 'Answer box, correct answer ' + node.attrs.answer); }
      else { dom.setAttribute('role', 'img'); dom.setAttribute('aria-label', 'Text entry box, correct answer ' + node.attrs.answer); }
      dom.innerHTML = '<span aria-hidden="true">▭ ' + node.attrs.answer + '</span>';
      return { dom };
    };
  },
});

/* ---------- variant c: whole interaction as atom + external panel ---------- */
const ChoiceAtom = Node.create({
  name: 'choiceAtom', group: 'block', atom: true, selectable: true, draggable: false,
  addAttributes: () => ({ prompt: { default: '' }, choices: { default: ['', '', ''] }, correct: { default: -1 } }),
  parseHTML: () => [{ tag: 'div[data-choice-atom]' }],
  renderHTML: () => ['div', { 'data-choice-atom': '' }],
  addNodeView() {
    return ({ node, getPos, editor }) => {
      const dom = document.createElement('div'); dom.className = 'obj atom'; dom.contentEditable = 'false';
      const tab = document.createElement('span'); tab.className = 'tab'; tab.setAttribute('aria-hidden', 'true'); tab.textContent = 'Multiple choice';
      const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'summary';
      const render = (n) => {
        const a = n.attrs; const filled = a.choices.filter(Boolean).length;
        btn.innerHTML = '<span class="p"></span><span class="meta"></span>';
        btn.querySelector('.p').textContent = a.prompt || 'No question yet';
        btn.querySelector('.meta').textContent = filled + ' answers, ' + (a.correct < 0 ? 'no correct answer yet' : 'correct: ' + LET[a.correct]);
        btn.setAttribute('aria-label', 'Multiple choice question: ' + (a.prompt || 'no question yet') + '. ' + a.choices.length + ' answers, ' + (a.correct < 0 ? 'none marked correct' : 'answer ' + LET[a.correct] + ' correct') + '. Press Enter to edit.');
      };
      render(node);
      btn.addEventListener('click', () => openPanel(editor, getPos(), btn));
      dom.append(tab, btn);
      return { dom, update: (n) => { if (n.type.name !== 'choiceAtom') return false; render(n); return true; }, stopEvent: (e) => e.target === btn && e.type !== 'keydown', selectNode() { dom.classList.add('sel'); btn.focus({ preventScroll: true }); }, deselectNode() { dom.classList.remove('sel'); } };
    };
  },
});
function openPanel(editor, pos, returnTo) {
  const node = editor.state.doc.nodeAt(pos); const a = node.attrs; const p = $('panel'); p.hidden = false;
  p.innerHTML = '<h2 id="ph">Edit multiple choice question</h2><label>Question <input id="f-p"></label>' +
    a.choices.map((c, i) => '<label>Answer ' + LET[i] + ' <input class="f-c" data-i="' + i + '"></label>').join('') +
    '<label>Correct answer <select id="f-k"><option value="-1">None yet</option>' + a.choices.map((_, i) => '<option value="' + i + '">Answer ' + LET[i] + '</option>').join('') + '</select></label>' +
    '<button type="button" id="f-done">Done</button>';
  p.setAttribute('role', 'region'); p.setAttribute('aria-labelledby', 'ph');
  $('f-p').value = a.prompt; document.querySelectorAll('.f-c').forEach((i) => (i.value = a.choices[i.dataset.i])); $('f-k').value = a.correct;
  const commit = () => editor.view.dispatch(editor.state.tr.setNodeMarkup(pos, undefined, { prompt: $('f-p').value, choices: [...document.querySelectorAll('.f-c')].map((i) => i.value), correct: +$('f-k').value }));
  p.oninput = commit; p.onchange = commit;
  const close = () => { commit(); p.hidden = true; p.innerHTML = ''; say('Question saved.'); returnTo.focus(); };
  $('f-done').onclick = close; p.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  $('f-p').focus(); say('Editing multiple choice question. Panel opened below the page.');
}

/* ---------- editor ---------- */
const attrs = V === 'a' ? { role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'Item text' } : { role: 'document', 'aria-label': 'Item text' };
const objTypes = ['choiceInteraction', 'choiceAtom'];
function objAt(view, target) { const el = target.closest && target.closest('.obj'); if (!el) return null; return view.posAtDOM(el, 0) - (el.classList.contains('atom') ? 0 : 0); }
function findObjPos(state) { const { $from } = state.selection; for (let d = $from.depth; d > 0; d--) if (objTypes.includes($from.node(d).type.name)) return $from.before(d); if (state.selection instanceof NodeSelection && objTypes.includes(state.selection.node.type.name)) return state.selection.from; return null; }
function focusSelected(view) { const n = view.nodeDOM(view.state.selection.from); if (n && n.focus) n.focus({ preventScroll: true }); }
const names = () => document.querySelectorAll('.choice').forEach((c, i, all) => {});
function relabel() {
  document.querySelectorAll('.obj:not(.atom)').forEach((o) => {
    const ch = [...o.querySelectorAll('.choice')]; const any = ch.some((c) => c.dataset.correct === 'true');
    o.setAttribute('aria-label', 'Multiple choice question, ' + ch.length + ' answers' + (any ? '' : ', no correct answer yet'));
    ch.forEach((c, i) => { const k = c.dataset.correct === 'true'; c.setAttribute('aria-label', 'Answer ' + LET[i] + (k ? ', correct' : '')); c.querySelector('.mark').setAttribute('aria-label', 'Mark correct, answer ' + LET[i]); });
  });
}
const editor = new Editor({
  element: $('page'),
  extensions: [StarterKit.configure({ heading: { levels: [2, 3] } }), Prompt, SimpleChoice, ChoiceInteraction, TextEntry, ChoiceAtom],
  editorProps: {
    attributes: attrs,
    handleKeyDown(view, e) {
      const st = view.state;
      const isObjFocus = document.activeElement && document.activeElement.classList.contains('obj');
      if (e.key === 'Escape') {
        const pos = findObjPos(st); if (pos == null) return false;
        if (st.selection instanceof NodeSelection) return false;
        view.dispatch(st.tr.setSelection(NodeSelection.create(st.doc, pos)));
        if (V === 'b') focusSelected(view);
        say('Selected: multiple choice question. Enter to edit, arrows to move between blocks, Alt+Shift+arrows to move it.'); return true;
      }
      const selObj = st.selection instanceof NodeSelection && objTypes.includes(st.selection.node.type.name);
      if (selObj || isObjFocus) {
        const pos = st.selection.from;
        if (e.key === 'Enter') {
          if (V === 'c') { openPanel(editor, pos, view.nodeDOM(pos).querySelector('button')); return true; }
          view.dom.focus({ preventScroll: true }); view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos + 2)).scrollIntoView()); return true;
        }
        if (e.altKey && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          const node = st.doc.nodeAt(pos); const $p = st.doc.resolve(pos); const i = $p.index(0);
          const j = e.key === 'ArrowUp' ? i - 1 : i + 1; if (j < 0 || j >= st.doc.childCount) { say('Already at the ' + (j < 0 ? 'top' : 'bottom') + '.'); return true; }
          const other = st.doc.child(j); let tr = st.tr; const to = e.key === 'ArrowUp' ? pos - other.nodeSize : pos + other.nodeSize;
          tr.delete(pos, pos + node.nodeSize); tr.insert(e.key === 'ArrowUp' ? pos - other.nodeSize : pos + other.nodeSize, node);
          tr.setSelection(NodeSelection.create(tr.doc, to)); view.dispatch(tr); if (V === 'b') focusSelected(view); say('Moved to position ' + (j + 1) + ' of ' + st.doc.childCount + '.'); return true;
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          const $p = st.doc.resolve(pos); const i = $p.index(0) + (e.key === 'ArrowDown' ? 1 : -1); if (i < 0 || i >= st.doc.childCount) return true;
          let q = 0; for (let k = 0; k < i; k++) q += st.doc.child(k).nodeSize; const nx = st.doc.child(i);
          if (objTypes.includes(nx.type.name)) { view.dispatch(st.tr.setSelection(NodeSelection.create(st.doc, q))); if (V !== 'a') focusSelected(view); }
          else { view.dispatch(st.tr.setSelection(TextSelection.create(st.doc, e.key === 'ArrowDown' ? q + 1 : q + nx.nodeSize - 1))); view.focus(); }
          return true;
        }
        if (e.key === 'Delete' || e.key === 'Backspace') { view.dispatch(st.tr.deleteSelection()); view.focus(); say('Question deleted.'); return true; }
      }
      return false;
    },
  },
  content: V === 'c'
    ? '<h2>Photosynthesis</h2><p>Plants make food from light. They release <span data-text-entry></span> in the process.</p><div data-choice-atom></div><p>After the question.</p>'
    : '<h2>Photosynthesis</h2><p>Plants make food from light. They release <span data-text-entry></span> in the process.</p><div data-choice-interaction><p data-prompt>Which gas do plants release?</p><div data-choice>Oxygen</div><div data-choice>Nitrogen</div><div data-choice>Helium</div></div><p>After the question.</p>',
  onCreate: () => setTimeout(relabel, 0), onTransaction: () => setTimeout(relabel, 0),
});
if (V === 'c') editor.commands.command(({ tr, state }) => { state.doc.descendants((n, p) => { if (n.type.name === 'choiceAtom') tr.setNodeMarkup(p, undefined, { prompt: 'Which gas do plants release?', choices: ['Oxygen', 'Nitrogen', 'Helium'], correct: -1 }); }); return true; });
window.__editor = editor; window.__V = V;
