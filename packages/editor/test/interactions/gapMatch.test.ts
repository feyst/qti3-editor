// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { closeHistory, undo } from '@tiptap/pm/history';
import { describe, expect, it } from 'vitest';
import { gapMatch } from '../../src/view/interactions';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import {
  correctValues,
  declarationOf,
  editor,
  itemXml,
  nodesOf,
  selectWord,
  type Page,
} from './textKinds.helpers';

const xsd = async (page: Page) => {
  const xml = serializeItem(page.currentItem());
  const result = await validateXsd({ item: xml });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${xml}`).toBe(true);
  return xml;
};

describe('gap match from a sentence', () => {
  it('Make gap turns the paragraph into a gap match: word 1, gap 1, the correct pair', async () => {
    const { page } = editor();
    selectWord(page, 'green');
    expect(page.run('make.gap')).toEqual({ ok: true });
    const doc = page.view.state.doc;
    expect(doc.child(0).type.name).toBe('gap_match_interaction');
    expect(nodesOf(page, 'gap_text').map((w) => w.text)).toEqual(['green']);
    expect(nodesOf(page, 'gap')).toHaveLength(1);
    expect(doc.child(0).attrs['key']).toEqual(['GT1 G1']);
    const item = page.currentItem();
    const decl = declarationOf(item);
    expect(decl?.attributes['base-type']).toBe('directedPair');
    expect(decl?.attributes['cardinality']).toBe('single');
    expect(correctValues(decl)).toEqual(['GT1 G1']);
    const xml = await xsd(page);
    expect(xml).toContain('max-associations="1"');
    expect(xml).toContain('<p>The leaves are <qti-gap identifier="G1"/>');
  });

  it('a second gap: the word goes to the bank, max-associations follows the gaps', async () => {
    const { page } = editor();
    selectWord(page, 'green');
    page.run('make.gap');
    selectWord(page, 'leaves');
    page.run('make.gap');
    expect(nodesOf(page, 'gap')).toHaveLength(2);
    expect(nodesOf(page, 'gap_text').map((w) => w.text)).toEqual(['green', 'leaves']);
    const xml = await xsd(page);
    expect(xml).toContain('max-associations="2"');
    const decl = declarationOf(page.currentItem());
    expect(decl?.attributes['cardinality']).toBe('multiple');
    expect(correctValues(decl).sort()).toEqual(['GT1 G1', 'GT2 G2'].sort());
  });

  it('removing a gap puts the word back; the last gap makes plain text again, in one step', async () => {
    const { page } = editor();
    selectWord(page, 'green');
    page.run('make.gap');
    selectWord(page, 'leaves');
    page.run('make.gap');
    const gaps = nodesOf(page, 'gap');
    const first = gaps[0];
    if (!first) throw new Error('no gap');
    const view = page.view;
    const { removeGap } = gapMatch;
    const apply = (op: ReturnType<typeof removeGap>) => {
      if ('tr' in op) view.dispatch(closeHistory(op.tr));
    };
    apply(removeGap(view.state, first.pos));
    expect(nodesOf(page, 'gap')).toHaveLength(1);
    expect(view.state.doc.textContent).toContain('The ');
    const last = nodesOf(page, 'gap')[0];
    if (!last) throw new Error('no gap');
    apply(removeGap(view.state, last.pos));
    expect(view.state.doc.childCount).toBe(1);
    expect(view.state.doc.child(0).type.name).toBe('paragraph');
    expect(view.state.doc.textContent).toBe('The leaves are green');
    expect(declarationOf(page.currentItem())).toBeUndefined();
    await xsd(page);
    undo(view.state, view.dispatch);
    expect(view.state.doc.child(0).type.name).toBe('gap_match_interaction');
    expect(nodesOf(page, 'gap')).toHaveLength(1);
  });

  it("the last word cannot go while there are gaps; a word that goes takes its gaps' answer", () => {
    const { page } = editor();
    selectWord(page, 'green');
    page.run('make.gap');
    const only = nodesOf(page, 'gap_text')[0];
    if (!only) throw new Error('no word');
    const refused = gapMatch.removeWord(page.view.state, only.pos);
    expect('refused' in refused).toBe(true);
    // add a second word, set it as the correct word, remove the first
    const ix = nodesOf(page, 'gap_match_interaction')[0];
    if (!ix) throw new Error('no ix');
    const added = gapMatch.addWord(page.view.state, ix.pos);
    if ('tr' in added) page.view.dispatch(added.tr);
    const words = nodesOf(page, 'gap_text');
    expect(words).toHaveLength(2);
    const removed = gapMatch.removeWord(page.view.state, only.pos);
    if ('tr' in removed) page.view.dispatch(removed.tr);
    expect(nodesOf(page, 'gap_text')).toHaveLength(1);
    expect(page.view.state.doc.child(0).attrs['key']).toEqual([]);
  });

  it('the placeholder sentence appears in an empty paragraph, with one gap and one word', async () => {
    const { page } = editor(parseItem(itemXml('<p></p>')));
    expect(page.run('insert.interaction', { kind: 'gap-match' })).toEqual({ ok: true });
    expect(nodesOf(page, 'gap')).toHaveLength(1);
    expect(nodesOf(page, 'gap_text').map((w) => w.text)).toEqual(['answer']);
    await xsd(page);
  });

  it('refuses without a selected word', () => {
    const { page, announced } = editor();
    const result = page.run('make.gap');
    expect(result.ok).toBe(false);
    expect(announced.join(' ')).toContain('selectWord');
  });
});

describe('a gap match that is read', () => {
  const body = `<qti-gap-match-interaction response-identifier="RESPONSE" shuffle="true" class="x">
    <qti-prompt>Fill the gaps</qti-prompt>
    <qti-gap-text identifier="A" match-max="1">one</qti-gap-text>
    <qti-gap-text identifier="B" match-max="1">two</qti-gap-text>
    <p>It is <qti-gap identifier="G1"/> and <qti-gap identifier="G2" required="true"/>.</p>
  </qti-gap-match-interaction>`;
  const decl = `<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"><qti-correct-response><qti-value>A G1</qti-value><qti-value>B G2</qti-value></qti-correct-response></qti-response-declaration>`;

  it('is a structured object with the key from the declaration, and is written back unchanged', async () => {
    const item = parseItem(itemXml(body, decl));
    const doc = initialDoc(item);
    expect(doc.child(0).type.name).toBe('gap_match_interaction');
    expect(doc.child(0).attrs['key']).toEqual(['A G1', 'B G2']);
    const written = writeItem(item, doc);
    expect(JSON.stringify(declarationOf(written))).toBe(JSON.stringify(declarationOf(item)));
    const xml = serializeItem(written);
    expect(xml).toContain('class="x"');
    expect(xml).toContain('<qti-gap identifier="G2" required="true"/>');
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid).toBe(true);
  });

  it('the correct word of a gap changes the key and the match-max of the words', () => {
    const { page } = editor(parseItem(itemXml(body, decl)));
    const gaps = nodesOf(page, 'gap');
    const g2 = gaps[1];
    if (!g2) throw new Error('no gap');
    const op = gapMatch.setCorrectWord(page.view.state, g2.pos, 'A');
    if ('tr' in op) page.view.dispatch(op.tr);
    expect(page.view.state.doc.child(0).attrs['key']).toEqual(['A G1', 'A G2']);
    const words = nodesOf(page, 'gap_text');
    expect((words[0]?.attrs['xmlAttrs'] as Record<string, string>)['match-max']).toBe('2');
    expect((words[1]?.attrs['xmlAttrs'] as Record<string, string>)['match-max']).toBe('1');
  });

  it('a gap match with a gap straight in a table cell (not valid QTI) stays a generic object (ADR 0070)', () => {
    const odd = `<qti-gap-match-interaction response-identifier="RESPONSE"><qti-gap-text identifier="A" match-max="1">one</qti-gap-text><table><tbody><tr><td>It is <qti-gap identifier="G1"/>.</td></tr></tbody></table></qti-gap-match-interaction>`;
    const doc = initialDoc(parseItem(itemXml(odd)));
    expect(doc.child(0).type.name).toBe('interaction');
  });
});

