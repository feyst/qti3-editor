import { describe, expect, it } from 'vitest';
import { parseDocument } from '../../src';
import { validate } from '../../src/validation';
import { body, item } from './builders';

const run = (content: string) =>
  validate(parseDocument(item(body(content))), { only: ['AUTH-24'] });
const CHOICE =
  '<qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction>';

describe('AUTH-24 question inside a caption (editor policy; the XSD allows it, ADR 0068 point 3)', () => {
  it('[asi-3.0.1:figcaption | asi-3.0.1:caption] reports an interaction in a figcaption and in a table caption', () => {
    const fig = run(
      `<figure><img src="a.png" alt="a"/><figcaption>${CHOICE}</figcaption></figure>`,
    );
    expect(fig.map((p) => p.messageKey)).toEqual(['validation.AUTH-24.question-in-caption']);
    expect(fig[0]?.severity).toBe('warning');
    const table = run(
      `<table><caption>${CHOICE}</caption><tbody><tr><td>x</td></tr></tbody></table>`,
    );
    expect(table).toHaveLength(1);
  });

  it('[asi-3.0.1:figcaption] also finds it deeper inside the caption, one report per interaction', () => {
    expect(
      run(
        `<figure><img src="a.png" alt="a"/><figcaption><div><p>t</p>${CHOICE}${CHOICE}</div></figcaption></figure>`,
      ),
    ).toHaveLength(2);
  });

  it('[asi-3.0.1:figcaption] a caption with text, and an interaction in the text, are fine', () => {
    expect(
      run(`<figure><img src="a.png" alt="a"/><figcaption>Tide</figcaption></figure>${CHOICE}`),
    ).toEqual([]);
  });
});
