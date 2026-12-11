import type { Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import { feedbackPlace, feedbackQuestions } from '../src/page/feedbackQuestions';
import { schema } from '../src/page/schema';
import { nodeType } from '../src/page/schemaAccess';

const para = (t = 'x') => nodeType('paragraph').create(null, schema.text(t));
const interaction = (name: string, id: string) =>
  nodeType('interaction').create({
    xml: {
      kind: 'element',
      name,
      attributes: { 'response-identifier': id },
      children: [],
    },
  });
const doc = (...c: PMNode[]) => nodeType('doc').create(null, c);

describe('feedbackQuestions (ADR 0042, the Where of Add feedback)', () => {
  it('lists the questions in document order, one per response identifier, with their place', () => {
    const a = interaction('qti-choice-interaction', 'RESPONSE');
    const b = interaction('qti-extended-text-interaction', 'RESPONSE_2');
    const d = doc(para('intro'), a, para('between'), b, a);
    const list = feedbackQuestions(d);
    expect(list.map((q) => [q.id, q.number])).toEqual([
      ['RESPONSE', 1],
      ['RESPONSE_2', 2],
    ]);
    const first = list[0];
    expect(first && feedbackPlace(d, first)).toBe(first?.end);
    expect(d.nodeAt(first?.pos ?? 0)?.type.name).toBe('interaction');
  });

  it('is empty without questions', () => {
    expect(feedbackQuestions(doc(para()))).toEqual([]);
  });
});
