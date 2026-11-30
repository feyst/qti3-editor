import { describe, expect, it } from 'vitest';
import { prettyXml } from './prettyXml';

describe('prettyXml (XML view only)', () => {
  it('indents elements that hold elements and leaves mixed content as written', () => {
    const out = prettyXml(
      '<?xml version="1.0" encoding="UTF-8"?><a xmlns="urn:x"><b><c>t</c><c/></b><p>one <i>two</i> three</p></a>',
    );
    expect(out).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<a xmlns="urn:x">',
        '  <b>',
        '    <c>t</c>',
        '    <c/>',
        '  </b>',
        '  <p>one <i>two</i> three</p>',
        '</a>',
        '',
      ].join('\n'),
    );
  });

  it('returns invalid XML unchanged', () => {
    expect(prettyXml('<a>')).toBe('<a>');
  });
});
