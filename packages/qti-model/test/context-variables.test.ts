import { describe, expect, it } from 'vitest';
import {
  childElements,
  parseDocument,
  parseItem,
  QTI_ASI_NAMESPACE,
  rp,
  serializeXml,
} from '../src';
import { validateXsd } from './helpers/validate';

/** Context variables and QTI_CONTEXT (info§2.2.2.1, §4.1.10, §4.4.7, §5.34, §5.106.6). */
const NS = QTI_ASI_NAMESPACE;
const str = (s: string): rp.Value => rp.single('string', s);

const FIELD = (name: string): string =>
  `<qti-field-value field-identifier="${name}"><qti-variable identifier="QTI_CONTEXT"/></qti-field-value>`;
const isString = (inner: string, text: string): string =>
  `<qti-match>${inner}<qti-base-value base-type="string">${text}</qti-base-value></qti-match>`;

const itemXml = (
  name: string,
  decl = '',
  rpBody = '',
): string => `<qti-assessment-item xmlns="${NS}" identifier="${name}" title="${name}" adaptive="false" time-dependent="false">
  ${decl}
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction></qti-item-body>
  <qti-response-processing>${rpBody}</qti-response-processing>
</qti-assessment-item>`;
const scoreIf = (cond: string): string =>
  `<qti-response-condition><qti-response-if>${cond}<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value></qti-response-if></qti-response-condition>`;

const score = (xml: string, variables?: Record<string, rp.Value>): rp.Value => {
  const s = rp.createItemSession(parseItem(xml).root, variables ? { variables } : {});
  return s.submit({ RESPONSE: rp.single('identifier', 'A') }).outcomes['SCORE'] ?? null;
};

describe('QTI_CONTEXT always resolves (info§2.2.2.1)', () => {
  it('has three string fields, empty when nobody set them', () => {
    expect(rp.qtiContextValue()).toEqual({
      cardinality: 'record',
      value: {
        testIdentifier: { baseType: 'string', value: '' },
        candidateIdentifier: { baseType: 'string', value: '' },
        environmentIdentifier: { baseType: 'string', value: '' },
      },
    });
  });
  it('a stand-alone item can read a field without error (empty, which counts as NULL)', () => {
    const xml = itemXml('i', '', scoreIf(`<qti-is-null>${FIELD('testIdentifier')}</qti-is-null>`));
    expect(score(xml)).toEqual(rp.float(1));
  });
  it('a record the engine supplies is completed with the missing built-in fields', () => {
    const xml = itemXml(
      'i',
      '',
      scoreIf(`<qti-is-null>${FIELD('candidateIdentifier')}</qti-is-null>`),
    );
    const partial = rp.record({ testIdentifier: { baseType: 'string', value: 'T-9' } });
    expect(score(xml, { QTI_CONTEXT: partial })).toEqual(rp.float(1));
    const byTest = itemXml('i', '', scoreIf(isString(FIELD('testIdentifier'), 'T-9')));
    expect(score(byTest, { QTI_CONTEXT: partial })).toEqual(rp.float(1));
  });
});

