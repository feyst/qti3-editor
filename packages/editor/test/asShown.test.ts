// What the round-trip comparisons may overlook: the layout of the source, and nothing else.
import { parseXml } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { asShown, mergedFingerprint } from './helpers';

const shown = (body: string): string =>
  mergedFingerprint(asShown(parseXml(`<qti-item-body>${body}</qti-item-body>`).root));

describe('comparing a round trip without the layout of the source', () => {
  it('[asi-3.0.1:p] overlooks line breaks and indentation', () => {
    expect(shown('<p>\n  One\n  <em>two</em>\n</p>')).toBe(shown('<p>One <em>two</em></p>'));
  });

  it.each([
    ['[asi-3.0.1:pre] layout of pre', '<pre>a\n  b</pre>', '<pre>a b</pre>'],
    [
      '[asi-3.0.1:p] xml:space',
      '<p xml:space="preserve">a  b</p>',
      '<p xml:space="preserve">a b</p>',
    ],
    ['[asi-3.0.1:p] a no-break space', '<p>a\u00a0b</p>', '<p>a b</p>'],
    ['[asi-3.0.1:p] a space before an inline element', '<p>a <em>b</em></p>', '<p>a<em>b</em></p>'],
    ['[asi-3.0.1:p] a space after an inline element', '<p><em>a</em> b</p>', '<p><em>a</em>b</p>'],
    [
      '[asi-3.0.1:img] a space before a picture',
      '<p>a <img src="x" alt=""/></p>',
      '<p>a<img src="x" alt=""/></p>',
    ],
    ['[asi-3.0.1:p] a word that moved', '<p>a b</p><p>c</p>', '<p>a</p><p>b c</p>'],
  ])('sees %s', (_name, before, after) => {
    expect(shown(before)).not.toBe(shown(after));
  });
});
