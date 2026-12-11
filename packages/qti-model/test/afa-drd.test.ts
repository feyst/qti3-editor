import { describe, expect, it } from 'vitest';
import { cp, type XmlElement } from '../src';

/**
 * AfA DRD (`afa:accessForAllResource`) in `cpext:variant/cpext:metadata` (impl§5, impl§6.6). CP 3.0.1
 * gives `cpext:variant` `maxOccurs="0"`, so the DRD is read from a 3.0.0 package, reported when the
 * package is opened and when it is saved, and not written (ADR 0015 point 10 and its addendum of
 * 2026-12-04, ADR 0009). Every element of `Access_For_All_Resource.Type` is in the manifest below,
 * in the order of the XSD.
 */
const DRD = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imsafa3p0drd_v1p0';
const FIELDS: ReadonlyArray<readonly [string, string]> = [
  ['accessMode', 'v0'],
  ['accessModeAdapted', 'v1'],
  ['adaptationType', 'v2'],
  ['atInteroperable', 'v3'],
  ['controlFlexibility', 'v4'],
  ['displayTransformability', 'v5'],
  ['educationalComplexityOfAdaptation', 'v6'],
  ['hasAdaptation', 'v7'],
  ['hazard', 'v8'],
  ['isAdaptationOf', 'v9'],
  ['languageOfAdaptation', 'v10'],
  ['adaptationDetail', 'v11'],
  ['adaptationMediaType', 'v12'],
  ['apiInteroperable', 'v13'],
  ['educationalLevelOfAdaptation', 'v14'],
  ['isFullAdaptationOf', 'v15'],
  ['isPartialAdaptationOf', 'v16'],
];

const manifest = (version: string): string =>
  `<manifest xmlns="${cp.CP_NAMESPACE}" xmlns:cpext="${cp.CP_EXTENSION_NAMESPACE}" xmlns:drd="${DRD}" identifier="M"><metadata><schema>QTI Package</schema><schemaversion>${version}</schemaversion></metadata><organizations/><resources><resource identifier="R1" type="imsqti_item_xmlv3p0" href="i.xml"><file href="i.xml"/><cpext:variant identifier="V1" identifierref="R2"><cpext:metadata><drd:accessForAllResource>${FIELDS.map(
    ([n, v]) => `<drd:${n}>${v}</drd:${n}>`,
  ).join(
    '',
  )}</drd:accessForAllResource></cpext:metadata></cpext:variant></resource><resource identifier="R2" type="webcontent" href="a.mp3"><file href="a.mp3"/></resource></resources></manifest>`;

const open = (): { pkg: cp.QtiPackage; messages: cp.PackageMessage[] } => {
  const r = cp.readPackage(
    new Map<string, Uint8Array>([
      ['imsmanifest.xml', cp.textToBytes(manifest('3.0.0'))],
      ['i.xml', cp.textToBytes('<x/>')],
      ['a.mp3', new Uint8Array([1])],
    ]),
  );
  return { pkg: r.package as cp.QtiPackage, messages: r.messages };
};
const expected = FIELDS.map(([name, value]) => ({ name, value }));

