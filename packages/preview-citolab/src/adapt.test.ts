import { describe, expect, it } from 'vitest';
import { adaptForPlayer } from './adapt';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';

const item = (declarations: string, condition: string): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false">
  ${declarations}
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><p>Type: <qti-text-entry-interaction response-identifier="RESPONSE"/></p></qti-item-body>
  <qti-response-processing><qti-response-condition><qti-response-if>${condition}
    <qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value>
  </qti-response-if></qti-response-condition></qti-response-processing>
</qti-assessment-item>`;

const LEVEL = `<qti-context-declaration identifier="LEVEL" cardinality="single" base-type="identifier">
    <qti-default-value><qti-value>basic</qti-value></qti-default-value>
  </qti-context-declaration>`;
const MATCH_LEVEL = `<qti-match><qti-variable identifier="LEVEL"/><qti-base-value base-type="identifier">advanced</qti-base-value></qti-match>`;

const parse = (xml: string): XMLDocument => new DOMParser().parseFromString(xml, 'application/xml');
const named = (doc: XMLDocument, name: string): Element[] =>
  Array.from(doc.getElementsByTagName('*')).filter((el) => el.localName === name);
const declaration = (doc: XMLDocument, identifier: string): Element | undefined =>
  named(doc, 'qti-outcome-declaration').find((d) => d.getAttribute('identifier') === identifier);
const defaults = (el: Element | undefined): string[] =>
  el
    ? Array.from(el.getElementsByTagName('*'))
        .filter((v) => v.localName === 'qti-value')
        .map((v) => v.textContent)
    : [];

describe('adaptForPlayer', () => {
  it('turns a context declaration into an outcome with its own default when nothing is given', () => {
    const doc = parse(item(LEVEL, MATCH_LEVEL));
    const changes = adaptForPlayer(doc);
    expect(named(doc, 'qti-context-declaration')).toHaveLength(0);
    const decl = declaration(doc, 'LEVEL');
    expect(decl?.getAttribute('base-type')).toBe('identifier');
    expect(decl?.getAttribute('cardinality')).toBe('single');
    expect(decl?.namespaceURI).toBe(NS);
    expect(defaults(decl)).toEqual(['basic']);
    expect(changes).toEqual([
      {
        kind: 'context-variable',
        identifier: 'LEVEL',
        value: ['basic'],
        playerIdentifier: 'LEVEL',
      },
    ]);
  });

  it('uses the value from outside instead of the default', () => {
    const doc = parse(item(LEVEL, MATCH_LEVEL));
    const changes = adaptForPlayer(doc, { LEVEL: 'advanced' });
    expect(defaults(declaration(doc, 'LEVEL'))).toEqual(['advanced']);
    expect(changes[0]?.value).toEqual(['advanced']);
  });

  it('a value from outside that is empty leaves the variable without a value', () => {
    const doc = parse(item(LEVEL, MATCH_LEVEL));
    const changes = adaptForPlayer(doc, { LEVEL: null });
    expect(defaults(declaration(doc, 'LEVEL'))).toEqual([]);
    expect(changes[0]?.value).toEqual([]);
  });

  it('keeps every value of a container', () => {
    const tags = `<qti-context-declaration identifier="TAGS" cardinality="multiple" base-type="identifier"/>`;
    const doc = parse(item(tags, MATCH_LEVEL.replace('LEVEL', 'TAGS')));
    adaptForPlayer(doc, { TAGS: ['a', 'b'] });
    expect(declaration(doc, 'TAGS')?.getAttribute('cardinality')).toBe('multiple');
    expect(defaults(declaration(doc, 'TAGS'))).toEqual(['a', 'b']);
  });

  it('gives a field of QTI_CONTEXT a variable of its own, once', () => {
    const field = `<qti-field-value field-identifier="candidateIdentifier"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>`;
    const doc = parse(
      item(
        '',
        `<qti-and><qti-is-null>${field}</qti-is-null><qti-is-null>${field}</qti-is-null></qti-and>`,
      ),
    );
    const changes = adaptForPlayer(doc, { 'QTI_CONTEXT.candidateIdentifier': 'c-17' });
    expect(named(doc, 'qti-field-value')).toHaveLength(0);
    expect(changes).toEqual([
      {
        kind: 'context-field',
        identifier: 'QTI_CONTEXT.candidateIdentifier',
        value: ['c-17'],
        playerIdentifier: 'QTI_CONTEXT_candidateIdentifier',
      },
    ]);
    expect(defaults(declaration(doc, 'QTI_CONTEXT_candidateIdentifier'))).toEqual(['c-17']);
    const refs = named(doc, 'qti-variable').map((v) => v.getAttribute('identifier'));
    expect(refs).toEqual(['QTI_CONTEXT_candidateIdentifier', 'QTI_CONTEXT_candidateIdentifier']);
  });

  it('declares a variable that names nothing, without a value', () => {
    const doc = parse(item('', MATCH_LEVEL.replace('LEVEL', 'NOPE')));
    const changes = adaptForPlayer(doc);
    expect(changes).toEqual([
      { kind: 'undeclared-variable', identifier: 'NOPE', value: [], playerIdentifier: 'NOPE' },
    ]);
    expect(defaults(declaration(doc, 'NOPE'))).toEqual([]);
    // The new declaration stands with the others, before the body.
    const order = Array.from(doc.documentElement.children).map((c) => c.localName);
    expect(order.indexOf('qti-outcome-declaration')).toBeLessThan(order.indexOf('qti-item-body'));
    expect(order.lastIndexOf('qti-outcome-declaration')).toBeLessThan(
      order.indexOf('qti-item-body'),
    );
  });

  it('leaves an item without such references alone', () => {
    const xml = item('', `<qti-is-null><qti-variable identifier="RESPONSE"/></qti-is-null>`);
    const doc = parse(xml);
    expect(adaptForPlayer(doc)).toEqual([]);
    expect(new XMLSerializer().serializeToString(doc)).toBe(
      new XMLSerializer().serializeToString(parse(xml)),
    );
  });

  it('built-in variables are not taken for undeclared ones', () => {
    const doc = parse(
      item(
        '',
        `<qti-gt><qti-variable identifier="numAttempts"/><qti-base-value base-type="integer">1</qti-base-value></qti-gt>`,
      ),
    );
    expect(adaptForPlayer(doc)).toEqual([]);
  });
});
