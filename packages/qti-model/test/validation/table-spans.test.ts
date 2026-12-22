import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import { validate } from '../../src/validation';
import { body, item } from './builders';

const run = (inner: string) =>
  validate(parseDocument(item(body(`<table>${inner}<tbody><tr><td>x</td></tr></tbody></table>`))), {
    only: ['TABLE-01'],
  });

describe('TABLE-01 spans (ADR 0066)', () => {
  for (const tag of ['td', 'th'] as const)
    for (const attribute of ['colspan', 'rowspan'] as const)
      for (const [value, reported] of [
        ['0', true],
        ['-1', true],
        ['1', false],
        ['13', false],
      ] as const)
        it(`[asi-3.0.1:td/@colspan | asi-3.0.1:td/@rowspan | asi-3.0.1:th/@colspan | asi-3.0.1:th/@rowspan] ${attribute}="${value}" on ${tag} ${reported ? 'is a warning' : 'is not reported'} (info§5.140.5, info§5.140.6, ADR 0066)`, () => {
          const problems = run(
            `<tbody><tr><${tag} ${attribute}="${value}">a</${tag}></tr></tbody>`,
          );
          if (!reported) {
            expect(problems).toEqual([]);
            return;
          }
          expect(problems).toHaveLength(1);
          const [problem] = problems;
          expect(problem?.messageKey).toBe('validation.TABLE-01.cell-span-not-positive');
          expect(problem?.severity).toBe('warning');
          expect(problem?.params['value']).toBe(Number(value));
          expect(problem?.params['unit']).toBe(attribute === 'colspan' ? 'columns' : 'rows');
          expect(problem?.params['one']).toBe(attribute === 'colspan' ? 'column' : 'row');
        });

  it('[info§5.31#Data_Col | info§5.32#Data_ColGroup] col span="0" stays an error', () => {
    const [problem] = run('<col span="0"/>');
    expect(problem?.messageKey).toBe('validation.TABLE-01.span-not-positive');
    expect(problem?.severity).toBe('error');
  });
});
