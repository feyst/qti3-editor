// @vitest-environment jsdom
// Inline feedback from selected words keeps what the words hold (bold, formulas); a selection it
// cannot hold is refused with a reason and nothing is changed (ADR 0042, no silent loss).
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { COMMAND_TEXTS } from '../../src/view/commandTexts';
import { VIEW_TEXTS } from '../../src/view/texts';
import { createPageEditor } from '../../src/view/createPageEditor';
import type { PageEditor } from '../../src/view/types';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const MATH = 'http://www.w3.org/1998/Math/MathML';
const body = `<p>Say <strong>bold</strong> and <math xmlns="${MATH}"><mi>x</mi></math> now</p><p>Second</p>`;

const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 } as DOMRect;
Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
Range.prototype.getBoundingClientRect = () => rect;
Element.prototype.scrollIntoView = () => undefined;

const made: { editor: PageEditor; mount: HTMLElement }[] = [];
function make(): { editor: PageEditor; said: string[] } {
  const mount = document.createElement('div');
  document.body.append(mount);
  const said: string[] = [];
  const editor = createPageEditor(mount, {
    item: parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i1" title="T" time-dependent="false" xml:lang="en"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`),
    t: (k) => (({ ...VIEW_TEXTS, ...COMMAND_TEXTS }) as Record<string, string>)[k] ?? k,
    itemLanguage: 'en',
    callbacks: {
      announce: (x) => said.push(x),
      status: (x) => said.push(x),
      onChange: () => undefined,
      onSelection: () => undefined,
      onPasteReport: () => undefined,
      requestDialog: () => undefined,
      requestBlockMenu: () => undefined,
      requestLeave: () => undefined,
    },
    label: 'Item',
    describedBy: 'h',
  });
  made.push({ editor, mount });
  return { editor, said };
}
afterEach(() => {
  for (const m of made.splice(0)) {
    m.editor.destroy();
    m.mount.remove();
  }
});

describe('Inline feedback from a selection', () => {
  it('keeps bold and a formula inside the feedback', () => {
    const { editor } = make();
    const { view } = editor;
    // From the start of the first paragraph to its end.
    view.dispatch(
      view.state.tr.setSelection(
        TextSelection.create(view.state.doc, 1, 1 + view.state.doc.child(0).content.size),
      ),
    );
    expect(editor.run('insert.feedbackInline').ok).toBe(true);
    const xml = serializeItem(editor.currentItem()).replaceAll(/\s*\n\s*/g, '');
    expect(xml).toMatch(
      /<qti-feedback-inline [^>]*>Say <strong>bold<\/strong> and <math[^>]*><mi>x<\/mi><\/math> now<\/qti-feedback-inline>/,
    );
  });

  it('refuses a selection over two paragraphs, with a reason, and changes nothing', () => {
    const { editor, said } = make();
    const { view } = editor;
    const before = view.state.doc;
    view.dispatch(
      view.state.tr.setSelection(
        TextSelection.create(view.state.doc, 2, view.state.doc.content.size - 2),
      ),
    );
    const result = editor.run('insert.feedbackInline');
    expect(result.ok).toBe(false);
    expect(said.join(' ')).toContain('Select words in one paragraph');
    expect(view.state.doc.eq(before)).toBe(true);
  });
});
