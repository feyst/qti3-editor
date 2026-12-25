import { describe, expect, it } from 'vitest';
import { formatMessage, validationMessagesEn } from '../../src/validation';

// What a report says to a teacher (walkthroughs 19 and 24 Dec, audit of the rules 24 Dec).

describe('placeholders of a message', () => {
  it('are filled in when their name has a hyphen', () => {
    const left = Object.entries(validationMessagesEn).flatMap(([messageKey, text]) => {
      const names = [...text.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1] ?? '');
      const params = Object.fromEntries(names.map((n) => [n, 'x']));
      return /\{[^{}]+\}/.test(formatMessage({ messageKey, params })) ? [messageKey] : [];
    });
    expect(left).toEqual([]);
  });
});

describe('words of XML and of the packing list file', () => {
  it.each([
    /data-ssml/,
    /xpointer/i,
    /parse="/,
    /\bbdo\b/,
    /\baria-/,
    /srclang/,
    /needs a src/,
    /organizations element/,
    /metadata (title|identifier)/i,
    /general\/language/,
    /resource (href|type)\b/,
  ])('no message says %s', (word) => {
    const found = Object.entries(validationMessagesEn)
      .filter(([, text]) => word.test(text.replace(/\{[^{}]+\}/g, '')))
      .map(([key, text]) => `${key}: ${text}`);
    expect(found).toEqual([]);
  });
});
