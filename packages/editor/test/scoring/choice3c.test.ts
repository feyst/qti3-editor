import { createItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { kindById } from '../../src/view/interactions';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { scoreItem } from '../../src/view/scoreItem';
import { validateXsd } from '../helpers';

const valid = async (xml: string) => {
  const result = await validateXsd({ item: xml });
  expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
};

/** Scoring choice (overige.md section 3, ADR 0029 section 5): QTI 3.0.1 ASI, external scoring. */

const base = () => createItem({ identifier: 'i1', title: 'T', lang: 'en' });

function node(kind: string, rid: string, key: string[], editor: Record<string, unknown>): PMNode {
  const made = kindById(kind)?.create(rid);
  if (!made) throw new Error(`no kind ${kind}`);
  return nodeType('interaction').create({ xml: made.xml, key, editor });
}

function docOf(nodes: PMNode[]): PMNode {
  const doc = initialDoc(base());
  return doc.type.create(doc.attrs, nodes);
}

const outcome = (item: ReturnType<typeof writeItem>, id: string): XmlElement | undefined =>
  item.root.children.find(
    (c): c is XmlElement =>
      c.kind === 'element' &&
      c.name === 'qti-outcome-declaration' &&
      c.attributes['identifier'] === id,
  );

describe('the scoring choice writes the XML of ADR 0029 section 5', () => {
  it('one drawing scored by another system with 5 points: SCORE external-scored, normal-maximum 5', async () => {
    const item = writeItem(
      base(),
      docOf([node('drawing', 'RESPONSE', [], { scoring: 'externalMachine', points: 5 })]),
    );
    const score = outcome(item, 'SCORE');
    expect(score?.attributes['external-scored']).toBe('externalMachine');
    expect(score?.attributes['normal-maximum']).toBe('5');
    expect(outcome(item, 'MAXSCORE')?.children.length).toBe(1);
    expect(
      item.root.children.some((c) => c.kind === 'element' && c.name === 'qti-response-processing'),
    ).toBe(false);
    await valid(serializeItem(item));
  });

  it('two questions scored by a person add up: 3 and 10 points make 13', () => {
    const item = writeItem(
      base(),
      docOf([
        node('drawing', 'RESPONSE', [], { scoring: 'human', points: 3 }),
        node('upload', 'RESPONSE_2', [], { scoring: 'human', points: 10 }),
      ]),
    );
    expect(outcome(item, 'SCORE')?.attributes['normal-maximum']).toBe('13');
    expect(outcome(item, 'SCORE')?.attributes['external-scored']).toBe('human');
  });

  it('mixed: a slider scores automatically, the drawing gets SCORE_<rid> with its own points', async () => {
    const item = writeItem(
      base(),
      docOf([
        node('slider', 'RESPONSE', ['50'], {}),
        node('drawing', 'RESPONSE_2', [], { scoring: 'human', points: 3 }),
      ]),
    );
    expect(outcome(item, 'SCORE')?.attributes['external-scored']).toBeUndefined();
    const own = outcome(item, 'SCORE_RESPONSE_2');
    expect(own?.attributes['external-scored']).toBe('human');
    expect(own?.attributes['normal-maximum']).toBe('3');
    await valid(serializeItem(item));
  });

  it('not scored: a slider with the choice "not scored" gets no rule and no score', () => {
    const item = writeItem(
      base(),
      docOf([node('slider', 'RESPONSE', ['50'], { scoring: 'none' })]),
    );
    expect(
      item.root.children.some((c) => c.kind === 'element' && c.name === 'qti-response-processing'),
    ).toBe(false);
  });
});

describe('the slider range rule (ADR 0029 section 2, overige.md 5.2)', () => {
  const ranged = () =>
    writeItem(
      base(),
      docOf([node('slider', 'RESPONSE', ['85'], { range: [80, 90], baseType: 'integer' })]),
    );

  it('writes and(gte, lte) in the base type of the response, and no template', async () => {
    const item = ranged();
    const xml = serializeItem(item);
    expect(xml).not.toContain('rptemplates');
    expect(xml).toContain('<qti-gte>');
    expect(xml).toContain('<qti-lte>');
    expect(xml).toMatch(/<qti-base-value base-type="integer">80</);
    expect(xml).toMatch(/<qti-base-value base-type="integer">90</);
    await valid(xml);
  });

  it('scores 1 inside the range, 0 outside, borders included', () => {
    const item = ranged();
    const score = (v: string) => scoreItem(item, { RESPONSE: [v] }).score;
    expect(score('80')).toBe(1);
    expect(score('90')).toBe(1);
    expect(score('85')).toBe(1);
    expect(score('79')).toBe(0);
    expect(score('91')).toBe(0);
  });
});
