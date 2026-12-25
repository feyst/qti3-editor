import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection, Plugin } from '@tiptap/pm/state';
import type { EditorView, NodeView, NodeViewConstructor } from '@tiptap/pm/view';
import { OBJECT_TYPES, type NodeViewEnv, frameLabel } from '../nodeViews';
import {
  GAP_MATCH,
  addWord,
  dataOf,
  gapImgPicture,
  wordLabel,
  makeGap,
  removeGap,
  removeWord,
  setCorrectWord,
  setGapRequired,
} from './gapMatch';
import { HOTTEXT, answerOffer, makeHottext, makePlain, markCorrect, wordPicture } from './hottext';
import { resolveMediaSrc } from '../mediaSrc';
import { h, setAttr, setText, syncList } from './dom';
import { registerCommand, registerNodeView, registerPlugin } from './registry';
import {
  ancestor,
  announcer,
  applyOp,
  atomsOfType,
  editorStateOf,
  keyOf,
  textOfNodes,
  xmlAttrsOf,
} from './textShared';
import { asXml } from './textShared';
import { gapMatchKind } from './gapMatch';
import { hottextKind } from './hottext';
import { pairOf } from './gapMatch';
import { maxChoices } from './choice';
import { parseXsBoolean } from '@qti3-editor/qti-model';

/**
 * Node views of the gap match and hottext objects (vlak.md section 5, interacties.md 1.2, 2.5,
 * 2.7). The frame, the tab, the footer and the word chooser are outside the content; the text is
 * the content. Gaps and selectable words are `role=button` atoms with their own keys.
 */

for (const type of [GAP_MATCH, HOTTEXT]) (OBJECT_TYPES as Set<string>).add(type);

const stopKeys = new Set(['Enter', ' ', 'Delete', 'Backspace', 'Escape', 'F10']);

const isControl = (target: EventTarget | null): boolean =>
  target instanceof Element && target.closest('button, input, select, textarea, a[href]') !== null;

const posOf = new WeakMap<HTMLElement, () => number | undefined>();

function setFrame(dom: HTMLElement, type: string, role: string, label: string): void {
  dom.dataset['qeObject'] = type;
  dom.setAttribute('role', 'group');
  dom.setAttribute('aria-roledescription', role);
  dom.setAttribute('aria-label', label);
  dom.tabIndex = 0;
}

const dispatchOp = (
  view: EditorView,
  env: NodeViewEnv,
  op: Parameters<typeof applyOp>[3],
): void => {
  applyOp(view, env.t, (text) => env.announce?.(text), op);
};

/** Esc on a control inside an object: select the object and put the focus on it (R4). */
function selectObject(view: EditorView, dom: HTMLElement, at: number): void {
  const ix = ancestor(view.state.doc, at, GAP_MATCH) ?? ancestor(view.state.doc, at, HOTTEXT);
  if (!ix) return;
  view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, ix.pos)));
  dom.closest<HTMLElement>('[data-qe-object]')?.focus();
}

// ---- the frames ---------------------------------------------------------------------------------

interface Frame {
  dom: HTMLElement;
  contentDOM: HTMLElement;
  tab: HTMLElement;
  footer: HTMLElement;
  summary: HTMLElement;
}

function makeFrame(className: string): Frame {
  const dom = h('div', `qe-object qe-interaction ${className}`);
  const tab = h('span', 'qe-object-tab', { 'aria-hidden': 'true' });
  tab.contentEditable = 'false';
  const contentDOM = h('div', 'qe-object-content');
  const footer = h('div', 'qe-ix-foot');
  footer.contentEditable = 'false';
  const summary = h('span', 'qe-ix-summary', { 'aria-hidden': 'true' });
  footer.append(summary);
  dom.append(tab, contentDOM, footer);
  return { dom, contentDOM, tab, footer, summary };
}

