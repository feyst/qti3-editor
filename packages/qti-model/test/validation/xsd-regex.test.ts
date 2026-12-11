import { describe, expect, it } from 'vitest';
import { xsdRegexError } from '../../src/validation/xsd-regex';
import { isWellFormedLanguageTag } from '../../src/validation/rules/markup';

describe('XML Schema regular expression syntax (Appendix F)', () => {
  it.each([
    '',
    'a|b|',
    '()',
    '[a-z]+',
    '[-a]',
    '[a-]',
    '[^a]',
    '[a-z-[aeiou]]',
    '\\d{3}',
    '\\d{2,}',
    '\\p{Lu}\\P{Nd}\\p{IsGreek}',
    '\\i\\c*',
    '[\\d\\s.]',
    '^a$',
    '.*',
    'a{0}',
    '(a|b)+c?',
  ])('accepts %s', (p) => {
    expect(xsdRegexError(p)).toBeUndefined();
  });

  it.each([
    '[a-',
    '[]',
    '[z-a]',
    '(ab',
    'ab)',
    'a**',
    '*a',
    '+',
    'a{2,1}',
    'a{x}',
    '\\q',
    '\\',
    '\\p{Zz}',
    '\\p',
    'a]',
    '[a[b]]',
  ])('rejects %s', (p) => {
    expect(xsdRegexError(p)).toBeTypeOf('string');
  });
});

describe('language tags (RFC 5646 §2.1 syntax)', () => {
  it.each([
    'nl',
    'en-GB',
    'zh-Hant-TW',
    'es-419',
    'de-DE-1996',
    'x-private',
    'i-klingon',
    'en-a-bbb-x-a',
    'sl-rozaj-biske',
  ])('accepts %s', (t) => {
    expect(isWellFormedLanguageTag(t)).toBe(true);
  });
  it.each(['en_US', 'abcdefgh-x', 'e', 'en-', 'toolonglanguagename', 'en-GB-', '123', 'nl--BE'])(
    'rejects %s',
    (t) => {
      expect(isWellFormedLanguageTag(t)).toBe(false);
    },
  );
});