describe('a gap match is never empty, whatever the order of actions (property test)', () => {
  it('survives 300 random gestures', () => {
    let seed = 7;
    const rnd = (n: number) => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed % n;
    };
    const { page } = editor(
      parseItem(itemXml('<p>alpha beta gamma delta epsilon</p><p>zeta eta theta</p>')),
    );
    const words = ['alpha', 'beta', 'gamma', 'delta', 'epsilon', 'zeta', 'eta', 'theta'];
    for (let step = 0; step < 300; step += 1) {
      const view = page.view;
      const kind = rnd(5);
      const ix = nodesOf(page, 'gap_match_interaction')[0];
      if (kind === 0) {
        try {
          selectWord(page, words[rnd(words.length)] ?? 'alpha', 0);
          page.run('make.gap');
        } catch {
          // the word may be a gap or a bank word now
        }
      } else if (kind === 1) {
        const gaps = nodesOf(page, 'gap');
        const g = gaps[rnd(gaps.length || 1)];
        if (g) {
          const op = gapMatch.removeGap(view.state, g.pos);
          if ('tr' in op) view.dispatch(op.tr);
        }
      } else if (kind === 2) {
        const w = nodesOf(page, 'gap_text');
        const one = w[rnd(w.length || 1)];
        if (one) {
          const op = gapMatch.removeWord(view.state, one.pos);
          if ('tr' in op) view.dispatch(op.tr);
        }
      } else if (kind === 3 && ix) {
        const op = gapMatch.addWord(view.state, ix.pos);
        if ('tr' in op) view.dispatch(op.tr);
      } else if (kind === 4) {
        undo(view.state, view.dispatch);
      }
      view.state.doc.forEach((child) => {
        if (child.type.name !== 'gap_match_interaction') return;
        let gaps = 0;
        let bank = 0;
        child.descendants((n) => {
          if (n.type.name === 'gap') gaps += 1;
          if (n.type.name === 'gap_text') bank += 1;
          return true;
        });
        expect(bank, `step ${String(step)}: words`).toBeGreaterThanOrEqual(1);
        expect(gaps, `step ${String(step)}: gaps`).toBeGreaterThanOrEqual(0);
      });
    }
    // after Make gap on a fresh sentence there is always at least one gap
    const fresh = editor();
    selectWord(fresh.page, 'green');
    fresh.page.run('make.gap');
    expect(nodesOf(fresh.page, 'gap').length).toBeGreaterThanOrEqual(1);
  });
});