const frameMutations =
  (frame: Frame) =>
  (m: ViewMutationRecord): boolean =>
    m.type === 'selection'
      ? false
      : m.type === 'attributes'
        ? m.target === frame.dom || !frame.contentDOM.contains(m.target)
        : m.target !== frame.contentDOM && !frame.contentDOM.contains(m.target);

type ViewMutationRecord = Parameters<NonNullable<NodeView['ignoreMutation']>>[0];

// ---- gap match ----------------------------------------------------------------------------------

function gapMatchView(env: NodeViewEnv): NodeViewConstructor {
  return (initial, view, getPos) => {
    const { t } = env;
    const frame = makeFrame('qe-gapmatch');
    const { dom, contentDOM, footer } = frame;
    const add = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'add-word' });
    const addPicture = h('button', 'qe-ix-add', { type: 'button', 'data-ix': 'add-picture' });
    footer.append(add, addPicture);
    const panel = h('div', 'qe-gap-panel', { role: 'group' });
    panel.contentEditable = 'false';
    panel.hidden = true;
    dom.append(panel);
    let shown: PMNode = initial;
    let open: string | null = null;
    const uid = `qe-gm-${String(Math.random()).slice(2, 8)}`;

    const here = () => {
      const pos = getPos();
      return pos === undefined ? null : pos;
    };
    /** A word as the author sees it: its text, or "picture: <description>". */
    const nameOf = (w: PMNode, i: number): string =>
      w.type.name === 'gap_img'
        ? t('editor.interaction.gap.pictureWord', { alt: wordLabel(w) })
        : w.textContent || t('editor.interaction.gap.emptyWord', { n: i + 1 });

    const renderPanel = () => {
      const pos = here();
      if (open === null || pos === null) {
        panel.hidden = true;
        return;
      }
      const data = dataOf({ pos, node: shown });
      const index = data.gaps.findIndex((g) => g.id === open);
      const gap = data.gaps[index];
      if (!gap) {
        open = null;
        panel.hidden = true;
        return;
      }
      panel.hidden = false;
      setAttr(panel, 'aria-label', t('editor.interaction.gap.panelLabel', { n: index + 1 }));
      let list = panel.querySelector<HTMLElement>('.qe-gap-words');
      if (!list) {
        list = h('div', 'qe-gap-words');
        const foot = h('div', 'qe-gap-panel-foot');
        const required = h('label', 'qe-check');
        const box = h('input', 'qe-checkbox', { type: 'checkbox', 'data-ix': 'required' });
        required.append(box, h('span', ''));
        const remove = h('button', 'qe-ix-remove', { type: 'button', 'data-ix': 'remove-gap' });
        const done = h('button', 'qe-ix-done', { type: 'button', 'data-ix': 'done' });
        foot.append(required, remove, done);
        panel.append(list, foot);
      }
      const correct = data.correct.get(gap.id) ?? '';
      syncList(
        list,
        data.words,
        (w) => w.id,
        () => {
          const label = h('label', 'qe-check');
          const radio = h('input', 'qe-radio', { type: 'radio', 'data-ix': 'word' });
          label.append(radio, h('span', ''));
          return label;
        },
        (label, w, i) => {
          const radio = label.querySelector<HTMLInputElement>('input');
          const span = label.querySelector('span');
          if (!radio || !span) return;
          radio.name = `${uid}-gap`;
          radio.value = w.id;
          radio.checked = w.id === correct;
          setText(span, nameOf(w.node, i));
        },
      );
      const box = panel.querySelector<HTMLInputElement>('input[data-ix="required"]');
      if (box) box.checked = parseXsBoolean(xmlAttrsOf(gap.node)['required']) === true;
      const label = panel.querySelector('.qe-gap-panel-foot label span');
      if (label) setText(label, t('editor.interaction.gap.required'));
      const remove = panel.querySelector('[data-ix="remove-gap"]');
      if (remove) setText(remove, t('editor.interaction.gap.removeGap'));
      const done = panel.querySelector('[data-ix="done"]');
      if (done) setText(done, t('editor.interaction.gap.done'));
    };

    /** Names and texts of the gaps and the remove buttons of the words: they depend on the key. */
    const refresh = () => {
      const pos = here();
      if (pos === null) return;
      const data = dataOf({ pos, node: shown });
      const doms = Array.from(contentDOM.querySelectorAll<HTMLElement>('.qe-gap'));
      data.gaps.forEach((gap, i) => {
        const el = doms[i];
        if (!el) return;
        const word = data.words.find((w) => w.id === data.correct.get(gap.id));
        const text = word ? nameOf(word.node, data.words.indexOf(word)) : '';
        const label = text
          ? t('editor.interaction.gap.name', { n: i + 1, word: text })
          : t('editor.interaction.gap.nameEmpty', { n: i + 1 });
        setAttr(el, 'aria-label', label);
        setAttr(el, 'data-gap-id', gap.id);
        setAttr(
          el,
          'data-required',
          parseXsBoolean(xmlAttrsOf(gap.node)['required']) === true ? 'true' : null,
        );
        const visible =
          el.querySelector('.qe-gap-text-visible') ??
          el.appendChild(h('span', 'qe-gap-text-visible', { 'aria-hidden': 'true' }));
        setText(visible, text ? `${String(i + 1)} · ${text} ✓` : `${String(i + 1)} · …`);
      });
      const chips = Array.from(contentDOM.querySelectorAll<HTMLElement>('.qe-gap-text-chip'));
      data.words.forEach((w, i) => {
        const chip = chips[i];
        const button = chip?.querySelector('.qe-gap-text-remove');
        if (!chip || !button) return;
        const last = data.words.length === 1;
        setAttr(
          button,
          'aria-label',
          w.node.type.name === 'gap_img'
            ? t('editor.interaction.gap.removePicture', { alt: wordLabel(w.node) })
            : t('editor.interaction.gap.removeWord', { w: nameOf(w.node, i) }),
        );
        setAttr(button, 'aria-disabled', last ? 'true' : 'false');
        setAttr(button, 'title', last ? t('editor.interaction.gap.lastWordTitle') : null);
      });
    };

    const render = () => {
      const pos = here();
      const label = t('editor.page.object.interaction.gap-match');
      const key = keyOf(shown);
      const data = pos === null ? null : dataOf({ pos, node: shown });
      const summary = t('editor.interaction.gap.summary', {
        gaps: data?.gaps.length ?? 0,
        words: data?.words.length ?? 0,
        correct: key.length,
      });
      setFrame(
        dom,
        GAP_MATCH,
        t('editor.page.object.roledescription.interaction'),
        frameLabel(label, summary),
      );
      setText(frame.tab, label);
      setText(frame.summary, summary);
      setText(add, t('editor.interaction.gap.addWord'));
      setText(addPicture, t('editor.interaction.gap.addPicture'));
      refresh();
      renderPanel();
    };

    const openGap = (id: string | null) => {
      open = id;
      renderPanel();
      if (id)
        panel
          .querySelector<HTMLElement>('input[type="radio"]:checked, input[type="radio"]')
          ?.focus();
    };

    dom.addEventListener('qe-open-gap', (e) => {
      openGap((e as CustomEvent<string>).detail);
    });
    add.addEventListener('click', () => {
      const pos = here();
      if (pos !== null) dispatchOp(view, env, addWord(view.state, pos));
    });
    // A picture to drag (qti-gap-img): the Picture dialog, then it goes into the word bank.
    addPicture.addEventListener('click', () => {
      const pos = here();
      if (pos !== null) env.pickPicture?.(pos, '');
    });
    panel.addEventListener('change', (e) => {
      const target = e.target;
      const pos = here();
      if (!(target instanceof HTMLInputElement) || pos === null || open === null) return;
      const data = dataOf({ pos, node: shown });
      const gap = data.gaps.find((g) => g.id === open);
      if (!gap) return;
      if (target.dataset['ix'] === 'word')
        dispatchOp(view, env, setCorrectWord(view.state, gap.pos, target.value));
      else if (target.dataset['ix'] === 'required')
        dispatchOp(view, env, setGapRequired(view.state, gap.pos, target.checked));
    });
    const closePanel = () => {
      const id = open;
      open = null;
      renderPanel();
      const el = id
        ? contentDOM.querySelector<HTMLElement>(`.qe-gap[data-gap-id="${CSS.escape(id)}"]`)
        : null;
      if (el) el.focus();
      else view.dom.focus();
    };
    panel.addEventListener('click', (e) => {
      const button = (e.target as HTMLElement).closest('button');
      const pos = here();
      if (!button || pos === null) return;
      if (button.dataset['ix'] === 'done') closePanel();
      if (button.dataset['ix'] === 'remove-gap' && open !== null) {
        const gap = dataOf({ pos, node: shown }).gaps.find((g) => g.id === open);
        open = null;
        renderPanel();
        if (gap) dispatchOp(view, env, removeGap(view.state, gap.pos));
      }
    });
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        closePanel();
      }
    });
    contentDOM.addEventListener('click', (e) => {
      const button = (e.target as HTMLElement).closest<HTMLButtonElement>('.qe-gap-text-remove');
      if (!button) return;
      const chip = button.closest<HTMLElement>('.qe-gap-text-chip');
      const at = chip ? posOf.get(chip)?.() : undefined;
      if (at !== undefined) dispatchOp(view, env, removeWord(view.state, at));
    });
    // The chips and gaps are drawn by PM after this constructor: name them when it is done.
    queueMicrotask(render);
    render();

    const nodeView: NodeView = {
      dom,
      contentDOM,
      update(node) {
        if (node.type !== shown.type) return false;
        shown = node;
        render();
        // PM draws the children after this: a sentence drawn again (a list or a level changed)
        // has new gaps, to be named when it is done.
        queueMicrotask(refresh);
        return true;
      },
      stopEvent: (e) => isControl(e.target) && !(e.target as HTMLElement).closest('.qe-gap'),
      ignoreMutation: (m) => {
        if (m.target instanceof Node && (panel.contains(m.target) || footer.contains(m.target)))
          return true;
        return frameMutations(frame)(m);
      },
      selectNode() {
        dom.classList.add('qe-selected');
      },
      deselectNode() {
        dom.classList.remove('qe-selected');
      },
    };
    return nodeView;
  };
}

