import { describe, expect, it } from 'vitest';
import { cp } from '../src';

const DRD = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imsafa3p0drd_v1p0';
const manifest = (version: string): string =>
  `<manifest xmlns="${cp.CP_NAMESPACE}" xmlns:cpext="${cp.CP_EXTENSION_NAMESPACE}" xmlns:drd="${DRD}" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>${version}</schemaversion></metadata><organizations/><resources><resource identifier="R1" type="imsqti_item_xmlv3p0" href="i.xml"><file href="i.xml"/><cpext:variant identifier="V1" identifierref="R2"><cpext:metadata><drd:accessForAllResource><drd:languageOfAdaptation>nl</drd:languageOfAdaptation></drd:accessForAllResource></cpext:metadata></cpext:variant></resource><resource identifier="R2" type="webcontent" href="a.mp3"><file href="a.mp3"/></resource></resources></manifest>`;

const open = (version: string) => {
  const files = new Map<string, Uint8Array>([
    ['imsmanifest.xml', cp.textToBytes(manifest(version))],
    ['i.xml', cp.textToBytes('<x/>')],
    ['a.mp3', new Uint8Array([1])],
  ]);
  return cp.readPackage(files).package as cp.QtiPackage;
};

describe('saveReport (ADR 0051 §5, ADR 0015 aanvulling, ADR 0009)', () => {
  it('names the variant relation and the DRD values per resource, and offers a catalog card for a plain file', () => {
    const pkg = open('3.0.0');
    const r = cp.saveReport(pkg);
    expect(r.lost.variants).toEqual([
      {
        resource: 'R1',
        variants: ['V1'],
        variantOf: ['R2'],
        fields: [{ name: 'languageOfAdaptation', value: 'nl' }],
      },
    ]);
    expect(r.catalogCards).toEqual([{ resource: 'R1', variantResource: 'R2', files: ['a.mp3'] }]);
    expect(r.upgrades.map((m) => m.code)).toContain('cp.upgraded.schemaversion');
    expect(r.messages.map((m) => m.code)).toEqual([
      'cp.report.variant-lost',
      'cp.report.catalog-card-offer',
    ]);
    expect(r.empty).toBe(false);
    // the report does not change the package
    expect(cp.getResources(pkg.manifest.root)[0]?.variants).toHaveLength(1);
  });

  it('is empty for a package that is already 3.0.1 and has nothing to lose', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    expect(cp.saveReport(pkg).empty).toBe(true);
  });

  it('every report code has an English text', () => {
    for (const code of [
      'cp.report.variant-lost',
      'cp.report.catalog-card-offer',
      'cp.report.file-metadata-lost',
    ])
      expect(cp.packageMessagesEn[code]).toBeTruthy();
  });
});