describe('AfA DRD in a CP 3.0.0 variant (impl§6.6, ADR 0015 addendum, ADR 0009)', () => {
  it('[cp-3.0.1:afa:accessForAllResource | cp-3.0.1:cpext:metadata | cp-3.0.1:afa:accessMode | cp-3.0.1:afa:accessModeAdapted | cp-3.0.1:afa:adaptationType | cp-3.0.1:afa:atInteroperable | cp-3.0.1:afa:controlFlexibility | cp-3.0.1:afa:displayTransformability | cp-3.0.1:afa:educationalComplexityOfAdaptation | cp-3.0.1:afa:hasAdaptation | cp-3.0.1:afa:hazard | cp-3.0.1:afa:isAdaptationOf | cp-3.0.1:afa:languageOfAdaptation | cp-3.0.1:afa:adaptationDetail | cp-3.0.1:afa:adaptationMediaType | cp-3.0.1:afa:apiInteroperable | cp-3.0.1:afa:educationalLevelOfAdaptation | cp-3.0.1:afa:isFullAdaptationOf | cp-3.0.1:afa:isPartialAdaptationOf] impl§6.6: opening a 3.0.0 package keeps the variant in memory, with every DRD element, and says so', () => {
    const { pkg, messages } = open();
    expect(messages.map((m) => m.code)).toContain('cp.variant-present');
    const variants = cp.getResources(pkg.manifest.root)[0]?.variants ?? [];
    expect(variants).toHaveLength(1);
    const leaves = (variants[0] as XmlElement).children
      .flatMap((c) => (c.kind === 'element' ? c.children : []))
      .flatMap((c) => (c.kind === 'element' ? c.children : []))
      .flatMap((c) => (c.kind === 'element' ? [c.name] : []));
    expect(leaves).toEqual(FIELDS.map(([n]) => n));
  });

  it('[cp-3.0.1:afa:accessForAllResource | cp-3.0.1:cpext:metadata | cp-3.0.1:afa:accessMode | cp-3.0.1:afa:accessModeAdapted | cp-3.0.1:afa:adaptationType | cp-3.0.1:afa:atInteroperable | cp-3.0.1:afa:controlFlexibility | cp-3.0.1:afa:displayTransformability | cp-3.0.1:afa:educationalComplexityOfAdaptation | cp-3.0.1:afa:hasAdaptation | cp-3.0.1:afa:hazard | cp-3.0.1:afa:isAdaptationOf | cp-3.0.1:afa:languageOfAdaptation | cp-3.0.1:afa:adaptationDetail | cp-3.0.1:afa:adaptationMediaType | cp-3.0.1:afa:apiInteroperable | cp-3.0.1:afa:educationalLevelOfAdaptation | cp-3.0.1:afa:isFullAdaptationOf | cp-3.0.1:afa:isPartialAdaptationOf] impl§6.6: the upgrade to 3.0.1 names every DRD value it has to drop', () => {
    const up = cp.upgradeManifest(cp.parseManifest(manifest('3.0.0')));
    expect(up.messages.find((m) => m.code === 'cp.variant-dropped')?.params).toMatchObject({
      resource: 'R1',
      variants: 'V1',
      variantOf: 'R2',
      fields: FIELDS.map(([n, v]) => `${n}=${v}`).join('; '),
    });
  });

  it('[cp-3.0.1:afa:accessForAllResource | cp-3.0.1:cpext:metadata | cp-3.0.1:afa:accessMode | cp-3.0.1:afa:accessModeAdapted | cp-3.0.1:afa:adaptationType | cp-3.0.1:afa:atInteroperable | cp-3.0.1:afa:controlFlexibility | cp-3.0.1:afa:displayTransformability | cp-3.0.1:afa:educationalComplexityOfAdaptation | cp-3.0.1:afa:hasAdaptation | cp-3.0.1:afa:hazard | cp-3.0.1:afa:isAdaptationOf | cp-3.0.1:afa:languageOfAdaptation | cp-3.0.1:afa:adaptationDetail | cp-3.0.1:afa:adaptationMediaType | cp-3.0.1:afa:apiInteroperable | cp-3.0.1:afa:educationalLevelOfAdaptation | cp-3.0.1:afa:isFullAdaptationOf | cp-3.0.1:afa:isPartialAdaptationOf] impl§6.6: the save report lists every DRD value, the 3.0.1 manifest does not hold them, and the open package is not changed', () => {
    const { pkg } = open();
    const report = cp.saveReport(pkg);
    expect(report.lost.variants).toEqual([
      { resource: 'R1', variants: ['V1'], variantOf: ['R2'], fields: expected },
    ]);
    expect(report.messages.map((m) => m.code)).toContain('cp.report.variant-lost');
    const out = cp.bytesToText(cp.writePackage(pkg).files.get('imsmanifest.xml') as Uint8Array);
    expect(out).not.toContain('variant');
    expect(out).not.toContain('accessForAllResource');
    expect(out).toContain('<schemaversion>3.0.1</schemaversion>');
    expect(cp.getResources(pkg.manifest.root)[0]?.variants).toHaveLength(1);
  });
});