describe('the test binds QTI_CONTEXT for itself and its items', () => {
  const testOf = (extra: string, tail = ''): ReturnType<typeof parseDocument>['root'] =>
    parseDocument(
      `<qti-assessment-test xmlns="${NS}" identifier="T-7" title="t">${extra}
        <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
          <qti-assessment-section identifier="S" title="S" visible="true">
            <qti-assessment-item-ref identifier="q1" href="q1.xml"/>
          </qti-assessment-section>
        </qti-test-part>${tail}
      </qti-assessment-test>`,
    ).root;
  const items = (xml: string): Record<string, ReturnType<typeof parseItem>['root']> => ({
    'q1.xml': parseItem(xml).root,
  });

  it('an item can branch on the identifier of the test it is used in (info§2.2.2.1)', () => {
    const q1 = itemXml('q1', '', scoreIf(isString(FIELD('testIdentifier'), 'T-7')));
    const s = rp.createTestSession(testOf(''), { items: items(q1) });
    expect(s.submit({ RESPONSE: rp.single('identifier', 'A') }).attempt?.outcomes['SCORE']).toEqual(
      rp.float(1),
    );
  });
  it('candidateIdentifier and environmentIdentifier come from the options', () => {
    const q1 = itemXml(
      'q1',
      '',
      scoreIf(
        `<qti-and>${isString(FIELD('candidateIdentifier'), 'c-1')}${isString(FIELD('environmentIdentifier'), 'lab')}</qti-and>`,
      ),
    );
    const s = rp.createTestSession(testOf(''), {
      items: items(q1),
      context: { candidateIdentifier: 'c-1', environmentIdentifier: 'lab' },
    });
    expect(s.submit({ RESPONSE: rp.single('identifier', 'A') }).attempt?.outcomes['SCORE']).toEqual(
      rp.float(1),
    );
  });
  it('outcome processing of the test reads QTI_CONTEXT too', () => {
    const t = testOf(
      `<qti-outcome-declaration identifier="WHO" cardinality="single" base-type="string"/>`,
      `<qti-outcome-processing><qti-set-outcome-value identifier="WHO">${FIELD('candidateIdentifier')}</qti-set-outcome-value></qti-outcome-processing>`,
    );
    const s = rp.createTestSession(t, {
      items: items(itemXml('q1')),
      context: { candidateIdentifier: 'c-2' },
    });
    s.submit({ RESPONSE: rp.single('identifier', 'A') });
    expect(s.outcomes['WHO']).toEqual(str('c-2'));
  });
  it('a context variable declared by an item gets the value the engine binds, else its default', () => {
    const decl =
      '<qti-context-declaration identifier="MODE" cardinality="single" base-type="string"><qti-default-value><qti-value>practice</qti-value></qti-default-value></qti-context-declaration>';
    const q1 = itemXml('q1', decl, scoreIf(isString('<qti-variable identifier="MODE"/>', 'exam')));
    const bound = rp.createTestSession(testOf(''), {
      items: items(q1),
      context: { variables: { MODE: str('exam') } },
    });
    expect(
      bound.submit({ RESPONSE: rp.single('identifier', 'A') }).attempt?.outcomes['SCORE'],
    ).toEqual(rp.float(1));
    const unbound = rp.createTestSession(testOf(''), { items: items(q1) });
    expect(
      unbound.submit({ RESPONSE: rp.single('identifier', 'A') }).attempt?.outcomes['SCORE'],
    ).toEqual(rp.float(0));
  });
  it('a context variable declared by the test is read by its outcome processing and rules', () => {
    const t = testOf(
      `<qti-context-declaration identifier="MODE" cardinality="single" base-type="string"/>
       <qti-outcome-declaration identifier="M" cardinality="single" base-type="string"/>`,
      `<qti-outcome-processing><qti-set-outcome-value identifier="M"><qti-variable identifier="MODE"/></qti-set-outcome-value></qti-outcome-processing>`,
    );
    const s = rp.createTestSession(t, {
      items: items(itemXml('q1')),
      context: { variables: { MODE: str('exam') } },
    });
    s.submit({ RESPONSE: rp.single('identifier', 'A') });
    expect(s.outcomes['M']).toEqual(str('exam'));
  });
});

