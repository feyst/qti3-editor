// @vitest-environment jsdom
// White space from the source file is not a line break on the sheet: in ordinary text it collapses
// as in HTML (a player shows the item body as HTML), in `pre` every character stays.
import { setValue } from '../src/view/interactions/dom';
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { itemToDoc } from '../src/page/mapping';
import { writeItem } from '../src/view/itemBridge';
import { validateXsd } from './helpers';

const item = (body: string) =>
  parseItem(
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="w" title="W" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  );

/** The text of every text block as the page holds it; a line break of `br` is `|`. */
function blocks(body: string): string[] {
  const out: string[] = [];
  itemToDoc(item(body))?.descendants((n) => {
    if (!n.isTextblock) return true;
    out.push(
      n.textBetween(0, n.content.size, '', (leaf) => (leaf.type.name === 'hard_break' ? '|' : '*')),
    );
    return false;
  });
  return out;
}

describe('white space in imported text', () => {
  it('[asi-3.0.1:p] line breaks and indentation of the source are one space, across marks too', () => {
    expect(
      blocks(
        '\n    <p>Much to the dismay of fans, the census classified people who\n\t\tidentified themselves as <i>Jedi Knights</i> as having no religion. In fact, the\n\t\t<i>Jedi </i>\n\t\taccounted for more than 4%!</p>\n  ',
      ),
    ).toEqual([
      'Much to the dismay of fans, the census classified people who identified themselves as Jedi Knights as having no religion. In fact, the Jedi accounted for more than 4%!',
    ]);
  });

  it('[asi-3.0.1:p] nothing at the start or end of a block, also in a table cell and a list', () => {
    expect(
      blocks(
        '<p>\n  One\n</p><ul><li>\n  Two\n</li></ul><table><tbody><tr><td>\n  Three\n </td></tr></tbody></table><div>\n  Four\n</div>',
      ),
    ).toEqual(['One', 'Two', 'Three', 'Four']);
  });

  it('[asi-3.0.1:br] no space around a br; a no-break space stays', () => {
    expect(blocks('<p>a\n <br/>\n b\u00a0\u00a0c\u00a0</p>')).toEqual(['a|b\u00a0\u00a0c\u00a0']);
    expect(blocks('<p><span>x </span><strong>\n y</strong></p>')).toEqual(['x y']);
    // A space typed after a break, without layout, stays.
    expect(blocks('<p>a<br/> b</p>')).toEqual(['a| b']);
  });

  it('[asi-3.0.1:p] spaces without a line break or tab stay, so typed text is the same after opening', () => {
    expect(blocks('<p> two  spaces <em>and </em> one at the end </p>')).toEqual([
      ' two  spaces and  one at the end ',
    ]);
  });

  it('[asi-3.0.1:pre] pre and xml:space="preserve" keep every character', () => {
    expect(blocks('<pre>  a\n    b  </pre>')).toEqual(['  a\n    b  ']);
    expect(blocks('<p xml:space="preserve">  a\n  b  </p>')).toEqual(['  a\n  b  ']);
  });

  it('[asi-3.0.1:p] the written text is the collapsed text, XSD-valid', async () => {
    const source = item('<p>\n  One\n  <em>two</em>\n  three\n</p>');
    const doc = itemToDoc(source);
    if (!doc) throw new Error('no body');
    const xml = serializeItem(writeItem(source, doc));
    expect(xml).toContain('<p>One <em>two</em> three</p>');
    expect((await validateXsd({ x: xml }))['x']?.valid).toBe(true);
  });
});

describe('source white space in a field of one line', () => {
  it('[asi-3.0.1:qti-prompt] shows a prompt without the line breaks and indentation of the source', () => {
    const input = document.createElement('input');
    setValue(input, '\n\t\tWhat percentage\n\t\t\t\tsaid  so?\n\t');
    expect(input.value).toBe('What percentage said  so?');
  });
});
