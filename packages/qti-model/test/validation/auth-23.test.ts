import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import { validate } from '../../src/validation';
import { body, item } from './builders';

const run = (table: string) => validate(parseDocument(item(body(table))), { only: ['AUTH-23'] });
const count = (table: string): number => run(table).length;
const row = (cells: string): string => `<tr>${cells}</tr>`;
const MATH = '<math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi></math>';

describe('AUTH-23 empty header cell (editor policy, axe empty-table-header)', () => {
  it('[asi-3.0.1:th] reports an empty th, one with only spaces, and one with a picture with alt=""', () => {
    expect(count(`<table><tbody>${row('<th></th><td>a</td>')}</tbody></table>`)).toBe(1);
    expect(count(`<table><tbody>${row('<th>  </th><td>a</td>')}</tbody></table>`)).toBe(1);
    expect(
      count(`<table><tbody>${row('<th><img src="a.png" alt=""/></th><td>a</td>')}</tbody></table>`),
    ).toBe(1);
  });

  it('[asi-3.0.1:th] a th with text, a picture with alt, a formula or an aria name is fine', () => {
    for (const th of [
      '<th>Name</th>',
      '<th><img src="a.png" alt="Moon"/></th>',
      `<th>${MATH}</th>`,
      '<th aria-label="Name"></th>',
      '<th aria-labelledby="x"></th>',
    ])
      expect(count(`<table><tbody>${row(`${th}<td>a</td>`)}</tbody></table>`), th).toBe(0);
  });

  it('[asi-3.0.1:th] the top-left cell is allowed to be empty with column and row headers', () => {
    const grid = `<table><thead>${row('<th></th><th>A</th><th>B</th>')}</thead><tbody>${row('<th>1</th><td>x</td><td>y</td>')}</tbody></table>`;
    expect(count(grid)).toBe(0);
    const noThead = `<table><tbody>${row('<th></th><th>A</th>')}${row('<th>1</th><td>x</td>')}</tbody></table>`;
    expect(count(noThead)).toBe(0);
  });

  it('[asi-3.0.1:th] deviation: the top-left cell empty with column headers only is reported', () => {
    const grid = `<table><thead>${row('<th></th><th>A</th>')}</thead><tbody>${row('<td>x</td><td>y</td>')}</tbody></table>`;
    expect(count(grid)).toBe(1);
  });

  it('[asi-3.0.1:th] an empty cell elsewhere is reported, and every table counts on its own', () => {
    const inner = `<table><tbody>${row('<th></th><td>i</td>')}</tbody></table>`;
    const outer =
      `<table><thead>${row('<th></th><th>A</th>')}</thead><tbody>${row('<th>1</th><td>${inner}</td>')}</tbody></table>`.replace(
        '${inner}',
        inner,
      );
    const problems = run(outer);
    expect(problems).toHaveLength(1);
    expect(problems[0]?.messageKey).toBe('validation.AUTH-23.empty-header-cell');
    expect(problems[0]?.severity).toBe('warning');
  });
});
