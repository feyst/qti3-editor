import { describe, expect, it } from 'vitest';
import { descendants, expressionType, parseDocument } from '../../src';
import { bv, item, outc, resp, rp, setOut, v } from './builders';

// info§2.11: every expression has a base type and a cardinality; a formula editor asks for them
// without a rule context.
describe('expressionType', () => {
  const doc = parseDocument(
    item(
      resp('RESPONSE', 'multiple', 'identifier') +
        outc('SCORE', 'float') +
        rp(
          setOut('SCORE', `<qti-sum>${v('SCORE')}${bv('integer', '1')}</qti-sum>`) +
            setOut('SCORE', `<qti-is-null>${v('NOPE')}</qti-is-null>`),
        ),
    ),
  );
  const exprs = descendants(doc.root);
  const find = (name: string, index = 0) => {
    const el = exprs.filter((e) => e.name === name)[index];
    if (!el) throw new Error(name);
    return el;
  };

  it('[info§2.11.1 | info§2.11.3] gives the type of a declared variable and of an operator over it', () => {
    expect(expressionType(doc.root, find('qti-variable', 0))).toEqual({
      base: 'float',
      card: 'single',
    });
    expect(expressionType(doc.root, find('qti-sum'))).toEqual({ base: 'float', card: 'single' });
    expect(expressionType(doc.root, find('qti-is-null'))).toEqual({
      base: 'boolean',
      card: 'single',
    });
  });

  it('[info§2.11.1] leaves out what is unknown: an undeclared variable has no type', () => {
    const undeclared = find('qti-variable', 1);
    expect(undeclared.attributes['identifier']).toBe('NOPE');
    expect(expressionType(doc.root, undeclared)).toEqual({});
  });
});