/** A word of the bank: its text is content; the remove button is outside it. */
function gapTextView(): NodeViewConstructor {
  return (_node, _view, getPos) => {
    const dom = h('span', 'qe-gap-text-chip');
    const contentDOM = h('span', 'qe-gap-text');
    const button = h('button', 'qe-gap-text-remove', { type: 'button' });
    button.contentEditable = 'false';
    button.textContent = '×';
    button.setAttribute('aria-hidden', 'false');
    posOf.set(dom, getPos);
    dom.append(contentDOM, button);
    return {
      dom,
      contentDOM,
      stopEvent: (e) =>
        e.target === button || (e.target instanceof Node && button.contains(e.target)),
      ignoreMutation: (m) =>
        m.target === button || m.target === dom || !contentDOM.contains(m.target),
    };
  };
}

/**
 * A picture of the word bank (`qti-gap-img`): the picture with its description is a button that
 * opens the Picture dialog for it; the remove button is the one of every word.
 */
function gapImgView(env: NodeViewEnv): NodeViewConstructor {
  return (initial, view, getPos) => {
    const { t } = env;
    const dom = h('span', 'qe-gap-text-chip qe-gap-img-chip');
    dom.contentEditable = 'false';
    const change = h('button', 'qe-gap-img-change', { type: 'button' });
    const img = h('img', 'qe-gap-img-pic', { alt: '' });
    const label = h('span', 'qe-gap-img-label');
    change.append(img, label);
    const remove = h('button', 'qe-gap-text-remove', { type: 'button' });
    remove.textContent = '×';
    posOf.set(dom, getPos);
    dom.append(change, remove);
    let shown = initial;
    const draw = () => {
      const picture = gapImgPicture(shown);
      const src = resolveMediaSrc(picture?.src ?? '');
      if (img.getAttribute('src') !== src) img.setAttribute('src', src);
      const alt = wordLabel(shown);
      setText(label, alt);
      setAttr(change, 'aria-label', t('editor.interaction.gap.changePicture', { alt }));
      // The frame names it too (and disables it for the last word), but a new chip is drawn
      // after the frame's update.
      if (!remove.hasAttribute('aria-label'))
        setAttr(remove, 'aria-label', t('editor.interaction.gap.removePicture', { alt }));
    };
    draw();
    change.addEventListener('click', () => {
      const at = getPos();
      if (at === undefined) return;
      const ixPos = view.state.doc.resolve(at).before();
      env.pickPicture?.(ixPos, xmlAttrsOf(shown)['identifier'] ?? '');
    });
    return {
      dom,
      update(node) {
        if (node.type !== shown.type) return false;
        shown = node;
        draw();
        return true;
      },
      stopEvent: (e) => e.target instanceof Node && dom.contains(e.target) && isControl(e.target),
      ignoreMutation: () => true,
    };
  };
}

