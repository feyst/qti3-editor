import { serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { validateXsd } from '../../test/helpers';
import {
  declMap,
  declProblems,
  envOf,
  maxScoreOf,
  readDeclarations,
  removeDeclaration,
  ruleProblems,
  setMaxScore,
  writeDeclaration,
  type Declaration,
} from './outcomes';
import { SCORING_PROBLEM_TEXTS } from './problemTexts';
import { parseFormula } from './formula';
import { rulesFrom, sampleItem, num } from './testKit';
import { makeTr } from './texts';

const tr = makeTr({ ...SCORING_PROBLEM_TEXTS });

const root = (name: string): XmlElement => sampleItem(name).root;
/** A Set row for the problem checks: the formula is parsed with the real parser. */
const set = (id: string, formula: string) => {
  const r = rulesFrom(num(id, '0'))[0];
  if (r?.t !== 'set') throw new Error('set');
  return { ...r, x: parseFormula(formula) };
};

describe('readDeclarations (ASI 3.0 declarations: qti-outcome-declaration, ...; scoring.md section 4)', () => {
  it('reads the four kinds in document order with their typed fields', () => {
    const all = readDeclarations(root('every-expression'));
    expect(all.filter((d) => d.kind === 'context').map((d) => d.id)).toEqual(['CTX_SCHOOL']);
    expect(all.filter((d) => d.kind === 'response')).toHaveLength(4);
    expect(all.filter((d) => d.kind === 'template').map((d) => d.id)).toEqual(['T_N', 'T_X']);
    const grade = all.find((d) => d.id === 'GRADE');
    expect(grade).toMatchObject({
      kind: 'outcome',
      baseType: 'float',
      cardinality: 'single',
      view: ['candidate', 'tutor'],
      interpretation: 'Grade from 1 to 10',
      defaultInterpretation: 'No grade yet',
      defaultValues: [{ text: '1', attributes: {} }],
    });
    expect(grade?.table?.kind).toBe('interpolation');
    expect(grade?.table?.entries.map((e) => [e.source, e.target, e.includeBoundary])).toEqual([
      ['3', '10', undefined],
      ['2', '7', undefined],
      ['1', '4', 'false'],
    ]);
    expect(all.find((d) => d.id === 'LEVEL')?.table?.kind).toBe('match');
    expect(all.find((d) => d.id === 'ESSAY_SCORE')).toMatchObject({
      externalScored: 'human',
      normalMaximum: '2',
      variableIdentifierRef: 'RESPONSE_2',
    });
    expect(all.find((d) => d.id === 'SCORE')).toMatchObject({
      normalMinimum: '0',
      normalMaximum: '3',
    });
    expect(all.find((d) => d.id === 'T_N')?.paramVariable).toBe(true);
    expect(all.find((d) => d.id === 'T_X')?.mathVariable).toBe(true);
    expect(all.find((d) => d.id === 'OUT_REC')).toMatchObject({ cardinality: 'record' });
    expect(all.find((d) => d.id === 'OUT_REC')?.baseType).toBeUndefined();
    const r1 = all.find((d) => d.id === 'RESPONSE_1');
    expect(r1).toMatchObject({
      hasMapping: true,
      defaultInterpretation: 'Mars is ticked when the item opens',
    });
    expect(all.find((d) => d.id === 'RESPONSE_4')?.hasAreaMapping).toBe(true);
  });
});

describe('writeDeclaration', () => {
  it('writing a declaration that was not changed leaves the item as it was (every declaration of every sample)', () => {
    for (const name of ['every-expression', 'map', 'two-questions']) {
      const item = sampleItem(name);
      const original = serializeItem(item);
      for (const d of readDeclarations(item.root)) writeDeclaration(item.root, d);
      expect(serializeItem(item)).toBe(original);
    }
  });

  it('changes what differs and keeps unknown attributes, correct response and mapping', () => {
    const item = sampleItem('every-expression');
    const d = readDeclarations(item.root).find((x) => x.id === 'RESPONSE_1');
    if (!d) throw new Error('RESPONSE_1');
    item.root.children
      .filter(
        (c): c is XmlElement => c.kind === 'element' && c.attributes['identifier'] === 'RESPONSE_1',
      )
      .forEach((e) => (e.attributes['data-extra'] = 'keep'));
    writeDeclaration(item.root, {
      ...d,
      defaultValues: [{ text: 'VENUS', attributes: {} }],
      interpretation: 'Hello',
    });
    const el = d.element as XmlElement;
    expect(el.attributes['interpretation']).toBe('Hello');
    expect(el.attributes['data-extra']).toBe('keep');
    expect(
      el.children.filter((c): c is XmlElement => c.kind === 'element').map((c) => c.name),
    ).toEqual(['qti-default-value', 'qti-correct-response', 'qti-mapping']);
    const dv = readDeclarations(item.root).find((x) => x.id === 'RESPONSE_1');
    expect(dv?.defaultValues).toEqual([{ text: 'VENUS', attributes: {} }]);
    expect(dv?.defaultInterpretation).toBe('Mars is ticked when the item opens');
  });

  it('removes a default value and an attribute when the field is emptied', () => {
    const item = sampleItem('every-expression');
    const d = readDeclarations(item.root).find((x) => x.id === 'GRADE');
    if (!d) throw new Error('GRADE');
    writeDeclaration(item.root, {
      kind: d.kind,
      id: d.id,
      baseType: 'float',
      cardinality: 'single',
      defaultValues: null,
      interpretation: d.interpretation ?? '',
      element: d.element as XmlElement,
    });
    const after = readDeclarations(item.root).find((x) => x.id === 'GRADE');
    expect(after?.view).toBeUndefined();
    expect(after?.defaultValues).toBeNull();
    expect(after?.table).toBeUndefined();
    expect(after?.interpretation).toBe('Grade from 1 to 10');
  });

  it('writes a conversion table in the XSD order (default value first, table after)', () => {
    const item = sampleItem('two-questions');
    const score = readDeclarations(item.root).find((x) => x.id === 'SCORE');
    if (!score) throw new Error('SCORE');
    writeDeclaration(item.root, {
      ...score,
      table: {
        kind: 'interpolation',
        defaultValue: '1',
        entries: [
          { source: '2', target: '10' },
          { source: '1', target: '5', includeBoundary: 'false' },
        ],
      },
    });
    const names = (score.element as XmlElement).children
      .filter((c): c is XmlElement => c.kind === 'element')
      .map((c) => c.name);
    expect(names).toEqual(['qti-default-value', 'qti-interpolation-table']);
  });

  it('inserts a new declaration after the last outcome and before the item body', async () => {
    const item = sampleItem('two-questions');
    const created = writeDeclaration(item.root, {
      kind: 'outcome',
      id: 'GRADE',
      baseType: 'float',
      cardinality: 'single',
      defaultValues: [{ text: '1', attributes: {} }],
      view: ['candidate'],
    });
    const names = item.root.children
      .filter((c): c is XmlElement => c.kind === 'element')
      .map((c) => c.attributes['identifier'] ?? c.name);
    expect(names).toEqual([
      'RESPONSE_1',
      'RESPONSE_2',
      'SCORE',
      'MAXSCORE',
      'GRADE',
      'qti-item-body',
      'qti-response-processing',
    ]);
    expect(created.attributes).toEqual({
      identifier: 'GRADE',
      cardinality: 'single',
      'base-type': 'float',
      view: 'candidate',
    });
    const res = (await validateXsd({ x: serializeItem(item, { pretty: true }) })).x;
    expect(res?.errors).toEqual([]);
  });

  it('removes a declaration', () => {
    const item = sampleItem('two-questions');
    const max = readDeclarations(item.root).find((x) => x.id === 'MAXSCORE');
    if (!max) throw new Error('MAXSCORE');
    expect(removeDeclaration(item.root, max)).toBe(true);
    expect(readDeclarations(item.root).map((d) => d.id)).toEqual([
      'RESPONSE_1',
      'RESPONSE_2',
      'SCORE',
    ]);
    expect(removeDeclaration(item.root, max)).toBe(false);
  });
});

describe('MAXSCORE (scoring.md section 11, ADR 0034 nr. 4)', () => {
  it('sets MAXSCORE and the normal maximum of SCORE together', () => {
    const item = sampleItem('two-questions');
    expect(setMaxScore(item.root, 5)).toBe(true);
    expect(maxScoreOf(item.root)).toBe('5');
    expect(readDeclarations(item.root).find((d) => d.id === 'SCORE')?.normalMaximum).toBe('5');
    expect(setMaxScore(item.root, '2.5')).toBe(true);
    expect(maxScoreOf(item.root)).toBe('2.5');
  });

  it('creates MAXSCORE when it is not there, as a float', () => {
    const item = sampleItem('two-questions');
    const max = readDeclarations(item.root).find((d) => d.id === 'MAXSCORE');
    if (max) removeDeclaration(item.root, max);
    setMaxScore(item.root, 4);
    expect(readDeclarations(item.root).find((d) => d.id === 'MAXSCORE')).toMatchObject({
      baseType: 'float',
      cardinality: 'single',
      defaultValues: [{ text: '4' }],
    });
  });

  it('clears both when the value is empty (a test cannot scale the item, ADR 0021)', () => {
    for (const empty of ['', '  ', null, undefined]) {
      const item = sampleItem('two-questions');
      setMaxScore(item.root, empty);
      expect(maxScoreOf(item.root)).toBeUndefined();
      expect(readDeclarations(item.root).some((d) => d.id === 'MAXSCORE')).toBe(false);
      expect(
        readDeclarations(item.root).find((d) => d.id === 'SCORE')?.normalMaximum,
      ).toBeUndefined();
    }
  });

  it('refuses a value that is not a number and changes nothing', () => {
    const item = sampleItem('two-questions');
    const before = serializeItem(item);
    expect(setMaxScore(item.root, 'many')).toBe(false);
    expect(serializeItem(item)).toBe(before);
  });
});

describe('declMap / envOf', () => {
  it('knows the built-ins, the declarations, mappings and tables', () => {
    const m = declMap(root('every-expression'));
    expect(m.get('numAttempts')).toEqual({ kind: 'builtin', b: 'integer', c: 'single' });
    expect(m.get('RESPONSE_1')).toMatchObject({
      kind: 'response',
      b: 'identifier',
      c: 'multiple',
      mapping: true,
    });
    expect(m.get('RESPONSE_4')).toMatchObject({ area: true });
    expect(m.get('GRADE')).toMatchObject({ kind: 'outcome', table: 'interpolation' });
    expect(m.get('LEVEL')).toMatchObject({ table: 'match' });
    expect(m.get('ESSAY_SCORE')).toMatchObject({ externalScored: true });
    expect(m.get('OUT_REC')).toMatchObject({ b: 'record', c: 'record' });
  });

  it('labels a response by the position of its interaction and an option by its text', () => {
    const env = envOf(root('two-questions'), tr);
    expect(env.label?.('RESPONSE_2')).toBe('question 2');
    expect(env.label?.('SCORE')).toBe('SCORE');
    expect(env.optLabel?.('AMS')).toBe('“Amsterdam”');
    expect(env.optLabel?.('ZZZ')).toBe('ZZZ');
    expect(envOf(root('two-questions')).label?.('RESPONSE_2')).toBe('RESPONSE_2');
  });
});

describe('declProblems (DECL-01/02, OUT-01, OUTCOME-01, VAL-01)', () => {
  const base: Declaration = {
    kind: 'outcome',
    id: 'X',
    baseType: 'float',
    cardinality: 'single',
    defaultValues: null,
  };
  const codes = (decls: Declaration[], d: Declaration) =>
    declProblems(decls, d, tr).map((p) => p.rule);

  it('DECL-01: a name used twice, an invalid name and a built-in name', () => {
    expect(codes([base, { ...base }], base)).toEqual(['DECL-01']);
    expect(declProblems([base, { ...base }], base, tr)[0]?.msg).toBe('The name X is used twice');
    expect(codes([], { ...base, id: '1 bad' })).toEqual(['DECL-01']);
    expect(codes([], { ...base, id: 'duration' })).toEqual(['DECL-01']);
    expect(codes([base], base)).toEqual([]);
  });

  it('DECL-01 sees a response with the same name', () => {
    const r = readDeclarations(root('two-questions'));
    const score = r.find((d) => d.id === 'SCORE') as Declaration;
    expect(codes([...r, { ...score, kind: 'response' }], score)).toEqual(['DECL-01']);
  });

  it('OUT-01 for SCORE, MAXSCORE and PASSED; DECL-02 for records and missing types', () => {
    expect(codes([], { ...base, id: 'SCORE', baseType: 'integer' })).toEqual(['OUT-01']);
    expect(codes([], { ...base, id: 'MAXSCORE', cardinality: 'multiple' })).toEqual(['OUT-01']);
    expect(codes([], { ...base, id: 'PASSED' })).toEqual(['OUT-01']);
    expect(codes([], { ...base, id: 'PASSED', baseType: 'boolean' })).toEqual([]);
    expect(codes([], { ...base, cardinality: 'record' })).toEqual(['DECL-02']);
    expect(
      codes([], { kind: 'outcome', id: 'X', cardinality: 'single', defaultValues: null }),
    ).toEqual(['DECL-02']);
  });

  it('OUTCOME-01: negative maximum, minimum above maximum, pass mark outside the range', () => {
    expect(codes([], { ...base, normalMaximum: '-1' })).toEqual(['OUTCOME-01']);
    expect(codes([], { ...base, normalMinimum: '5', normalMaximum: '2' })).toContain('OUTCOME-01');
    expect(
      codes([], { ...base, normalMinimum: '0', normalMaximum: '2', masteryValue: '3' }),
    ).toEqual(['OUTCOME-01']);
    expect(
      codes([], { ...base, normalMinimum: '0', normalMaximum: '2', masteryValue: '1' }),
    ).toEqual([]);
  });

  it('VAL-01: a start value that does not fit the type', () => {
    const p = declProblems(
      [],
      { ...base, baseType: 'integer', defaultValues: [{ text: '1.5', attributes: {} }] },
      tr,
    );
    expect(p.map((x) => x.rule)).toEqual(['VAL-01']);
    expect(p[0]?.msg).toBe('"1.5" is not a whole number');
    expect(
      codes([], { ...base, baseType: 'boolean', defaultValues: [{ text: 'yes', attributes: {} }] }),
    ).toEqual(['VAL-01']);
    expect(codes([], { ...base, defaultValues: [{ text: '0.5', attributes: {} }] })).toEqual([]);
  });

  it('warns about a table row that is never used (rows are checked from the top)', () => {
    const d: Declaration = {
      ...base,
      table: {
        kind: 'interpolation',
        entries: [
          { source: '1', target: '4' },
          { source: '3', target: '10' },
          { source: '2', target: '7' },
        ],
      },
    };
    const p = declProblems([d], d, tr);
    expect(p).toHaveLength(2);
    expect(p[0]).toMatchObject({ rule: 'TABLE', sev: 'warning' });
    expect(p.map((x) => x.msg.slice(0, 23))).toEqual([
      'Row 2 (from 3) is never',
      'Row 3 (from 2) is never',
    ]);
  });

  it('a clean sample declaration has no problems', () => {
    const all = readDeclarations(root('every-expression'));
    for (const d of all) expect(declProblems(all, d, tr)).toEqual([]);
  });
});

describe('ruleProblems (RP-02, RP-03; info 2.5 response processing)', () => {
  const env = () => envOf(root('every-expression'), tr);

  it('RP-02: an integer for a float outcome, with the fix TOFLOAT', () => {
    const p = ruleProblems(env(), set('SCORE', 'COUNT(RESPONSE_1)'), tr);
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ rule: 'RP-02', fix: 'TOFLOAT' });
    expect(p[0]?.msg).toBe(
      'SCORE holds a number, this formula gives a whole number; wrap it in TOFLOAT(…)',
    );
  });

  it('RP-02: a float for an integer outcome gives the fix ROUND', () => {
    const p = ruleProblems(env(), set('OUT_INT', 'RESPONSE_3 + 0.5'), tr);
    expect(p.map((x) => [x.rule, x.fix])).toEqual([['RP-02', 'ROUND']]);
  });

  it('RP-02: no mismatch message when the types fit, no fix when there is none', () => {
    expect(ruleProblems(env(), set('SCORE', 'POINTS(RESPONSE_1)'), tr)).toEqual([]);
    const p = ruleProblems(env(), set('OUT_BOOL', '1.5'), tr);
    expect(p[0]).toMatchObject({ rule: 'RP-02', fix: null });
  });

  it('RP-02: an outcome that is scored outside the editor must not be set', () => {
    const p = ruleProblems(env(), set('ESSAY_SCORE', '1.5'), tr);
    expect(p.map((x) => x.rule)).toEqual(['RP-02']);
    expect(p[0]?.msg).toBe(
      'ESSAY_SCORE is scored outside the editor (external-scored); rules must not set it',
    );
  });

  it('RP-02: an answer, a template variable, an unknown variable and an empty target cannot be set', () => {
    const msgs = (id: string) =>
      ruleProblems(env(), { ...set('SCORE', '1.5'), id }, tr).map((x) => x.msg);
    expect(msgs('RESPONSE_3')[0]).toContain('is an answer');
    expect(msgs('T_X')[0]).toBe(
      'T_X is a template variable; rules can only set results (outcomes)',
    );
    expect(msgs('NOPE')[0]).toBe('There is no variable NOPE');
    expect(msgs('')[0]).toBe('Choose which result to set');
  });

  it('RP-02: completionStatus may be set (adaptive items, ADR 0029 section 2a)', () => {
    expect(ruleProblems(env(), { ...set('completionStatus', '#completed') }, tr)).toEqual([]);
  });

  it('RP-02: a lookup of an outcome without a table, with a float into a match table', () => {
    const look = (id: string, f: string) => ({ ...set(id, f), t: 'lookup' as const });
    const noTable = ruleProblems(env(), look('OUT_FLOAT', 'SCORE'), tr);
    expect(noTable[0]?.msg).toBe('OUT_FLOAT has no conversion table; add one in Variables');
    expect(ruleProblems(env(), look('GRADE', 'SCORE'), tr)).toEqual([]);
    expect(ruleProblems(env(), look('LEVEL', 'SCORE'), tr).map((x) => x.msg)).toEqual([
      'A match table looks up whole numbers',
    ]);
    expect(ruleProblems(env(), look('LEVEL', 'COUNT(RESPONSE_1)'), tr)).toEqual([]);
    expect(ruleProblems(env(), look('GRADE', 'RESPONSE_1'), tr)[0]?.rule).toBe('RP-02');
  });

  it('RP-03: a condition that is not true or false', () => {
    const branch = { u: 'b', t: 'if' as const, x: parseFormula('SCORE + 1'), rules: [] };
    const cond = { u: 'c', t: 'cond' as const, br: [branch] };
    const p = ruleProblems(env(), cond, tr, branch);
    expect(p.map((x) => x.rule)).toEqual(['RP-03']);
    const ok = { ...branch, x: parseFormula('SCORE > 1') };
    expect(ruleProblems(env(), cond, tr, ok)).toEqual([]);
    expect(ruleProblems(env(), cond, tr, { u: 'e', t: 'else', x: null, rules: [] })).toEqual([]);
  });

  it('the expression checks of checkExpr are included (an unknown variable in a formula)', () => {
    const p = ruleProblems(env(), set('SCORE', 'NOPE + 1.5'), tr);
    expect(p.some((x) => x.rule === 'EXPR-01')).toBe(true);
  });
});
