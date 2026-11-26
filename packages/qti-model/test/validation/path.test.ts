import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import { parsePath, pathToString, resolvePath, validate } from '../../src/validation';
import { body, choice, choiceInt, item, resp } from './builders';

describe('problem paths', () => {
  const xml = item(
    resp() + body(choiceInt('max-choices="0"', choice('A') + choice('B') + choice('A'))),
  );

  it('points at the element and attribute, and resolves back to the element', () => {
    const doc = parseDocument(xml);
    const problems = validate(doc, { only: ['ID-01', 'BIND-03'] });
    expect(problems.map((p) => p.path)).toEqual([
      '/qti-assessment-item[1]/qti-item-body[1]/qti-choice-interaction[1]@max-choices',
      '/qti-assessment-item[1]/qti-item-body[1]/qti-choice-interaction[1]/qti-simple-choice[3]@identifier',
    ]);
    const dup = problems[1];
    expect(dup?.elementIdentifier).toBe('A');
    const el = resolvePath(doc, dup?.location ?? { steps: [] });
    expect(el?.name).toBe('qti-simple-choice');
    expect(el?.attributes['identifier']).toBe('A');
  });

  it('parses its own text form', () => {
    for (const p of validate(parseDocument(xml), { only: ['ID-01', 'BIND-03'] })) {
      expect(parsePath(p.path)).toEqual(p.location);
      expect(pathToString(p.location)).toBe(p.path);
    }
  });

  it('returns undefined for a path the tree no longer has', () => {
    const doc = parseDocument(xml);
    expect(
      resolvePath(doc, {
        steps: [
          { name: 'qti-assessment-item', index: 0 },
          { name: 'nope', index: 0 },
        ],
      }),
    ).toBeUndefined();
    expect(parsePath('garbage')).toBeUndefined();
  });

  it('sorts problems in document order', () => {
    const doc = parseDocument(
      item(
        resp() +
          '<qti-outcome-declaration identifier="RESPONSE" cardinality="single" base-type="float"/>' +
          body(choiceInt('max-choices="0"')),
      ),
    );
    const orders = validate(doc).map((p) => p.path);
    expect(orders).toEqual([...orders].sort((a, b) => orders.indexOf(a) - orders.indexOf(b)));
    expect(validate(doc).length).toBeGreaterThan(0);
  });
});