function gapView(env: NodeViewEnv): NodeViewConstructor {
  return (_node, view, getPos) => {
    const dom = h('span', 'qe-gap', { role: 'button', tabindex: '0' });
    dom.contentEditable = 'false';
    posOf.set(dom, getPos);
    dom.addEventListener('keydown', (e) => {
      const at = getPos();
      if (at === undefined) return;
      const id = dom.dataset['gapId'] ?? '';
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        dom.closest('.qe-gapmatch')?.dispatchEvent(new CustomEvent('qe-open-gap', { detail: id }));
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        dispatchOp(view, env, removeGap(view.state, at));
      } else if (e.key === 'F10' && e.shiftKey) {
        e.preventDefault();
        env.openMenu?.(at, dom);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        selectObject(view, dom, at);
      }
    });
    dom.addEventListener('click', () => {
      const id = dom.dataset['gapId'] ?? '';
      dom.closest('.qe-gapmatch')?.dispatchEvent(new CustomEvent('qe-open-gap', { detail: id }));
    });
    return {
      dom,
      stopEvent: (e) => e instanceof KeyboardEvent && stopKeys.has(e.key),
      ignoreMutation: () => true,
    };
  };
}

// ---- hottext ------------------------------------------------------------------------------------

function hottextView(env: NodeViewEnv): NodeViewConstructor {
  return (initial, view, getPos) => {
    const { t } = env;
    const frame = makeFrame('qe-hottext');
    const { dom, contentDOM, footer } = frame;
    const offer = h('div', 'qe-ix-offer', { role: 'group' });
    offer.contentEditable = 'false';
    offer.hidden = true;
    footer.before(offer);
    let shown: PMNode = initial;
    let pending: { pos: number; wanted: number } | null = null;

    const here = () => {
      const pos = getPos();
      return pos === undefined ? null : pos;
    };

    const refresh = () => {
      const pos = here();
      if (pos === null) return;
      const words = atomsOfType({ pos, node: shown }, 'hottext');
      const key = keyOf(shown);
      const doms = Array.from(contentDOM.querySelectorAll<HTMLElement>('.qe-hottext-word'));
      words.forEach((word, i) => {
        const el = doms[i];
        if (!el) return;
        const text = textOfNodes(word.node.attrs['content'] as never[]);
        const on = key.includes(word.id);
        const picture = wordPicture(word.node);
        const name = !picture
          ? t('editor.interaction.hottext.name', { w: text })
          : text === ''
            ? t('editor.interaction.hottext.namePictureOnly', { alt: picture.alt })
            : t('editor.interaction.hottext.namePicture', { w: text, alt: picture.alt });
        setAttr(el, 'aria-label', name);
        setAttr(el, 'aria-pressed', on ? 'true' : 'false');
        setAttr(el, 'data-word-id', word.id);
        const visible =
          el.querySelector('.qe-hottext-visible') ??
          el.appendChild(h('span', 'qe-hottext-visible'));
        setText(visible, on ? `${text} ✓` : text);
        // The picture of the word (HotTextDType allows img); its description is in the name above.
        el.querySelector('.qe-hottext-pic')?.remove();
        if (picture) {
          const img = h('img', 'qe-hottext-pic', { alt: '', src: resolveMediaSrc(picture.src) });
          if (picture.width) img.setAttribute('width', picture.width);
          if (picture.height) img.setAttribute('height', picture.height);
          visible.before(img);
        }
      });
    };

    const render = () => {
      const pos = here();
      const label = t('editor.page.object.interaction.hottext');
      const words = pos === null ? 0 : atomsOfType({ pos, node: shown }, 'hottext').length;
      const max = maxChoices(asXml(HOTTEXT, xmlAttrsOf(shown)));
      const pick =
        max === 1
          ? t('editor.interaction.choice.pickOne')
          : max === 0
            ? t('editor.interaction.choice.pickAny')
            : t('editor.interaction.choice.pickUpTo', { count: max });
      const summary = t('editor.interaction.hottext.textSummary', {
        words,
        correct: keyOf(shown).length,
        pick,
      });
      setFrame(
        dom,
        HOTTEXT,
        t('editor.page.object.roledescription.interaction'),
        frameLabel(label, summary),
      );
      setText(frame.tab, label);
      setText(frame.summary, summary);
      refresh();
      if (pending) {
        offer.hidden = false;
        setAttr(offer, 'aria-label', t('editor.interaction.markCorrect.offerLabel'));
        if (offer.children.length === 0) {
          offer.append(
            h('span', 'qe-ix-offer-text'),
            h('button', 'qe-ix-offer-yes', { type: 'button', 'data-ix': 'offer-yes' }),
            h('button', 'qe-ix-offer-no', { type: 'button', 'data-ix': 'offer-no' }),
          );
        }
        const [text, yes, no] = Array.from(offer.children);
        if (text && yes && no) {
          setText(text, t('editor.interaction.markCorrect.askText', { count: pending.wanted }));
          setText(yes, t('editor.interaction.markCorrect.letPick', { count: pending.wanted }));
          setText(no, t('editor.interaction.markCorrect.replace'));
        }
      } else {
        offer.hidden = true;
        offer.replaceChildren();
      }
    };

    offer.addEventListener('click', (e) => {
      const which = (e.target as HTMLElement).closest('button')?.dataset['ix'];
      const ask = pending;
      if (!ask || !which) return;
      pending = null;
      const id = view.state.doc.nodeAt(ask.pos)?.attrs['xmlAttrs'] as
        Record<string, string> | undefined;
      dispatchOp(
        view,
        env,
        answerOffer(view.state, ask.pos, which === 'offer-yes' ? 'raise' : 'replace', ask.wanted),
      );
      const el = id?.['identifier']
        ? contentDOM.querySelector<HTMLElement>(
            `.qe-hottext-word[data-word-id="${CSS.escape(id['identifier'])}"]`,
          )
        : null;
      el?.focus();
    });
    offer.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      pending = null;
      render();
      dom.focus();
    });

    /** Enter, Space, Ctrl+Enter or a click on a word. */
    const toggle = (wordPos: number, el: HTMLElement) => {
      const result = markCorrect(view.state, wordPos);
      if (!result) return;
      const id = el.dataset['wordId'];
      if (result.op) {
        pending = null;
        dispatchOp(view, env, result.op);
      } else if (result.result.kind === 'ask') {
        pending = { pos: wordPos, wanted: result.result.wanted };
        env.announce?.(t('editor.interaction.markCorrect.ask', { count: result.result.wanted }));
        render();
        offer.querySelector<HTMLElement>('[data-ix="offer-yes"]')?.focus();
        return;
      } else if (result.result.kind === 'refused') {
        env.announce?.(t('editor.interaction.markCorrect.refused', { max: result.result.max }));
      }
      const again = id
        ? contentDOM.querySelector<HTMLElement>(
            `.qe-hottext-word[data-word-id="${CSS.escape(id)}"]`,
          )
        : null;
      (again ?? el).focus();
    };
    posOf.set(dom, getPos);
    const toggleFrom = (el: HTMLElement) => {
      const at = posOf.get(el)?.();
      if (at !== undefined) toggle(at, el);
    };
    contentDOM.addEventListener('wordtoggle', (e) => {
      toggleFrom(e.target as HTMLElement);
    });

    queueMicrotask(render);
    render();

    const nodeView: NodeView = {
      dom,
      contentDOM,
      update(node) {
        if (node.type !== shown.type) return false;
        shown = node;
        render();
        // The words are drawn after this returns (a word that changes is made anew): label them then.
        queueMicrotask(refresh);
        return true;
      },
      stopEvent: (e) =>
        isControl(e.target) && !(e.target as HTMLElement).closest('.qe-hottext-word'),
      ignoreMutation: (m) => {
        if (m.target instanceof Node && (offer.contains(m.target) || footer.contains(m.target)))
          return true;
        return frameMutations(frame)(m);
      },
      selectNode() {
        dom.classList.add('qe-selected');
      },
      deselectNode() {
        dom.classList.remove('qe-selected');
      },
    };
    return nodeView;
  };
}

