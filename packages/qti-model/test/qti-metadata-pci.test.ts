import { describe, expect, it } from 'vitest';
import { cp, parseItem, type XmlElement } from '../src';
import { validateXsd } from './helpers/validate';

const ASI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const pciItem = (ids: readonly string[]): string =>
  `<qti-assessment-item xmlns="${ASI}" identifier="q" title="Q" adaptive="false" time-dependent="false">${ids
    .map(
      (_, i) =>
        `<qti-response-declaration identifier="R${String(i)}" cardinality="single" base-type="string"/>`,
    )
    .join('')}<qti-item-body>${ids
    .map(
      (id, i) =>
        `<qti-portable-custom-interaction response-identifier="R${String(i)}" custom-interaction-type-identifier="${id}" module="m${String(i)}"><qti-interaction-modules primary-configuration="c.js"><qti-interaction-module id="m${String(i)}" primary-path="m.js"/></qti-interaction-modules><qti-interaction-markup/></qti-portable-custom-interaction>`,
    )
    .join('')}</qti-item-body></qti-assessment-item>`;
const plainItem = `<qti-assessment-item xmlns="${ASI}" identifier="q" title="Q" adaptive="false" time-dependent="false"><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;

const stored = (pkg: cp.QtiPackage): cp.QtiMetadata => {
  const res = cp.getResources(pkg.manifest.root)[0] as cp.ResourceInfo;
  const meta = res.element.children.find(
    (c): c is XmlElement => c.kind === 'element' && c.name === 'metadata',
  ) as XmlElement;
  return cp.readQtiMetadata(
    meta.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qtiMetadata',
    ) as XmlElement,
  );
};

describe('portableCustomInteractionContext (md§2.3.1.5, md§2.4.1; info§5.106.1)', () => {
  it('[md-3.0:qtim:customTypeIdentifier | md-3.0:qtim:portableCustomInteractionContext] md§2.4.1.1: customTypeIdentifier comes from @custom-interaction-type-identifier of the first PCI', () => {
    const md = cp.deriveQtiMetadata(parseItem(pciItem(['urn:graph', 'urn:other'])).root);
    expect(md.portableCustomInteractionContext).toEqual({ customTypeIdentifier: 'urn:graph' });
  });

  it('[md-3.0:qtim:interactionKind | md-3.0:qtim:portableCustomInteractionContext] md§2.4.1.2: interactionKind is a manual free text next to the derived identifier', () => {
    const md = cp.deriveQtiMetadata(parseItem(pciItem(['urn:graph'])).root, {
      interactionKind: 'authoring',
    });
    expect(md.portableCustomInteractionContext).toEqual({
      customTypeIdentifier: 'urn:graph',
      interactionKind: 'authoring',
    });
  });

  it('[md-3.0:qtim:interactionKind | md-3.0:qtim:portableCustomInteractionContext] md§2.4.1.2: a value read from the package stays when nothing is given, is replaced by a new one, and is removed with an empty string', async () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const doc = parseItem(pciItem(['urn:graph']));
    const r = cp.addItem(pkg, doc, {
      path: 'q.xml',
      lom: false,
      manual: { interactionKind: 'authoring' },
    });
    cp.refreshItemMetadata(pkg, r.identifier, doc.root);
    expect(stored(pkg).portableCustomInteractionContext?.interactionKind).toBe('authoring');
    cp.refreshItemMetadata(pkg, r.identifier, doc.root, { interactionKind: 'scoring' });
    expect(stored(pkg).portableCustomInteractionContext).toEqual({
      customTypeIdentifier: 'urn:graph',
      interactionKind: 'scoring',
    });
    const out = cp.bytesToText(
      (await import('../src')).writePackage(pkg).files.get('imsmanifest.xml') as Uint8Array,
    );
    expect((await validateXsd({ m: out })).m).toMatchObject({ valid: true });
    cp.refreshItemMetadata(pkg, r.identifier, doc.root, { interactionKind: '' });
    expect(stored(pkg).portableCustomInteractionContext).toEqual({
      customTypeIdentifier: 'urn:graph',
    });
  });

  it('[md-3.0:qtim:interactionKind | md-3.0:qtim:portableCustomInteractionContext] md§2.4.1.2 (ADR 0013): a value read stays when the item has no PCI any more', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const withPci = parseItem(pciItem(['urn:graph']));
    const r = cp.addItem(pkg, withPci, {
      path: 'q.xml',
      lom: false,
      manual: { interactionKind: 'authoring' },
    });
    cp.refreshItemMetadata(pkg, r.identifier, parseItem(plainItem).root);
    expect(stored(pkg).portableCustomInteractionContext).toEqual({ interactionKind: 'authoring' });
    cp.refreshItemMetadata(pkg, r.identifier, parseItem(plainItem).root, { interactionKind: '' });
    expect(stored(pkg).portableCustomInteractionContext).toBeUndefined();
  });

  it('[md-3.0:qtim:interactionKind | md-3.0:qtim:portableCustomInteractionContext] md§2.4.1.2: set for several rows, a differing value is kept unless asked', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const a = cp.addItem(pkg, parseItem(pciItem(['urn:a'])), {
      path: 'a.xml',
      lom: false,
      manual: { interactionKind: 'authoring' },
    });
    const b = cp.addItem(
      pkg,
      parseItem(pciItem(['urn:b']).replace('identifier="q"', 'identifier="q2"')),
      { path: 'b.xml', lom: false },
    );
    const r = cp.setManualMetadataForRows(pkg, [a.identifier, b.identifier], {
      interactionKind: 'scoring',
    });
    expect(r.kept).toEqual([{ row: a.identifier, fields: ['interactionKind'] }]);
    expect(r.changed).toEqual([b.identifier]);
    const r2 = cp.setManualMetadataForRows(
      pkg,
      [a.identifier],
      { interactionKind: 'scoring' },
      { overwrite: true },
    );
    expect(r2.changed).toEqual([a.identifier]);
  });
});
