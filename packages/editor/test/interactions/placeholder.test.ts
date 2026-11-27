// @vitest-environment jsdom
import { parseItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { editorProblems } from '../../src/view/interactions';
import { initialDoc, pageProblemsFor } from '../../src/view/itemBridge';
import { editor, itemXml, selectWord } from './textKinds.helpers';

const rules = (page: ReturnType<typeof editor>['page']) =>
  editorProblems(page.view.state.doc).map((p) => p.problem.ruleId);

describe('the placeholder sentence is a problem derived from the text', () => {
  it('gap match from the gallery warns until the text is changed', () => {
    const { page } = editor(parseItem(itemXml('<p></p>')));
    page.run('insert.interaction', { kind: 'gap-match' });
    expect(rules(page)).toEqual(['EDITOR-PLACEHOLDER']);
    expect(editorProblems(page.view.state.doc)[0]?.problem.messageKey).toBe(
      'editor.interaction.problem.placeholder',
    );
    expect(editorProblems(page.view.state.doc)[0]?.problem.category).toBe('authoring');
    // Typing in the sentence takes the warning away.
    let at = -1;
    page.view.state.doc.descendants((n, pos) => {
      if (at < 0 && n.isText && n.text?.startsWith('Type your')) at = pos;
      return true;
    });
    page.view.dispatch(
      page.view.state.tr.insertText('My own sentence, ', at, at + 'Type your sentence; '.length),
    );
    expect(rules(page)).toEqual([]);
  });

  it('survives saving and opening: it is derived from the text, not stored', () => {
    const { page } = editor(parseItem(itemXml('<p></p>')));
    page.run('insert.interaction', { kind: 'gap-match' });
    const saved = page.currentItem();
    const reopened = initialDoc(saved);
    expect(editorProblems(reopened).map((p) => p.problem.ruleId)).toEqual(['EDITOR-PLACEHOLDER']);
    expect(pageProblemsFor(saved, reopened).map((p) => p.problem.ruleId)).toContain(
      'EDITOR-PLACEHOLDER',
    );
  });

  it('hottext from the gallery warns too', () => {
    const { page } = editor(parseItem(itemXml('<p></p>')));
    page.run('insert.interaction', { kind: 'hottext' });
    expect(rules(page)).toEqual(['EDITOR-PLACEHOLDER']);
  });

  it('a gap made from a word does not warn', () => {
    const { page } = editor();
    selectWord(page, 'green');
    page.run('make.gap');
    expect(rules(page)).toEqual([]);
  });

  it('a gap without a correct word is a problem; order after a change waits for confirmation', () => {
    const { page } = editor();
    selectWord(page, 'green');
    page.run('make.gap');
    selectWord(page, 'leaves');
    page.run('make.gap');
    const { doc } = page.view.state;
    page.view.dispatch(
      page.view.state.tr.setNodeMarkup(0, undefined, { ...doc.child(0).attrs, key: ['GT1 G1'] }),
    );
    // The validation layer reports it (AUTH-15); the editor has no rule of its own for it.
    const found = page.problems().filter((p) => p.problem.ruleId === 'AUTH-15');
    expect(found).toHaveLength(1);
    expect(found[0]?.problem.params['gap']).toBe('G2');
    expect(editorProblems(page.view.state.doc).map((p) => p.problem.ruleId)).not.toContain(
      'EDITOR-GAP-NO-WORD',
    );

    const order = editor();
    order.page.run('insert.interaction', { kind: 'order' });
    let pos = -1;
    order.page.view.state.doc.descendants((n, p) => {
      if (n.type.name === 'interaction') pos = p;
      return true;
    });
    expect(rules(order.page)).toEqual([]);
    order.page.setNodeAttrs(pos, { editor: { checkOrder: true } });
    expect(rules(order.page)).toEqual(['EDITOR-CHECK-ORDER']);
  });
});
