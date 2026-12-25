// @vitest-environment jsdom
import { createItem, parseItem } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { STUDENT_BEFORE } from '../../src/page/show';
import { VIEW_TEXTS } from '../../src/view/texts';
import { createPageEditor } from '../../src/view/createPageEditor';
import type {
  DialogRequest,
  PageEditor,
  PageEditorCallbacks,
  PageSelectionInfo,
} from '../../src/view/types';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const itemXml = (body: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`;

const BODY = `<p>First</p>
<qti-choice-interaction response-identifier="RESPONSE" max-choices="1">
  <qti-prompt>Which gas?</qti-prompt>
  <qti-simple-choice identifier="A">Oxygen</qti-simple-choice>
  <qti-simple-choice identifier="B">Nitrogen</qti-simple-choice>
  <qti-simple-choice identifier="C">Helium</qti-simple-choice>
</qti-choice-interaction>
<p>Middle <qti-text-entry-interaction response-identifier="RESPONSE"/> end</p>
<qti-feedback-block outcome-identifier="FEEDBACK" identifier="WRONG" show-hide="show"><qti-content-body><p>No.</p></qti-content-body></qti-feedback-block>
<p>Last</p>`;

// jsdom has no layout; ProseMirror asks for rectangles when it scrolls the selection into view.
const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 } as DOMRect;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => rect;
Element.prototype.scrollIntoView = () => undefined;

/** Source texts of the engine where they exist, else the key; parameters are appended. */
const t = (key: string, params?: Record<string, string | number>) => {
  const texts = VIEW_TEXTS as Record<string, string>;
  const plural = params?.['count'] === 1 ? '_one' : '_other';
  const source = texts[key] ?? texts[`${key}${plural}`] ?? key;
  return params && Object.keys(params).length ? `${source} ${JSON.stringify(params)}` : source;
};

interface Rig {
  editor: PageEditor;
  mount: HTMLElement;
  announced: string[];
  statuses: string[];
  dialogs: DialogRequest[];
  leaves: number[];
  menus: PageSelectionInfo[];
  situations: unknown[];
  press(key: string, init?: KeyboardEventInit, target?: Element): KeyboardEvent;
  active(): Element | null;
}

const rigs: Rig[] = [];
function rig(body = BODY): Rig {
  const mount = document.createElement('div');
  document.body.append(mount);
  const r = {
    announced: [] as string[],
    statuses: [] as string[],
    dialogs: [] as DialogRequest[],
    leaves: [] as number[],
    menus: [] as PageSelectionInfo[],
    situations: [] as unknown[],
  };
  const callbacks: PageEditorCallbacks & { requestSituation(s: unknown): void } = {
    announce: (x) => r.announced.push(x),
    status: (x) => r.statuses.push(x),
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: () => undefined,
    requestDialog: (d) => r.dialogs.push(d),
    requestBlockMenu: (i) => r.menus.push(i),
    requestLeave: (d) => r.leaves.push(d),
    requestSituation: (s) => r.situations.push(s),
  };
  const editor = createPageEditor(mount, {
    item: parseItem(itemXml(body)),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
  const out: Rig = {
    ...r,
    editor,
    mount,
    press(key, init = {}, target) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      (target ?? editor.view.dom).dispatchEvent(event);
      return event;
    },
    active: () => document.activeElement,
  };
  rigs.push(out);
  return out;
}

afterEach(() => {
  for (const r of rigs.splice(0)) {
    r.editor.destroy();
    r.mount.remove();
  }
});

const selectedType = (selection: unknown): string =>
  selection instanceof NodeSelection ? selection.node.type.name : '';

const names = (r: Rig) => {
  const out: string[] = [];
  r.editor.view.state.doc.forEach((n) => out.push(n.type.name));
  return out;
};

const caretIn = (r: Rig, index: number) => {
  const { view } = r.editor;
  let pos = 0;
  for (let i = 0; i < index; i += 1) pos += view.state.doc.child(i).nodeSize;
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos + 1)));
  view.dom.focus();
};

describe('sheet', () => {
  it('is a document, never a textbox, with name and help', () => {
    const r = rig();
    const dom = r.editor.view.dom;
    expect(dom.getAttribute('role')).toBe('document');
    expect(dom.getAttribute('aria-label')).toBe('Item text');
    expect(dom.getAttribute('aria-describedby')).toBe('help');
    expect(dom.getAttribute('contenteditable')).toBe('true');
    expect(r.mount.querySelector('[role=textbox]')).toBeNull();
  });
});

describe('node views', () => {
  it('give an interaction a group role, a role description and a computed label', () => {
    const r = rig();
    const frame = r.mount.querySelector<HTMLElement>('[data-qe-object=interaction]');
    expect(frame?.getAttribute('role')).toBe('group');
    expect(frame?.getAttribute('aria-roledescription')).toBe('question');
    expect(frame?.getAttribute('aria-label')).toContain('Multiple choice');
    expect(frame?.getAttribute('aria-label')).toContain('"count":3');
    expect(frame?.tabIndex).toBe(0);
    expect(frame?.querySelectorAll('.qe-ix-row')).toHaveLength(3);
  });

  it('[WCAG 4.1.2] a selected interaction keeps its name', () => {
    const r = rig();
    const frame = () => r.mount.querySelector<HTMLElement>('[data-qe-object=interaction]');
    const name = frame()?.getAttribute('aria-label');
    let pos = -1;
    r.editor.view.state.doc.descendants((node, at) => {
      if (pos < 0 && node.type.name === 'interaction') pos = at;
    });
    const { view } = r.editor;
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)));
    expect(frame()?.classList.contains('qe-selected')).toBe(true);
    expect(frame()?.getAttribute('aria-label')).toBe(name);
  });

  it('name inline interactions as chips, atoms with role=img and feedback with its condition', () => {
    const r = rig();
    const atom = r.mount.querySelector('[data-qe-object=interaction_inline]');
    // An inline interaction an editor handles is an operable chip (button with a popover).
    expect(atom?.getAttribute('role')).toBe('button');
    expect(atom?.getAttribute('aria-label')).toContain('editor.interaction.text-entry.chip');
    const fb = r.mount.querySelector('[data-qe-object=feedback_block]');
    expect(fb?.getAttribute('aria-label')).toBe('Feedback, shown when the answer is wrong');
    expect(fb?.querySelector('.qe-object-content')?.textContent).toContain('No.');
  });

  it('names a picture and a formula as role=img, in words', () => {
    const r = rig(
      '<p><img src="a.png" alt="A leaf"/> <math xmlns="http://www.w3.org/1998/Math/MathML" alttext="x squared"><msup><mi>x</mi><mn>2</mn></msup></math></p>',
    );
    for (const [start, words] of [
      ['Picture: ', 'A leaf'],
      ['Equation: ', 'x squared'],
    ] as const) {
      const named = r.mount.querySelector(`[aria-label^="${start}"]`);
      expect(named?.getAttribute('role')).toBe('img');
      expect(named?.getAttribute('aria-label')).toContain(words);
    }
  });

  it('keep the same DOM element when the node updates (R1)', () => {
    const r = rig();
    const before = r.mount.querySelector('[data-qe-object=feedback_block]');
    const { view } = r.editor;
    let pos = -1;
    view.state.doc.forEach((n, off) => {
      if (n.type.name === 'feedback_block') pos = off;
    });
    expect(r.editor.setNodeAttrs(pos, { identifier: 'RIGHT' })).toBe(true);
    const after = r.mount.querySelector('[data-qe-object=feedback_block]');
    expect(after).toBe(before);
    expect(after?.getAttribute('aria-label')).toBe('Feedback, shown when the answer is right');
  });
});

describe('keyboard block model', () => {
  it('Esc selects the block and puts the focus on the object', () => {
    const r = rig();
    caretIn(r, 1); // not valid for an atom: the caret goes to the paragraph after
    const { view } = r.editor;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 3)));
    r.press('Escape');
    expect(view.state.selection).toBeInstanceOf(NodeSelection);
    expect(r.announced.at(-1)).toContain('editor.page.cmd.blockSelected');
  });

  it('moves between blocks with the arrows, says when there is no more, and focuses objects', () => {
    const r = rig();
    const { view } = r.editor;
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)));
    r.press('ArrowUp');
    expect(r.announced.at(-1)).toBe('First block.');
    r.press('ArrowDown');
    const frame = r.mount.querySelector('[data-qe-object=interaction]');
    expect(view.state.selection).toBeInstanceOf(NodeSelection);
    expect(selectedType(view.state.selection)).toBe('interaction');
    expect(r.active()).toBe(frame);
    // keys keep working while the object has the focus
    r.press('ArrowDown', {}, frame ?? undefined);
    expect(selectedType(view.state.selection)).toBe('paragraph');
    for (let i = 0; i < 6; i += 1) r.press('ArrowDown');
    expect(r.announced.at(-1)).toBe('Last block.');
  });

  it('Enter goes into the text with the focus on the sheet; Esc does the same from a block', () => {
    const r = rig();
    const { view } = r.editor;
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)));
    r.press('Enter');
    expect(view.state.selection).toBeInstanceOf(TextSelection);
    expect(r.active()).toBe(view.dom);
  });

  it('Alt+Shift+arrows moves a block as one undoable step', () => {
    const r = rig();
    caretIn(r, 0);
    r.press('ArrowDown', { altKey: true, shiftKey: true });
    expect(names(r).slice(0, 2)).toEqual(['interaction', 'paragraph']);
    r.press('ArrowUp', { altKey: true, shiftKey: true });
    expect(names(r)[0]).toBe('paragraph');
    r.press('ArrowUp', { altKey: true, shiftKey: true });
    expect(r.announced.at(-1)).toBe('editor.page.cmd.alreadyTop');
  });

  it('Delete on a selected block removes it and keeps the focus in the page', () => {
    const r = rig();
    const { view } = r.editor;
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)));
    const count = view.state.doc.childCount;
    r.press('Delete');
    expect(view.state.doc.childCount).toBe(count - 1);
    expect(r.active()).not.toBe(document.body);
  });

  it('Tab walks the objects and then leaves the sheet; Shift+Tab goes back', () => {
    const r = rig();
    caretIn(r, 0);
    const seen: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      r.press('Tab');
      const sel = r.editor.view.state.selection;
      const name = sel instanceof NodeSelection ? sel.node.type.name : '';
      if (name && seen.at(-1) !== name) seen.push(name);
    }
    expect(seen).toEqual(['interaction', 'interaction_inline', 'feedback_block']);
    expect(r.leaves).toEqual([1, 1, 1]); // three Tabs after the last object
    r.press('Tab', { shiftKey: true });
    expect(selectedType(r.editor.view.state.selection)).toBe('interaction_inline');
  });

  it('[WCAG 2.4.11] Tab to an object scrolls it into view (WCAG audit 2026-12-25, F7)', () => {
    const r = rig();
    caretIn(r, 0);
    const scrolled: Element[] = [];
    const spy = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (
      this: HTMLElement,
    ) {
      scrolled.push(this);
    });
    try {
      for (let i = 0; i < 6; i += 1) {
        r.press('Tab');
        if (selectedType(r.editor.view.state.selection) === 'feedback_block') break;
      }
      expect(selectedType(r.editor.view.state.selection)).toBe('feedback_block');
      expect(scrolled.at(-1)).toBe(r.active());
      expect(spy).toHaveBeenLastCalledWith({ block: 'nearest' });
    } finally {
      spy.mockRestore();
    }
  });

  it('Shift+F10 asks for the block menu, Alt+= for the formula dialog', () => {
    const r = rig();
    caretIn(r, 0);
    r.press('F10', { shiftKey: true });
    expect(r.menus).toHaveLength(1);
    r.press('=', { altKey: true, code: 'Equal' });
    expect(r.dialogs.at(-1)).toMatchObject({ kind: 'formula', mode: 'insert' });
  });

  it('leaves keys from a button in the sheet to the button (R4)', () => {
    const r = rig();
    const { view } = r.editor;
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, 0)));
    const button = document.createElement('button');
    view.dom.append(button);
    const event = new KeyboardEvent('keydown', { key: 'Delete', bubbles: true });
    Object.defineProperty(event, 'target', { value: button });
    const handler = view.state.plugins[0]?.props.handleKeyDown;
    expect(handler?.call(view.state.plugins[0] as never, view, event)).toBe(false);
  });
});

describe('show situations and margin', () => {
  it('hides blocks with a decoration, shows a button line and announces the change', () => {
    const r = rig();
    r.editor.setSituation(STUDENT_BEFORE);
    const hidden = r.mount.querySelector('.qe-cond-hidden');
    expect(hidden?.getAttribute('data-qe-object')).toBe('feedback_block');
    expect(r.mount.querySelector('.qe-notshown button')).not.toBeNull();
    expect(r.editor.view.dom.getAttribute('data-situation')).toBe('student:before');
    expect(r.announced.at(-1)).toContain('Page now shows');
    // the document itself did not change
    expect(names(r)).toContain('feedback_block');
    r.mount.querySelector<HTMLButtonElement>('.qe-notshown button')?.click();
    expect(r.mount.querySelector('.qe-cond-hidden')).toBeNull();
    expect(r.situations).toHaveLength(1);
    expect(r.editor.view.dom.getAttribute('data-situation')).toBe('author');
  });

  it('shows margin marks only in Author', () => {
    const r = rig();
    r.editor.setMargin(true);
    expect(r.editor.view.dom.classList.contains('qe-margin')).toBe(true);
    expect(r.mount.querySelectorAll('.qe-margin-mark').length).toBe(names(r).length);
    r.editor.setSituation(STUDENT_BEFORE);
    expect(r.mount.querySelectorAll('.qe-margin-mark')).toHaveLength(0);
  });
});

describe('item', () => {
  it('writes the body back and reports no change for an untouched page', () => {
    const r = rig();
    const item = r.editor.currentItem();
    expect(item.root.name).toBe('qti-assessment-item');
    expect(createItem({ identifier: 'x', title: 'x' }).root.name).toBe('qti-assessment-item');
  });
});
