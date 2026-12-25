// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { runCommand, canRunCommand } from '../../src/view/commands';
import { pageProblemsFor, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { harness } from './harness';

const names = (h: ReturnType<typeof harness>) => {
  const out: string[] = [];
  h.view.state.doc.forEach((n) => out.push(n.type.name));
  return out;
};
const xsdValid = async (xml: string) => {
  const r = (await validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
};

describe('insert.choice', () => {
  it('replaces the empty paragraph, keeps a paragraph to type in, and is one undo step', () => {
    const h = harness();
    expect(runCommand(h.view, 'insert.choice', h.env)).toEqual({ ok: true });
    expect(names(h)).toEqual(['interaction', 'paragraph']);
    expect(h.view.state.selection).toBeInstanceOf(NodeSelection);
    expect(h.announced.at(-1)).toContain('editor.page.cmd.questionInsertedWithAnswers');
    h.undo();
    expect(names(h)).toEqual(['paragraph']);
  });

  it('[rptemplates:match_correct] writes the declaration, SCORE and the match-correct template, XSD-valid', async () => {
    const h = harness();
    runCommand(h.view, 'insert.choice', h.env);
    const item = writeItem(h.item, h.view.state.doc);
    const xml = serializeItem(item);
    expect(xml).toContain('<qti-response-declaration');
    expect(xml).toContain('identifier="RESPONSE"');
    expect(xml).toContain('rptemplates/match_correct.xml');
    expect(await xsdValid(xml)).toEqual([]);
    const problems = pageProblemsFor(h.item, h.view.state.doc).map((p) => p.problem.ruleId);
    expect(problems).not.toContain('BIND-01');
  });

  it('gives the second question its own identifier', () => {
    const h = harness();
    runCommand(h.view, 'insert.choice', h.env);
    h.view.dispatch(
      h.view.state.tr.setSelection(
        TextSelection.create(h.view.state.doc, h.view.state.doc.content.size - 1),
      ),
    );
    runCommand(h.view, 'insert.choice', h.env);
    const xml = serializeItem(writeItem(h.item, h.view.state.doc));
    expect(xml).toContain('response-identifier="RESPONSE_2"');
    expect(xml.match(/<qti-response-declaration /g)).toHaveLength(2);
  });

  it('removes the declaration of an interaction that was read and is deleted', () => {
    const xml = serializeItem(
      writeItem(
        harness().item,
        (() => {
          const h = harness();
          runCommand(h.view, 'insert.choice', h.env);
          return h.view.state.doc;
        })(),
      ),
    );
    const read = parseItem(xml);
    const h = harness(read);
    expect(names(h)).toContain('interaction');
    h.view.dispatch(h.view.state.tr.setSelection(NodeSelection.create(h.view.state.doc, 0)));
    runCommand(h.view, 'block.delete', h.env);
    const out = serializeItem(writeItem(read, h.view.state.doc));
    expect(out).not.toContain('qti-response-declaration');
    expect(out).not.toContain('rptemplates');
  });

  it('is refused inside a quote, with the rule, a reason and an alternative', () => {
    const h = harness();
    const quote = nodeType('blockquote').create(null, nodeType('paragraph').create());
    h.view.dispatch(h.view.state.tr.replaceWith(0, h.view.state.doc.content.size, quote));
    h.view.dispatch(h.view.state.tr.setSelection(TextSelection.create(h.view.state.doc, 2)));
    expect(canRunCommand(h.view.state, 'insert.choice')).toMatchObject({
      ok: false,
      ruleId: 'NEST-01',
    });
    const result = runCommand(h.view, 'insert.choice', h.env);
    expect(result.ok).toBe(false);
    expect(h.statuses.at(-1)).toBe('editor.page.insert.reason.inQuote');
    expect(names(h)).toEqual(['blockquote']);
    runCommand(h.view, 'insert.afterBlock', h.env, { kind: 'insert.choice' });
    expect(names(h)).toEqual(['blockquote', 'interaction', 'paragraph']);
  });
});

describe('formula and pictures', () => {
  it('inserts a formula in the sentence and edits it by position', () => {
    const h = harness();
    runCommand(h.view, 'insert.formula', h.env, {
      mathml: '<math><mi>x</mi></math>',
      spoken: 'ex',
    });
    const para = h.view.state.doc.firstChild;
    expect(para?.firstChild?.type.name).toBe('math');
    expect(para?.firstChild?.attrs['spoken']).toBe('ex');
    runCommand(h.view, 'insert.formula', h.env, { mathml: '<math><mi>y</mi></math>', pos: 1 });
    expect(h.view.state.doc.firstChild?.childCount).toBe(1);
    expect(h.announced.at(-1)).toBe('editor.page.cmd.formulaChanged');
  });

  it('[info§2.3.3#MathML] says that attributes were left out of pasted MathML', () => {
    const h = harness();
    runCommand(h.view, 'insert.formula', h.env, {
      mathml: '<math><mi data-mjx-texclass="ORD">x</mi></math>',
    });
    expect(h.announced.at(-1)).toBe(
      'editor.page.cmd.formulaInserted editor.page.cmd.formulaCleaned',
    );
  });

  it('refuses malformed MathML with a reason and changes nothing', () => {
    const h = harness();
    runCommand(h.view, 'insert.formula', h.env, { mathml: '<math>' });
    expect(h.statuses.at(-1)).toBe('editor.page.formula.notWellFormed');
    expect(h.view.state.doc.firstChild?.childCount).toBe(0);
  });

  it('keeps "not described yet" apart from decorative and reports ALT-01 only for the first', async () => {
    const h = harness();
    runCommand(h.view, 'insert.image', h.env, { src: 'media/a.png', alt: '', decorative: false });
    runCommand(h.view, 'insert.image', h.env, { src: 'media/b.png', alt: '', decorative: true });
    runCommand(h.view, 'insert.image', h.env, { src: 'media/c.png', alt: 'A leaf' });
    const alts = pageProblemsFor(h.item, h.view.state.doc).filter(
      (p) => p.problem.ruleId === 'ALT-01',
    );
    expect(alts).toHaveLength(1);
    expect(alts[0]?.problem.category).toBeDefined();
    const xml = serializeItem(writeItem(h.item, h.view.state.doc));
    expect(xml).toContain('data-qte-needs-description="true"');
    expect(await xsdValid(xml)).toEqual([]);
  });
});

describe('headings, marks and blocks', () => {
  it('Heading 1 is h2 and toggles back to a paragraph', () => {
    const h = harness();
    runCommand(h.view, 'heading.1', h.env);
    expect(h.view.state.doc.firstChild?.attrs['level']).toBe(2);
    runCommand(h.view, 'heading.1', h.env);
    expect(names(h)).toEqual(['paragraph']);
  });

  it('toggles bold as strong and announces it', () => {
    const h = harness();
    h.view.dispatch(h.view.state.tr.insertText('word'));
    h.view.dispatch(h.view.state.tr.setSelection(TextSelection.create(h.view.state.doc, 1, 5)));
    runCommand(h.view, 'mark.strong', h.env);
    expect(h.view.state.doc.firstChild?.firstChild?.marks[0]?.type.name).toBe('strong');
    expect(h.announced.at(-1)).toBe('editor.page.cmd.mark.strong.on');
  });

  it('moves, announces the edges, and deletes with a message', () => {
    const h = harness();
    runCommand(h.view, 'insert.choice', h.env); // interaction, paragraph
    h.view.dispatch(h.view.state.tr.setSelection(NodeSelection.create(h.view.state.doc, 0)));
    runCommand(h.view, 'block.moveUp', h.env);
    expect(h.announced.at(-1)).toBe('editor.page.cmd.alreadyTop');
    runCommand(h.view, 'block.moveDown', h.env);
    expect(names(h)).toEqual(['paragraph', 'interaction']);
    expect(h.announced.at(-1)).toContain('editor.page.cmd.movedDown');
    runCommand(h.view, 'block.delete', h.env);
    expect(names(h)).toEqual(['paragraph']);
    expect(h.announced.at(-1)).toContain('editor.page.cmd.deleted');
    h.undo();
    expect(names(h)).toEqual(['paragraph', 'interaction']);
  });

  it('Enter on a selected formula asks for the dialog', () => {
    const h = harness();
    runCommand(h.view, 'insert.formula', h.env, { mathml: '<math><mi>x</mi></math>' });
    h.view.dispatch(h.view.state.tr.setSelection(NodeSelection.create(h.view.state.doc, 1)));
    runCommand(h.view, 'block.enter', h.env);
    expect(h.dialogs[0]).toMatchObject({ kind: 'formula', mode: 'edit', pos: 1 });
  });
});
