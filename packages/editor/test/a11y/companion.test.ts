import { createItem, parseItem, serializeItem, type ItemDocument } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { qel, textNode } from '../../src/scoring/xmlUtil';
import {
  defaultCalculator,
  defaultProtractor,
  defaultRule,
  emptyMaterials,
  materialCount,
  materialProblem,
  readMaterials,
  writeMaterials,
} from '../../src/a11y/companion';
import { validateXsd } from '../helpers';

const SPEC = 'info§5.33 qti-companion-materials-info, §5.24, §5.126, §5.110';

const base = (): ItemDocument => {
  const item = createItem({ identifier: 'i', title: 'T', lang: 'en' });
  return {
    ...item,
    root: {
      ...item.root,
      children: [qel('qti-item-body', {}, [qel('p', {}, [textNode('Text')])])],
    },
  };
};
const valid = async (xml: string) => {
  const r = (await validateXsd({ x: xml }))['x'];
  return r?.valid === true ? [] : (r?.errors ?? ['no result']);
};

describe(`companion materials (${SPEC})`, () => {
  it('[asi-3.0.1:qti-companion-materials-info] every kind at once, in the order calculator, rule, protractor, digital, physical; XSD-valid', async () => {
    const m = emptyMaterials();
    m.physical = ['Scrap paper'];
    m.digital = [
      {
        href: 'tools/periodic.pdf',
        mimeType: 'application/pdf',
        label: 'Periodic table',
        icon: 'tools/icon.png',
      },
    ];
    m.protractors = [
      {
        ...defaultProtractor(),
        system: 'si',
        minor: { value: '0.05', unit: 'Radian' },
        major: { value: '0.1', unit: 'Radian' },
      },
    ];
    m.rules = [
      {
        ...defaultRule(),
        system: 'us',
        minimumLength: '12',
        minor: { value: '0.5', unit: 'Inch' },
        major: { value: '1', unit: 'Inch' },
      },
      defaultRule(),
    ];
    m.calculators = [
      {
        kind: 'graphing',
        description: 'TI-84',
        info: {
          href: 'tools/ti84.html',
          mimeType: 'text/html',
          label: 'TI-84',
          icon: 'tools/ti.png',
        },
      },
      defaultCalculator(),
    ];
    const xml = serializeItem(writeMaterials(base(), m));
    const order = [
      '<qti-calculator>',
      '<qti-rule>',
      '<qti-protractor>',
      '<qti-digital-material',
      '<qti-physical-material>',
    ].map((s) => xml.indexOf(s));
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(order.every((i) => i > 0)).toBe(true);
    expect(xml).toContain('<qti-rule-system-us>');
    expect(xml).toContain('<qti-rule-system-si>');
    expect(xml).toContain('<qti-increment-si>');
    expect(xml).toContain('<qti-minimum-length>12</qti-minimum-length>');
    // minimum-length has no unit attribute (info 5.127.1), the increments have one.
    expect(xml).not.toMatch(/<qti-minimum-length[^>]*unit/);
    expect(xml).toContain('<qti-major-increment unit="Inch">1</qti-major-increment>');
    for (const increment of [
      '<qti-minor-increment unit="Millimeter">1</qti-minor-increment>',
      '<qti-major-increment unit="Centimeter">1</qti-major-increment>',
      '<qti-minor-increment unit="Inch">0.5</qti-minor-increment>',
      '<qti-minor-increment unit="Radian">0.05</qti-minor-increment>',
      '<qti-major-increment unit="Radian">0.1</qti-major-increment>',
    ])
      expect(xml).toContain(increment);
    expect(xml).toContain('<qti-calculator-info label="TI-84" mime-type="text/html">');
    expect(xml).toContain('<qti-resource-icon>tools/ti.png</qti-resource-icon>');
    expect(xml).toContain('<qti-description>Basic calculator</qti-description>');
    // before the body
    expect(xml.indexOf('<qti-companion-materials-info>')).toBeLessThan(
      xml.indexOf('<qti-item-body'),
    );
    expect(await valid(xml)).toEqual([]);
    expect(materialCount(readMaterials(parseItem(xml)))).toBe(7);
  });

  it('degrees, minutes and seconds on a protractor, valid', async () => {
    const m = emptyMaterials();
    m.protractors = [
      {
        ...defaultProtractor(),
        minor: { value: '30', unit: 'Minute' },
        major: { value: '10', unit: 'Degree' },
      },
    ];
    const xml = serializeItem(writeMaterials(base(), m));
    expect(xml).toContain('<qti-increment-us>');
    expect(xml).toContain('<qti-minor-increment unit="Minute">30</qti-minor-increment>');
    expect(xml).toContain('<qti-major-increment unit="Degree">10</qti-major-increment>');
    expect(await valid(xml)).toEqual([]);
  });

  it('nothing left removes qti-companion-materials-info', () => {
    const m = emptyMaterials();
    m.physical = ['Ruler'];
    const withOne = writeMaterials(base(), m);
    expect(serializeItem(withOne)).toContain('qti-companion-materials-info');
    expect(serializeItem(writeMaterials(withOne, emptyMaterials()))).not.toContain(
      'qti-companion-materials-info',
    );
  });

  it('keeps elements of other namespaces and unknown attributes, and reads them back', () => {
    const xml = `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false"><qti-companion-materials-info><qti-calculator data-x="1"><qti-calculator-type>basic</qti-calculator-type><qti-description>Calc</qti-description></qti-calculator><qti-physical-material>Paper</qti-physical-material><x:own xmlns:x="urn:own">kept</x:own></qti-companion-materials-info><qti-item-body/></qti-assessment-item>`;
    const item = parseItem(xml);
    const m = readMaterials(item);
    const first = m.calculators[0];
    if (first) first.kind = 'scientific';
    m.physical.push('Dictionary');
    const out = serializeItem(writeMaterials(item, m));
    expect(out).toContain('<x:own xmlns:x="urn:own">kept</x:own>');
    expect(out).toContain('data-x="1"');
    expect(out).toContain('<qti-calculator-type>scientific</qti-calculator-type>');
    expect(out.indexOf('Dictionary')).toBeLessThan(out.indexOf('x:own'));
  });

  it('refuses a ruler without a whole length, a unit of the other system, a file without type', () => {
    expect(materialProblem('rule', { ...defaultRule(), minimumLength: '2.5' })).toBe(
      'minimumLength',
    );
    expect(materialProblem('rule', { ...defaultRule(), major: { value: '1', unit: 'Inch' } })).toBe(
      'unit',
    );
    expect(
      materialProblem('rule', { ...defaultRule(), minor: { value: '-1', unit: 'Millimeter' } }),
    ).toBe('increment');
    expect(materialProblem('rule', defaultRule())).toBeNull();
    expect(materialProblem('protractor', { ...defaultProtractor(), system: 'si' })).toBe('unit');
    expect(materialProblem('digital', { href: 'a.pdf', mimeType: '', label: '', icon: '' })).toBe(
      'mimeType',
    );
    expect(materialProblem('physical', '  ')).toBe('physical');
  });
});
