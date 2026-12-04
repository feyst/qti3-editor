import { createItem, parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { kindById } from '../../src/view/interactions';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { recognise, ruleKindOf } from '../../src/view/scoring';
import { validateXsd } from '../helpers';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';

/** A single float text entry plus a second question, so that no template is used. */
function floatItem(key: string | null, rp = ''): string {
  const correct =
    key === null
      ? ''
      : `<qti-correct-response><qti-value>${key}</qti-value></qti-correct-response>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item ${NS} identifier="i" title="t" time-dependent="false" adaptive="false" xml:lang="en">
<qti-response-declaration identifier="R" cardinality="single" base-type="float">${correct}</qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-item-body><p>x <qti-text-entry-interaction response-identifier="R"/></p></qti-item-body>
${rp}
</qti-assessment-item>`;
}

describe('recognition of margin, range and rounded rules (ADR 0029 sections 2 and 2d)', () => {
  const rule = (test: string, n = '1') => `<qti-response-processing>
<qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">0</qti-base-value></qti-set-outcome-value>
<qti-response-condition><qti-response-if>${test}<qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="SCORE"/><qti-base-value base-type="float">${n}</qti-base-value></qti-sum></qti-set-outcome-value></qti-response-if></qti-response-condition>
</qti-response-processing>`;
  const form = (test: string) =>
    recognise(parseItem(floatItem('12.5', rule(test))).root.children, ['R']);
  const v = '<qti-variable identifier="R"/>';
  const c = '<qti-correct identifier="R"/>';

  it('a margin with a mode and a valid tolerance is a margin rule', () => {
    const got = form(`<qti-equal tolerance-mode="absolute" tolerance="0.1">${c}${v}</qti-equal>`);
    expect(got.rules.map((r) => r.kind)).toEqual(['margin']);
  });

  it('a margin with a negative or missing tolerance, or an extra operand, is custom', () => {
    expect(
      form(`<qti-equal tolerance-mode="absolute" tolerance="-1">${c}${v}</qti-equal>`).form,
    ).toBe('custom');
    expect(form(`<qti-equal tolerance-mode="absolute">${c}${v}</qti-equal>`).form).toBe('custom');
    expect(form(`<qti-equal tolerance-mode="exact" tolerance="1">${c}${v}</qti-equal>`).form).toBe(
      'custom',
    );
  });

  it('a range with a third operand or a variable bound is custom', () => {
    const b = (n: string) => `<qti-base-value base-type="float">${n}</qti-base-value>`;
    expect(
      form(
        `<qti-and><qti-gte>${v}${b('1')}</qti-gte><qti-lte>${v}${b('2')}</qti-lte></qti-and>`,
      ).rules.map((r) => r.kind),
    ).toEqual(['range']);
    expect(
      form(`<qti-and><qti-gte>${v}${b('1')}</qti-gte><qti-lte>${v}${c}</qti-lte></qti-and>`).form,
    ).toBe('custom');
    expect(
      form(
        `<qti-and><qti-gte>${v}${b('1')}</qti-gte><qti-lte>${v}${b('2')}</qti-lte><qti-gte>${v}${b('0')}</qti-gte></qti-and>`,
      ).form,
    ).toBe('custom');
  });

  it('equal-rounded with decimal places is a rounded rule that remembers its decimals', () => {
    const got = form(
      `<qti-equal-rounded figures="1" rounding-mode="decimalPlaces">${c}${v}</qti-equal-rounded>`,
    );
    expect(got.rules.map((r) => [r.kind, r.d])).toEqual([['rounded', 1]]);
  });

  it('a single float is compared rounded, never with match', () => {
    const doc = parseItem(floatItem('12.5'));
    const decl = doc.root.children.find(
      (n): n is XmlElement => n.kind === 'element' && n.name === 'qti-response-declaration',
    );
    expect(ruleKindOf(decl)).toBe('rounded');
    expect(ruleKindOf(decl, true)).toBe('rounded');
  });
});

describe('writing the automatic rule of a float response', () => {
  const entry = (editor: Record<string, unknown>) => {
    const made = kindById('text-entry')?.create('R');
    if (!made) throw new Error('no text-entry kind');
    const base = createItem({ identifier: 'i1', title: 'T', lang: 'en' });
    const doc = initialDoc(base);
    const inline = nodeType('interaction_inline').create({
      xml: made.xml,
      key: ['12.5'],
      editor: { answers: ['12.5'], baseType: 'float', ...editor },
    });
    const para = nodeType('paragraph').create(null, inline);
    return { base, doc: doc.type.create(doc.attrs, [para]) };
  };
  const rules = (item: ReturnType<typeof writeItem>): XmlElement[] => {
    const rp = item.root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-processing',
    );
    return (rp?.children ?? []).filter(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-condition',
    );
  };
  const written = async (editor: Record<string, unknown>) => {
    const { base, doc } = entry(editor);
    const out = writeItem(base, doc);
    const xml = serializeItem(out);
    const result = await validateXsd({ item: xml });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
    return { out, xml };
  };

  it('a float key is compared with equal-rounded and the decimals of the key (info 2.11.3.4)', async () => {
    const { xml, out } = await written({});
    expect(xml).toContain('<qti-equal-rounded figures="1" rounding-mode="decimalPlaces">');
    expect(xml).not.toContain('<qti-match>');
    expect(rules(out)).toHaveLength(1);
    expect(recognise(out.root.children, ['R']).rules.map((r) => r.kind)).toEqual(['rounded']);
  });

  it('points of the author become n of the rule and the maximum', async () => {
    const { xml, out } = await written({ points: 3 });
    expect(xml).toContain('<qti-base-value base-type="float">3</qti-base-value>');
    expect(xml).toMatch(/identifier="MAXSCORE"[^>]*>\s*<qti-default-value>\s*<qti-value>3</);
    expect(recognise(out.root.children, ['R']).rules[0]?.n).toBe(3);
  });

  it('a margin of the author is written as equal with a tolerance', async () => {
    const { xml, out } = await written({ margin: { mode: 'relative', tolerance: '5' } });
    expect(xml).toContain('<qti-equal tolerance="5" tolerance-mode="relative">');
    expect(recognise(out.root.children, ['R']).rules.map((r) => r.kind)).toEqual(['margin']);
  });

  it('an invalid tolerance is not written', async () => {
    const { xml } = await written({ margin: { mode: 'absolute', tolerance: '-2' } });
    expect(xml).not.toContain('tolerance-mode');
  });
});