function hottextWordView(env: NodeViewEnv): NodeViewConstructor {
  return (_node, view, getPos) => {
    const dom = h('span', 'qe-hottext-word', { role: 'button', tabindex: '0' });
    dom.contentEditable = 'false';
    posOf.set(dom, getPos);
    const toggle = () => {
      dom.dispatchEvent(new CustomEvent('wordtoggle', { bubbles: true }));
    };
    dom.addEventListener('keydown', (e) => {
      const at = getPos();
      if (at === undefined) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggle();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        dispatchOp(view, env, makePlain(view.state, at));
      } else if (e.key === 'F10' && e.shiftKey) {
        e.preventDefault();
        env.openMenu?.(at, dom);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        selectObject(view, dom, at);
      }
    });
    dom.addEventListener('click', toggle);
    return {
      dom,
      stopEvent: (e) => e instanceof KeyboardEvent && stopKeys.has(e.key),
      ignoreMutation: () => true,
    };
  };
}

registerNodeView('gap_match_interaction', gapMatchView);
registerNodeView('gap_text', gapTextView);
registerNodeView('gap_img', gapImgView);
registerNodeView('gap', gapView);
registerNodeView('hottext_interaction', hottextView);
registerNodeView('hottext', hottextWordView);

// ---- commands and keys --------------------------------------------------------------------------

