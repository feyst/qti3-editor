import { describe, expect, it } from 'vitest';
import {
  attributesOf,
  checkAttributeValue,
  elementNames,
  isDataAttributeName,
  type SharedAttribute,
  sharedAttributesOf,
} from '../src';

const names = (el: string): string[] => sharedAttributesOf(el).map((a) => a.name);
const nonAria = (el: string): string[] => names(el).filter((n) => !n.startsWith('aria-'));
const ariaCount = (el: string): number => names(el).filter((n) => n.startsWith('aria-')).length;

describe('shared attributes per element (info§5.2#Data_ARIABase, XSD base types)', () => {
  it('[info§5.2] text blocks and inline elements: id, class, label, language, role, 46 aria-*, catalog, tts, ssml, xml:base', () => {
    for (const el of ['p', 'span', 'em', 'a', 'div', 'td', 'th', 'blockquote']) {
      const a = attributesOf(el);
      expect(a, el).toBeDefined();
      expect(nonAria(el), el).toEqual(
        expect.arrayContaining([
          'id',
          'class',
          'label',
          'lang',
          'xml:lang',
          'dir',
          'role',
          'data-catalog-idref',
          'data-qti-suppress-tts',
        ]),
      );
      expect(ariaCount(el), el).toBe(46);
      expect(a?.dataAttributes, el).toBe(true);
      expect(a?.keyshortcuts, el).toBe('aria-keyshortcuts');
    }
    expect(nonAria('span')).toContain('data-ssml');
  });

  it('[info§5.2] li, audio, video, caption: the same set without data-ssml', () => {
    for (const el of ['li', 'audio', 'video', 'caption', 'figure']) {
      expect(names(el), el).toEqual(
        expect.arrayContaining(['id', 'class', 'role', 'aria-label', 'data-catalog-idref']),
      );
      expect(names(el), el).not.toContain('data-ssml');
      expect(ariaCount(el), el).toBe(46);
    }
  });

  it('[info§5.2] interactions: the same set plus xml:base, no data-ssml; their own attributes are not shared', () => {
    const interactions = elementNames().filter((n) => n.endsWith('-interaction'));
    expect(interactions.length).toBeGreaterThan(15);
    for (const el of interactions) {
      expect(names(el), el).toEqual(
        expect.arrayContaining(['id', 'class', 'label', 'dir', 'role', 'aria-describedby']),
      );
      expect(names(el), el).not.toContain('response-identifier');
      expect(names(el), el).not.toContain('max-choices');
    }
    expect(names('qti-choice-interaction')).toContain('xml:base');
    expect(attributesOf('qti-choice-interaction')?.all.map((a) => a.name)).toEqual(
      expect.arrayContaining(['response-identifier', 'max-choices']),
    );
  });

  it('[ADR 0011] empty elements have the typo aria-keyshorts: listed, never offered; shortcut goes to data-qti-aria-keyshortcuts', () => {
    for (const el of ['img', 'br', 'hr', 'qti-text-entry-interaction', 'qti-gap', 'source']) {
      const a = attributesOf(el);
      expect(a?.emptyAriaVariant, el).toBe(true);
      expect(a?.keyshortcuts, el).toBe('data-qti-aria-keyshortcuts');
      const typo = a?.shared.find((s) => s.name === 'aria-keyshorts');
      expect(typo?.offered, el).toBe(false);
      expect(
        a?.shared.some((s) => s.name === 'aria-keyshortcuts'),
        el,
      ).toBe(false);
      expect(ariaCount(el) - 1, el).toBe(45);
    }
  });

  it('elements without shared attributes say so; unknown names give nothing', () => {
    expect(sharedAttributesOf('qti-sum')).toEqual([]);
    expect(attributesOf('qti-sum')?.dataAttributes).toBe(false);
    expect(attributesOf('qti-item-body')?.shared.map((a) => a.name)).toEqual([
      'id',
      'class',
      'label',
      'xml:lang',
      'dir',
      'data-catalog-idref',
    ]);
    expect(attributesOf('nope')).toBeUndefined();
    expect(sharedAttributesOf('nope')).toEqual([]);
  });

  it('groups come in order and carry the XSD kinds, values and limits', () => {
    const a = sharedAttributesOf('p');
    const groups = a.map((x) => x.group);
    expect(groups).toEqual(
      [...groups].sort(
        (x, y) =>
          ['identity', 'language', 'aria', 'accessibility', 'base'].indexOf(x) -
          ['identity', 'language', 'aria', 'accessibility', 'base'].indexOf(y),
      ),
    );
    const by = (n: string) => a.find((x) => x.name === n);
    expect(by('dir')).toMatchObject({ kind: 'enum', values: ['ltr', 'rtl', 'auto'] });
    expect(by('data-qti-suppress-tts')?.values).toEqual([
      'computer-read-aloud',
      'screen-reader',
      'all',
    ]);
    expect(by('aria-level')).toMatchObject({ kind: 'integer', min: 1 });
    expect(by('aria-live')?.values).toEqual(['off', 'polite', 'assertive']);
    expect(by('aria-relevant')).toMatchObject({ kind: 'list', itemKind: 'enum' });
    expect(by('aria-relevant')?.itemValues).toContain('removals');
    expect(by('id')).toMatchObject({ kind: 'identifier', integrity: 'id' });
    expect(by('aria-labelledby')?.integrity).toBe('idrefs');
  });
});

