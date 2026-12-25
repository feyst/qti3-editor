/**
 * What the XSD rejects and the check in the app once let through (ADR 0015, supplement of
 * 2026-12-25; measured by packages/conformance/src/xsd-parity.test.ts).
 */
import { describe, expect, it } from 'vitest';
import { checkSerializable, parseItem } from '../../src';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const found = (body: string, extra = ''): string[] =>
  checkSerializable(
    parseItem(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en">${extra}<qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
    ),
  ).map((p) => p.messageKey.replace('validation.XSD.', ''));
describe('[asi-3.0.1:qti-item-body] lexical types of attributes', () => {
  it('xs:anyURI: a percent sign starts two hex digits', () => {
    expect(found('<p><img src="a%% 1.png" alt="a"/></p>')).toEqual(['invalid-uri']);
    expect(found('<p><img src="a%20b.png" alt="a"/></p>')).toEqual([]);
  });

  // The expected answers are those of libxml2 against the ASI XSD.
  it.each([
    '100%',
    'a[1].png',
    'a?b[1]',
    '1a:b',
    'a b:c',
    ':a',
    'http://host:80x/',
    'a#b#c',
    '//h:/',
  ])('xs:anyURI: not %s', (uri) => {
    expect(found(`<p><img src="${uri}" alt="a"/></p>`)).toEqual(['invalid-uri']);
  });
  it.each([
    'a b.png',
    'é.png',
    'a#[',
    './1a:b',
    'http://[::1]/x',
    '//[::1]:8/x',
    'a{b}|c',
    '',
    'mailto:x@y',
  ])('xs:anyURI: %s', (uri) => {
    expect(found(`<p><img src="${uri}" alt="a"/></p>`)).toEqual([]);
  });

  it('a pattern written with XSD classes: the media type of an object', () => {
    expect(found('<p><object data="a.bin" type="%% 1"/></p>')).toEqual(['invalid-pattern']);
    expect(found('<p><object data="a.svg" type="image/svg+xml"/></p>')).toEqual([]);
  });

  it('a list of an enumeration: rubric block view', () => {
    const rubric = (view: string) =>
      found(
        `<qti-rubric-block view="${view}" use="instructions"><qti-content-body><p>x</p></qti-content-body></qti-rubric-block>`,
      );
    expect(rubric('candidate nobody')).toEqual(['invalid-enum-value']);
    expect(rubric('candidate scorer')).toEqual([]);
  });

  it('a union: the support of a card', () => {
    const card = (support: string) =>
      checkSerializable(
        parseItem(
          `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p data-catalog-idref="c">x</p></qti-item-body><qti-catalog-info><qti-catalog id="c"><qti-card support="${support}"><qti-html-content>y</qti-html-content></qti-card></qti-catalog></qti-catalog-info></qti-assessment-item>`,
        ),
      ).map((p) => p.messageKey.replace('validation.XSD.', ''));
    expect(card('%% 1')).toContain('invalid-enum-value');
    expect(card('keyword-translation')).not.toContain('invalid-enum-value');
    expect(card('ext:my-own')).not.toContain('invalid-enum-value');
  });
});

// Spec review of 2026-12-25: each answer is that of libxml2 and Xerces (JDK) against the ASI XSD.
describe('[asi-3.0.1:qti-item-body] lexical types of attributes: whitespace and xs:language', () => {
  it('keeps the spaces around a value of a type on xs:string (whiteSpace preserve)', () => {
    expect(found('<p><img src="a.png" alt="a" width=" 10"/></p>')).toEqual(['invalid-pattern']);
    expect(found('<p dir="ltr ">x</p>')).toEqual(['invalid-enum-value']);
    expect(found('<p><img src="a.png" alt="a" width="10"/></p>')).toEqual([]);
  });

  it('collapses the spaces of a union member that collapses (xs:integer, xs:language)', () => {
    const figures = (f: string) =>
      checkSerializable(
        parseItem(
          `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-response-declaration identifier="R" cardinality="single" base-type="float"/><qti-outcome-declaration identifier="S" cardinality="single" base-type="float"/><qti-item-body><p>x</p></qti-item-body><qti-response-processing><qti-set-outcome-value identifier="S"><qti-round-to rounding-mode="decimalPlaces" figures="${f}"><qti-variable identifier="R"/></qti-round-to></qti-set-outcome-value></qti-response-processing></qti-assessment-item>`,
        ),
      ).map((p) => p.messageKey.replace('validation.XSD.', ''));
    expect(figures(' 2')).toEqual([]);
    // The pattern of VariableStringDType: XML 1.0 name characters, not every number.
    expect(figures('a\u00b7b')).toEqual([]);
    expect(figures('\u3007a')).toEqual([]);
    expect(figures('x\u00b2')).toEqual(['invalid-enum-value']);
    expect(found('<p xml:lang=" en">x</p>')).toEqual([]);
  });

  it.each(['en_GB', 'en GB', 'abcdefghi', '1'])('xml:lang is a language tag: not %s', (lang) => {
    expect(found(`<p xml:lang="${lang}">x</p>`)).toEqual(['invalid-enum-value']);
  });
  it.each(['en', 'en-GB', 'x-klingon', ''])('xml:lang is a language tag: %s', (lang) => {
    expect(found(`<p xml:lang="${lang}">x</p>`)).toEqual([]);
  });

  it.each(['//a@b@c/', 'http://h:2147483648/'])('xs:anyURI: not %s', (uri) => {
    expect(found(`<p><img src="${uri}" alt="a"/></p>`)).toEqual(['invalid-uri']);
  });
  it('xs:anyURI: a port up to 2147483647', () => {
    expect(found('<p><img src="http://u:p@h:2147483647/a.png" alt="a"/></p>')).toEqual([]);
  });
});

describe('[asi-3.0.1:qti-upload-interaction] the items of a list attribute have their pattern', () => {
  const upload = (type: string): string[] =>
    found(`<qti-upload-interaction response-identifier="RESPONSE" type="${type}"/>`);

  it.each(['pdf', 'application/pdf image', 'é/pdf', 'a/b;q=1'])('not a media type: %s', (type) => {
    expect(upload(type)).toEqual(['invalid-pattern']);
  });
  it.each(['application/pdf', 'application/pdf  image/svg+xml'])('media types: %s', (type) => {
    expect(upload(type)).toEqual([]);
  });
});

// An extension adds its wildcard to that of its base (XML Schema Part 1, §3.4.2).
describe('[asi-3.0.1:qti-custom-interaction] unknown attributes follow both wildcards', () => {
  it('takes a data attribute: the base type admits any namespace', () => {
    expect(
      found('<qti-custom-interaction response-identifier="RESPONSE" data-x="1"/>', ''),
    ).not.toContain('unknown-attribute');
  });
});
