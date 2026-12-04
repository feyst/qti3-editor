import type { XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { readScoringState } from '../../src/view/scoring';

const el = (name: string, attributes: Record<string, string>, children: XmlElement[] = []) =>
  ({
    kind: 'element',
    name,
    prefix: null,
    ns: null,
    namespaces: {},
    attributes,
    children,
  }) as XmlElement;

describe('readScoringState picks the outcome of its own question (ADR 0029 section 5)', () => {
  it('RESPONSE does not read SCORE_RESPONSE_2 of another question', () => {
    const root = el('qti-assessment-item', {}, [
      el('qti-response-declaration', { identifier: 'RESPONSE' }),
      el('qti-response-declaration', { identifier: 'RESPONSE_2' }),
      el('qti-outcome-declaration', {
        identifier: 'SCORE_RESPONSE_2',
        'external-scored': 'human',
        'normal-maximum': '3',
      }),
    ]);
    const q = (id: string) => el('qti-text-entry-interaction', { 'response-identifier': id });
    expect(readScoringState(root, q('RESPONSE'), 2)).toBeNull();
    expect(readScoringState(root, q('RESPONSE_2'), 2)).toEqual({ scoring: 'human', points: 3 });
  });
});