describe('editing context declarations (info§5.34)', () => {
  const item = parseItem(itemXml('i')).root;
  const test = parseDocument(
    `<qti-assessment-test xmlns="${NS}" identifier="t" title="t"><qti-outcome-declaration identifier="O" cardinality="single" base-type="float"/><qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="S" title="S" visible="true"><qti-assessment-item-ref identifier="q" href="q.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`,
  ).root;
  const names = (e: { children: ReadonlyArray<{ kind: string; name?: string }> }): string[] =>
    e.children.flatMap((c) => (c.kind === 'element' ? [c.name ?? ''] : []));

  it('adds a declaration as the first child of an item and of a test, and reads it back', () => {
    const entry = {
      identifier: 'MODE',
      cardinality: 'single',
      baseType: 'string',
      defaultValue: ['practice'],
    } as const;
    const i2 = rp.setContextDeclaration(item, entry);
    expect(names(i2)[0]).toBe('qti-context-declaration');
    expect(rp.readContextDeclarations(i2)).toEqual([entry]);
    const t2 = rp.setContextDeclaration(test, entry);
    expect(names(t2)[0]).toBe('qti-context-declaration');
    expect(names(t2)[1]).toBe('qti-outcome-declaration');
  });
  it('replaces in place, with a record needing no base type', () => {
    let t = rp.setContextDeclaration(test, {
      identifier: 'A',
      cardinality: 'single',
      baseType: 'string',
    });
    t = rp.setContextDeclaration(t, {
      identifier: 'B',
      cardinality: 'single',
      baseType: 'integer',
    });
    t = rp.setContextDeclaration(t, { identifier: 'A', cardinality: 'record' });
    expect(rp.readContextDeclarations(t)).toEqual([
      { identifier: 'A', cardinality: 'record' },
      { identifier: 'B', cardinality: 'single', baseType: 'integer' },
    ]);
  });
  it('refuses QTI_CONTEXT, an empty identifier, an unknown base type and a missing base type', () => {
    for (const entry of [
      { identifier: 'QTI_CONTEXT', cardinality: 'record' },
      { identifier: '', cardinality: 'single', baseType: 'string' },
      { identifier: 'X', cardinality: 'single', baseType: 'nonsense' },
      { identifier: 'X', cardinality: 'single' },
    ] as const) {
      expect(rp.setContextDeclaration(item, entry)).toBe(item);
    }
  });
  it('is pure and the result is XSD-valid, in the item and in the test', async () => {
    const before = serializeXml({ declaration: null, prologue: [], root: item, epilogue: [] });
    const entry = { identifier: 'MODE', cardinality: 'single', baseType: 'string' } as const;
    const i2 = rp.setContextDeclaration(item, entry);
    expect(serializeXml({ declaration: null, prologue: [], root: item, epilogue: [] })).toBe(
      before,
    );
    const t2 = rp.setContextDeclaration(test, entry);
    const r = await validateXsd(
      {
        'i.xml': serializeXml({ declaration: null, prologue: [], root: i2, epilogue: [] }),
        't.xml': serializeXml({ declaration: null, prologue: [], root: t2, epilogue: [] }),
      },
      'asi-3.0.1',
    );
    expect(r['i.xml']?.errors).toEqual([]);
    expect(r['t.xml']?.errors).toEqual([]);
  });
  it('removes a declaration; contextUsers lists what still mentions it', () => {
    const decl = { identifier: 'MODE', cardinality: 'single', baseType: 'string' } as const;
    const withUse = parseItem(
      itemXml(
        'i',
        '<qti-context-declaration identifier="MODE" cardinality="single" base-type="string"/>',
        scoreIf(isString('<qti-variable identifier="MODE"/>', 'x')),
      ),
    ).root;
    expect(rp.contextUsers(withUse, 'MODE').map((e) => e.name)).toEqual(['qti-variable']);
    const removed = rp.removeContextDeclaration(withUse, 'MODE');
    expect(rp.readContextDeclarations(removed)).toEqual([]);
    expect(rp.readContextDeclarations(withUse)).toEqual([decl]);
  });
});

describe('qti-context-variable of a portable custom interaction (info§5.106.6)', () => {
  const pci = parseDocument(
    `<qti-assessment-item xmlns="${NS}" identifier="i" title="i" time-dependent="false">
      <qti-context-declaration identifier="MODE" cardinality="single" base-type="string"/>
      <qti-item-body><qti-portable-custom-interaction response-identifier="R" custom-interaction-type-identifier="x" data-example="1">
        <qti-context-variable identifier="MODE"/>
        <qti-context-variable identifier="LOST"/>
        <qti-context-variable identifier="QTI_CONTEXT"/>
      </qti-portable-custom-interaction></qti-item-body>
    </qti-assessment-item>`,
  ).root;
  const interaction = childElements(childElements(pci, 'qti-item-body')[0] as never)[0] as never;
  it('lists the variables a PCI asks for, in order', () => {
    expect(rp.pciContextVariables(interaction)).toEqual(['MODE', 'LOST', 'QTI_CONTEXT']);
  });
  it('reports the ones nobody declares; QTI_CONTEXT always resolves', () => {
    expect(rp.undeclaredContextVariables(pci)).toEqual(['LOST']);
  });
});
