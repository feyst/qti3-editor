import { describe, expect, it } from 'vitest';
import { coveredByHost, keepsXml, type HostRows } from './covered';

const host = (over: Partial<HostRows>): HostRows => ({
  type: 'paragraph',
  hasLanguage: true,
  textKind: false,
  ownAccessibility: false,
  keepsXml: false,
  holdsText: true,
  ...over,
});

describe('coveredByHost: what other rows of Properties already set', () => {
  it('a text block: id, label, dir, lang, class, role and aria are covered; data-ssml and xml:base are not', () => {
    const c = coveredByHost(host({}));
    for (const n of ['id', 'label', 'dir', 'lang', 'class', 'role', 'aria-label', 'aria-live'])
      expect(c(n), n).toBe(true);
    expect(c('data-ssml')).toBe(false);
    expect(c('xml:base')).toBe(false);
  });

  it('a rule, a picture or a container: the catalog reference has no other row, for text it has', () => {
    expect(coveredByHost(host({}))('data-catalog-idref')).toBe(true);
    const c = coveredByHost(host({ type: 'horizontal_rule', holdsText: false }));
    expect(c('data-catalog-idref')).toBe(false);
    expect(c('data-qti-suppress-tts')).toBe(true);
  });

  it('a picture: class is covered by the section Look; lang is not covered (no Language row)', () => {
    const c = coveredByHost(host({ type: 'image', hasLanguage: false }));
    expect(c('class')).toBe(true);
    expect(c('lang')).toBe(false);
    expect(c('id')).toBe(true);
  });

  it('an object that keeps its XML (interaction, video): only role and ARIA are covered', () => {
    for (const type of ['interaction', 'interaction_inline', 'media']) {
      const c = coveredByHost(host({ type, hasLanguage: false, keepsXml: true }));
      for (const n of ['id', 'class', 'dir', 'data-qti-suppress-tts'])
        expect(c(n), `${type} ${n}`).toBe(false);
      // role and ARIA are rows of the section Screen reader of the tab Accessibility
      for (const n of ['role', 'aria-label']) expect(c(n), `${type} ${n}`).toBe(true);
    }
  });

  it('equation, drawn value, object and included file keep their XML but draw class in Look', () => {
    for (const type of ['math', 'printed_variable', 'opaque_inline', 'xinclude_block']) {
      const c = coveredByHost(host({ type, hasLanguage: false, keepsXml: true }));
      expect(c('class'), type).toBe(true);
      expect(c('id'), type).toBe(false);
    }
  });

  it('keepsXml reads the node attributes', () => {
    expect(keepsXml({ attrs: { xml: null } })).toBe(true);
    expect(keepsXml({ attrs: { xmlAttrs: {} } })).toBe(true);
    expect(keepsXml({ attrs: { id: null } })).toBe(false);
  });
});
