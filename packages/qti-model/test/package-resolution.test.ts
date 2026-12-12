import { describe, expect, it } from 'vitest';
import { cp, parseDocument } from '../src';
import { validatePackage } from '../src/validation';

const textToBytesForTest = (t: string): Uint8Array => new TextEncoder().encode(t);

/**
 * PCI-05 (impl§3.7.12.4, info§5.106): the module of a PCI must be named in the module resolution
 * configuration. The package reader hands the rule the text of the resolution files
 * (`PackageInfo.texts`, `cp.resolutionTexts`).
 */
const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const pciItem = (module: string, config = ''): string =>
  `<qti-assessment-item ${NS} identifier="i1" title="T" adaptive="false" time-dependent="false"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"/><qti-item-body><qti-portable-custom-interaction response-identifier="RESPONSE" custom-interaction-type-identifier="urn:x" module="${module}">${config}</qti-portable-custom-interaction></qti-item-body></qti-assessment-item>`;

function problems(files: Record<string, string>, itemPath = 'a.xml'): string[] {
  const bytes = new Map(Object.entries(files).map(([p, t]) => [p, textToBytesForTest(t)]));
  const documents = new Map([[itemPath, parseDocument(files[itemPath] ?? '')]]);
  const texts = cp.resolutionTexts(bytes, documents);
  const result = validatePackage({ entries: [...bytes.keys()], documents, texts });
  return (result.get(itemPath) ?? []).filter((p) => p.ruleId === 'PCI-05').map((p) => p.ruleId);
}

describe('[impl§3.7.12.4#h.kcjqymxla265 | info§5.106#Data_PortableCustomInteraction] PCI-05 reads the resolution file of the package', () => {
  it('reads the default files, and the files a PCI names, only when they are in the package', () => {
    const files = new Map([
      ['items/a.xml', textToBytesForTest('x')],
      ['items/modules/module_resolution.js', textToBytesForTest('{"paths":{"tap":"t"}}')],
      ['items/cfg/primary.js', textToBytesForTest('{"paths":{"p":"t"}}')],
      ['elsewhere.js', textToBytesForTest('{}')],
    ]);
    const named = `<qti-assessment-item ${NS} identifier="i1" title="T"><qti-item-body><qti-portable-custom-interaction module="m"><qti-interaction-modules primary-configuration="cfg/primary.js" secondary-configuration="cfg/none.js"/></qti-portable-custom-interaction></qti-item-body></qti-assessment-item>`;
    const plain = pciItem('tap');
    const texts = cp.resolutionTexts(
      files,
      new Map([
        ['items/a.xml', parseDocument(plain)],
        ['items/b.xml', parseDocument(named)],
      ]),
    );
    expect([...texts.keys()].sort()).toEqual([
      'items/cfg/primary.js',
      'items/modules/module_resolution.js',
    ]);
  });

  it('a module that is in the resolution file gives no problem', () => {
    expect(
      problems({
        'a.xml': pciItem('tap'),
        'modules/module_resolution.js': '{ "waitSeconds": 60, "paths": { "tap": "modules/tap" } }',
      }),
    ).toEqual([]);
  });

  it('a module that is missing from the resolution file gives PCI-05', () => {
    expect(
      problems({
        'a.xml': pciItem('tap'),
        'modules/module_resolution.js': '{ "paths": { "other": "modules/other" } }',
      }),
    ).toEqual(['PCI-05']);
  });

  it('a module in the file named by primary-configuration gives no problem', () => {
    const config = '<qti-interaction-modules primary-configuration="cfg/res.js"/>';
    expect(
      problems({ 'a.xml': pciItem('tap', config), 'cfg/res.js': '{"paths":{"tap":"x"}}' }),
    ).toEqual([]);
    expect(
      problems({ 'a.xml': pciItem('tap', config), 'cfg/res.js': '{"paths":{"no":"x"}}' }),
    ).toEqual(['PCI-05']);
  });
});