registerCommand('make.gap', (view, env) =>
  applyOp(view, env.t, announcer(env.callbacks), makeGap(view.state, '')),
);
registerCommand('make.hottext', (view, env) =>
  applyOp(view, env.t, announcer(env.callbacks), makeHottext(view.state, '')),
);
registerCommand('make.plainText', (view, env) => {
  const sel = view.state.selection;
  if (sel instanceof NodeSelection && sel.node.type.name === 'hottext')
    return applyOp(view, env.t, announcer(env.callbacks), makePlain(view.state, sel.from));
  if (sel instanceof NodeSelection && sel.node.type.name === 'gap')
    return applyOp(view, env.t, announcer(env.callbacks), removeGap(view.state, sel.from));
  return { ok: true };
});

/** Ctrl+G / Cmd+G: Make gap, when a word is selected. */
registerPlugin(
  (env) =>
    new Plugin({
      props: {
        handleKeyDown(view, event) {
          const mod = event.ctrlKey || event.metaKey;
          if (!mod || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'g')
            return false;
          if (view.state.selection.empty) return false;
          event.preventDefault();
          applyOp(view, env.t, announcer(env.callbacks), makeGap(view.state, ''));
          return true;
        },
      },
    }),
);

export { gapMatchKind, hottextKind, pairOf, editorStateOf };