describe('checkAttributeValue and isDataAttributeName', () => {
  const info = (el: string, n: string): SharedAttribute => {
    const found = sharedAttributesOf(el).find((a) => a.name === n);
    if (!found) throw new Error(`${el} has no shared attribute ${n}`);
    return found;
  };
  it('[asi-3.0.1] enum, boolean, integer limits, list tokens, identifier', () => {
    expect(checkAttributeValue(info('p', 'dir'), 'rtl')).toBeUndefined();
    expect(checkAttributeValue(info('p', 'dir'), 'sideways')).toBe('invalid-enum-value');
    expect(checkAttributeValue(info('p', 'aria-hidden'), 'true')).toBeUndefined();
    expect(checkAttributeValue(info('p', 'aria-hidden'), 'yes')).toBe('invalid-boolean');
    expect(checkAttributeValue(info('p', 'aria-level'), '2')).toBeUndefined();
    expect(checkAttributeValue(info('p', 'aria-level'), '0')).toBe('out-of-range');
    expect(checkAttributeValue(info('p', 'aria-level'), 'x')).toBe('invalid-integer');
    expect(checkAttributeValue(info('p', 'aria-relevant'), 'additions text')).toBeUndefined();
    expect(checkAttributeValue(info('p', 'aria-relevant'), 'sparkles')).toBe('invalid-enum-value');
    expect(checkAttributeValue(info('p', 'id'), 'a1')).toBeUndefined();
    expect(checkAttributeValue(info('p', 'id'), '1a')).toBe('invalid-identifier');
  });

  it('[asi-3.0.1:p/@aria-details | asi-3.0.1:p/@aria-controls] aria-details, -errormessage, -activedescendant take one id; -controls, -describedby, -flowto, -labelledby, -owns a list of ids', () => {
    for (const n of ['aria-details', 'aria-errormessage', 'aria-activedescendant']) {
      expect(checkAttributeValue(info('p', n), 'a1'), n).toBeUndefined();
      expect(checkAttributeValue(info('p', n), 'a b'), n).toBe('invalid-identifier');
      expect(checkAttributeValue(info('p', n), '3'), n).toBe('invalid-identifier');
    }
    for (const n of [
      'aria-controls',
      'aria-describedby',
      'aria-flowto',
      'aria-labelledby',
      'aria-owns',
    ]) {
      expect(checkAttributeValue(info('p', n), 'a1'), n).toBeUndefined();
      expect(checkAttributeValue(info('p', n), 'a1  b2'), n).toBeUndefined();
      expect(checkAttributeValue(info('p', n), 'a1 3'), n).toBe('invalid-identifier');
      expect(checkAttributeValue(info('p', n), '3'), n).toBe('invalid-identifier');
    }
  });

  it('[EXT-01] custom data attributes: data- plus lower case', () => {
    expect(isDataAttributeName('data-my-flag')).toBe(true);
    expect(isDataAttributeName('data-Flag')).toBe(false);
    expect(isDataAttributeName('flag')).toBe(false);
    expect(isDataAttributeName('data-')).toBe(false);
  });
});
