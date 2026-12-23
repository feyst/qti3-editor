import { allowsChild } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';

// The refusal of Collapsible text names the places the standard allows (ASI 3.0.1 XSD: DetailsDType in
// the content of div, li, td, th, blockquote, figure, caption, qti-prompt, qti-simple-choice). The editor
// asks `allowsChild`, which comes from the XSD, so the text and the XSD cannot drift apart unseen.
describe('[info§5.42] Collapsible text and the places of the standard', () => {
  it.each(['div', 'li', 'td', 'th', 'dd', 'blockquote', 'figure', 'figcaption', 'caption'])(
    '<%s> takes details',
    (parent) => {
      expect(allowsChild(parent, 'details')).toBe(true);
    },
  );
  it.each(['qti-prompt', 'qti-simple-choice'])(
    '<%s> takes details (a field of the question)',
    (p) => {
      expect(allowsChild(p, 'details')).toBe(true);
    },
  );
  it.each(['h1', 'p', 'span', 'table', 'qti-item-body'])(
    '<%s> takes no details itself',
    (parent) => {
      expect(allowsChild(parent, 'details')).toBe(false);
    },
  );
  it('the item body takes a div that can hold the details', () => {
    expect(allowsChild('qti-item-body', 'div')).toBe(true);
  });
});
