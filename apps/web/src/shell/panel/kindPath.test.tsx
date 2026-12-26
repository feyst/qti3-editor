// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { PageProperties } from '../PageProperties';
import { mount, sampleItem, stubLayout, type Mounted } from './panelHarness';

// Walkthrough tables H4: the path in Properties names the row, the cell and the list item as the
// teacher counts them, never "Block".
const BODY = `<table><tbody>
  <tr><td><p>a1</p></td><td><p>a2</p></td><td><p>a3</p></td></tr>
  <tr><td><p>b1</p></td><td><p>b2</p></td><td><p>b3</p></td></tr>
</tbody></table>
<ul><li><p>one</p></li><li><p>two</p></li></ul>`;

beforeAll(stubLayout);
let current: Mounted | null = null;
afterEach(() => {
  cleanup();
  current?.destroy();
  current = null;
});

/** The path above the caret when it is in the text `word`. */
function pathAt(word: string): string {
  current = mount(sampleItem(BODY), { caretIn: 'paragraph' });
  const { view } = current.editor;
  let at = -1;
  view.state.doc.descendants((node, pos) => {
    if (at < 0 && node.isText && node.text === word) at = pos + 1;
    return at < 0;
  });
  view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at)));
  const r = render(current.render((doc) => <PageProperties doc={doc} />));
  const nav = r.container.querySelector('[data-kind-path]');
  return [...(nav?.children ?? [])]
    .map((c) => c.textContent)
    .filter((t) => t !== '›')
    .join(' › ');
}

describe('the path in Properties (walkthrough tables H4)', () => {
  it('names the row and the cell, not "Block"', () => {
    const path = pathAt('b3');
    expect(path).toContain('Table');
    expect(path).toContain('Row 2');
    expect(path).toContain('Cell 3');
    expect(path).not.toContain('Block');
  });
  it('names the list item by its number', () => {
    expect(pathAt('two')).toContain('List item 2');
  });
});

describe('the heading in Properties when cells are selected [asi-3.0.1:td]', () => {
  it.each(['b3', 'a1'])('says "Cell" for the selected cell %s, never "Block"', (word) => {
    current = mount(sampleItem(BODY), { caretIn: 'paragraph' });
    const { view } = current.editor;
    let at = -1;
    view.state.doc.descendants((node, pos) => {
      if (at < 0 && node.isText && node.text === word) at = pos + 1;
      return at < 0;
    });
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at)));
    current.editor.run('table.selectCell');
    const r = render(current.render((doc) => <PageProperties doc={doc} />));
    expect(r.container.querySelector('[data-kind-title]')?.textContent).toBe('Cell');
  });
});
