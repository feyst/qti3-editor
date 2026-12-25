import { describe, expect, it } from 'vitest';
import { parseDocument, serializeXml, type XmlDocument } from '../../src';
import { applyFix, fixesFor, formatFix, validate } from '../../src/validation';
import {
  basicItem,
  bv,
  itemRef,
  outc,
  part,
  rp,
  section,
  setOut,
  test as testDoc,
  v,
} from './builders';

const errors = (doc: XmlDocument, rule: string) =>
  validate(doc, { only: [rule] }).map((p) => p.messageKey);

/** Applies `fix` to the first problem of `rule`, and says what the button said. */
function repair(doc: XmlDocument, rule: string, context = {}) {
  const [problem] = validate(doc, { only: [rule], ...context });
  if (!problem) throw new Error(`no ${rule}`);
  const [fix] = fixesFor(doc, problem, context);
  if (!fix) return undefined;
  const result = applyFix(doc, problem, fix.id, undefined, context);
  expect(result.error).toBeUndefined();
  return { fix, label: formatFix(fix), out: serializeXml(result.document), doc: result.document };
}

const jump = (target: string) =>
  `<qti-branch-rule target="${target}">${bv('boolean', 'true')}</qti-branch-rule>`;
const inTest = (items: string, rules = '') =>
  parseDocument(testDoc(outc() + part(section(items)) + rules));

describe('TEST-04 duplicate: rename the second one', () => {
  it('[info§4.4.1#RootCharacteristic_AssessmentTest.Attr_identifier] renames it, and what pointed at the first one keeps pointing there', () => {
    const doc = inTest(
      itemRef('a', 'a.xml') + itemRef('a', 'b.xml'),
      `<qti-outcome-processing>${setOut('SCORE', v('a.SCORE'))}</qti-outcome-processing>`,
    );
    const r = repair(doc, 'TEST-04');
    expect(r?.label).toBe('Rename this one to "a_2"');
    expect(r?.fix.all).toBe(true);
    expect(r?.out).toContain('href="b.xml" identifier="a_2"');
    expect(r?.out).toContain('identifier="a.SCORE"');
    expect(errors(r?.doc ?? doc, 'TEST-04')).toEqual([]);
  });

  it('[info§2.8.3.2] takes a jump along that only the renamed one is ahead of', () => {
    const doc = inTest(
      itemRef('b', 'a.xml') + itemRef('c', 'c.xml', jump('b')) + itemRef('b', 'b.xml'),
    );
    const r = repair(doc, 'TEST-04');
    expect(r?.out).toContain('target="b_2"');
    expect(errors(r?.doc ?? doc, 'TEST-02')).toEqual([]);
  });
});

describe('DECL-03: declare a score variable with its fixed type', () => {
  const uses = (id: string, extra = '') =>
    parseDocument(basicItem(extra, '', rp(setOut('SCORE', v(id)))));

  it('[info§4.5] declares MAXSCORE as a float, with the maximum SCORE declares', () => {
    const doc = parseDocument(
      basicItem('', '', rp(setOut('SCORE', v('MAXSCORE')))).replace(
        'identifier="SCORE" cardinality="single" base-type="float"',
        'identifier="SCORE" cardinality="single" base-type="float" normal-maximum="2"',
      ),
    );
    const r = repair(doc, 'DECL-03');
    expect(r?.label).toBe('Add the result "MAXSCORE"');
    expect(r?.out).toMatch(/base-type="float" cardinality="single" identifier="MAXSCORE"/);
    expect(r?.out).toMatch(/<qti-default-value>\s*<qti-value>2<\/qti-value>/);
    expect(errors(r?.doc ?? doc, 'DECL-03')).toEqual([]);
  });

  it('[info§4.5] makes no maximum up', () => {
    expect(repair(uses('MAXSCORE'), 'DECL-03')?.out).not.toContain('<qti-value>2</qti-value>');
  });

  it('[info§2.2.2] offers nothing for a variable whose type nobody can know', () => {
    expect(repair(uses('step'), 'DECL-03')).toBeUndefined();
  });
});
