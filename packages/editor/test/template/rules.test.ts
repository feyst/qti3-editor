import { parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { insertRule, isOpError, moveRule, rowSentence, visibleRows } from '../../src/scoring';
import {
  drawOnce,
  numberOf,
  readTemplateRules,
  setTemplateFormula,
  setTemplateTarget,
  templateTargets,
  withTemplateRules,
} from '../../src/template';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const int = (n: number): string =>
  `<qti-base-value base-type="integer">${String(n)}</qti-base-value>`;
const random = (id: string): string =>
  `<qti-set-template-value identifier="${id}"><qti-random-integer min="1" max="9"/></qti-set-template-value>`;

/** Every kind of rule a template processing can have (info §5.156). */
const TP = `<qti-template-processing>
    ${random('a')}
    ${random('b')}
    <qti-template-constraint><qti-gt><qti-variable identifier="a"/><qti-variable identifier="b"/></qti-gt></qti-template-constraint>
    <qti-template-condition>
      <qti-template-if><qti-gt><qti-variable identifier="a"/>${int(5)}</qti-gt>
        <qti-set-default-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-default-value>
      </qti-template-if>
      <qti-template-else-if><qti-gt><qti-variable identifier="a"/>${int(3)}</qti-gt>
        <qti-exit-template/>
      </qti-template-else-if>
      <qti-template-else>
        <qti-set-template-value identifier="b">${int(1)}</qti-set-template-value>
      </qti-template-else>
    </qti-template-condition>
    <qti-set-correct-response identifier="RESPONSE"><qti-subtract><qti-variable identifier="a"/><qti-variable identifier="b"/></qti-subtract></qti-set-correct-response>
  </qti-template-processing>`;

const item = (tp = TP): ItemDocument =>
  parseItem(`<qti-assessment-item xmlns="${NS}" identifier="q" title="q" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="integer"/>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-template-declaration identifier="a" cardinality="single" base-type="integer"/>
  <qti-template-declaration identifier="b" cardinality="single" base-type="integer"/>
  ${tp}
  <qti-item-body><p>How much? <qti-text-entry-interaction response-identifier="RESPONSE"/></p></qti-item-body>
</qti-assessment-item>`);

async function expectValid(doc: ItemDocument, label: string): Promise<string> {
  const xml = serializeItem(doc, { pretty: true });
  const res = (await validateXsd({ x: xml }))['x'];
  expect(res?.errors, label).toEqual([]);
  return xml;
}

const names = (xml: string): string[] =>
  [...xml.matchAll(/<(qti-(?:template-|set-|exit-)[a-z-]+)/g)]
    .map((m) => m[1] ?? '')
    .filter((n) => n !== 'qti-template-declaration' && n !== 'qti-template-processing');

const say = (): string => 'x';
const tr = (key: string, params?: Record<string, string | number>): string =>
  `${key}${params ? ` ${JSON.stringify(params)}` : ''}`;

describe('the template processing as rules (ADR 0045; info §5.156, §5.149, §5.150, §5.130, §6.50)', () => {
  it('reads every kind of rule and writes the same elements back, XSD-valid', async () => {
    const doc = item();
    const before = names(serializeItem(doc, { pretty: true }));
    const rules = readTemplateRules(doc.root);
    expect(rules.map((r) => r.t)).toEqual(['set', 'set', 'constraint', 'cond', 'set']);
    expect(rules[4]).toMatchObject({ id: 'RESPONSE', to: 'correct' });
    const xml = await expectValid(withTemplateRules(doc, rules), 'round trip');
    expect(names(xml)).toEqual(before);
    expect(before).toContain('qti-template-else-if');
    expect(before).toContain('qti-exit-template');
    expect(before).toContain('qti-set-default-value');
  });

  it('says each row with what it sets', () => {
    const rows = visibleRows(readTemplateRules(item().root));
    const sentences = rows.map((row) => rowSentence(row, say, tr));
    expect(sentences.some((s) => s.startsWith('scoring.row.constraint'))).toBe(true);
    expect(sentences.some((s) => s.startsWith('scoring.row.setCorrect'))).toBe(true);
    expect(sentences.some((s) => s.startsWith('scoring.row.setDefault'))).toBe(true);
  });

  it('a new Draw again rule is a draft until its condition is valid; then every draw obeys it', async () => {
    const doc = item(
      `<qti-template-processing>${random('a')}${random('b')}</qti-template-processing>`,
    );
    const added = insertRule(readTemplateRules(doc.root), null, 'constraint');
    if (isOpError(added)) throw new Error(added.error);
    const u = added.select[0] ?? '';
    // A draft is not in the file.
    expect(serializeItem(withTemplateRules(doc, added.rules))).not.toContain(
      'qti-template-constraint',
    );
    // Not a condition: it stays a draft, with the reason.
    const wrong = setTemplateFormula(doc.root, added.rules, u, 'a + b');
    expect(wrong?.message).toBeTruthy();
    expect(serializeItem(withTemplateRules(doc, wrong?.rules ?? []))).not.toContain(
      'qti-template-constraint',
    );
    const right = setTemplateFormula(doc.root, wrong?.rules ?? [], u, 'a > b');
    expect(right?.message).toBeNull();
    const next = withTemplateRules(doc, right?.rules ?? []);
    expect(await expectValid(next, 'constraint')).toContain('qti-template-constraint');
    for (let seed = 1; seed <= 20; seed += 1) {
      const draw = drawOnce(next.root, seed);
      expect(numberOf(draw.values['a'])).toBeGreaterThan(numberOf(draw.values['b']) ?? 99);
    }
  });

  it('a Set rule for the correct answer or a starting value, with the targets that fit', async () => {
    const doc = item(
      `<qti-template-processing>${random('a')}${random('b')}</qti-template-processing>`,
    );
    expect(templateTargets(doc.root, undefined)).toEqual(['a', 'b']);
    expect(templateTargets(doc.root, 'correct')).toEqual(['RESPONSE']);
    expect(templateTargets(doc.root, 'default')).toEqual(['RESPONSE', 'SCORE']);
    const added = insertRule(readTemplateRules(doc.root), null, 'set', {
      setId: 'RESPONSE',
      setTo: 'correct',
    });
    if (isOpError(added)) throw new Error(added.error);
    const u = added.select[0] ?? '';
    const set = setTemplateFormula(doc.root, added.rules, u, 'a * b');
    expect(set?.message).toBeNull();
    const xml = await expectValid(withTemplateRules(doc, set?.rules ?? []), 'set correct');
    expect(xml).toMatch(/<qti-set-correct-response identifier="RESPONSE">\s*<qti-product>/);
    // The workbook writes what was typed: no rounding is added around it.
    expect(xml).not.toContain('qti-round-to');
    const other = setTemplateTarget(set?.rules ?? [], u, 'SCORE');
    expect(other?.find((r) => r.u === u)).toMatchObject({ id: 'SCORE', to: 'correct' });
  });

  it('without a rule left the template processing goes (the XSD wants at least one)', async () => {
    const doc = item();
    const xml = await expectValid(withTemplateRules(doc, []), 'empty');
    expect(xml).not.toContain('qti-template-processing');
    expect(withTemplateRules(item(''), [])).toEqual(item(''));
  });

  it('Draw again stands only at the top (info §5.150): from inside an If it goes after it, and it does not move in', () => {
    const rules = readTemplateRules(item().root);
    const cond = rules.find((r) => r.t === 'cond');
    const inside = cond?.t === 'cond' ? (cond.br[0]?.rules[0]?.u ?? '') : '';
    const added = insertRule(rules, inside, 'constraint');
    if (isOpError(added)) throw new Error(added.error);
    expect(added.notice?.key).toBe('scoring.notice.constraintTop');
    expect(added.rules.map((r) => r.t)).toEqual([
      'set',
      'set',
      'constraint',
      'cond',
      'constraint',
      'set',
    ]);
    // On the If row itself the same.
    const onIf = insertRule(rules, cond?.t === 'cond' ? (cond.br[0]?.u ?? '') : '', 'constraint');
    if (isOpError(onIf)) throw new Error(onIf.error);
    expect(onIf.rules.map((r) => r.t)).toEqual([
      'set',
      'set',
      'constraint',
      'cond',
      'constraint',
      'set',
    ]);
    const moved = moveRule(added.rules, added.select[0] ?? '', 'in');
    expect(isOpError(moved) && moved.error).toBe('scoring.notice.constraintStays');
  });

  it('a formula reads only template variables (info §6.50) and fits what it sets (info §5.130.2)', () => {
    const doc = item(
      `<qti-template-processing>${random('a')}${random('b')}</qti-template-processing>`,
    );
    const set = insertRule(readTemplateRules(doc.root), null, 'set', { setId: 'a' });
    if (isOpError(set)) throw new Error(set.error);
    const foreign = setTemplateFormula(
      doc.root,
      set.rules,
      set.select[0] ?? '',
      'RESPONSE + 1',
      tr,
    );
    expect(foreign?.message).toContain('scoring.notice.templateOnly');
    // Built in, and a mapped response: the same (TPL-04).
    for (const text of ['numAttempts + 1', 'a + numAttempts'])
      expect(
        setTemplateFormula(doc.root, set.rules, set.select[0] ?? '', text, tr)?.message,
      ).toContain('scoring.notice.templateOnly');
    const key = insertRule(readTemplateRules(doc.root), null, 'set', {
      setId: 'RESPONSE',
      setTo: 'correct',
    });
    if (isOpError(key)) throw new Error(key.error);
    const u = key.select[0] ?? '';
    // RESPONSE is an integer: a division gives a float, a list is not one value.
    expect(setTemplateFormula(doc.root, key.rules, u, 'a / b', tr)?.message).toContain(
      'scoring.notice.setType',
    );
    expect(setTemplateFormula(doc.root, key.rules, u, 'a * b', tr)?.message).toBeNull();
  });
});
