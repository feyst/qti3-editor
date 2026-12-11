import { describe, expect, it } from 'vitest';
import { cp, parseItem, writePackage, type XmlElement } from '../src';
import { validateXsd } from './helpers/validate';

const ASI = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (attrs: string): string =>
  `<qti-assessment-item xmlns="${ASI}" identifier="q" title="Q" adaptive="false" time-dependent="false" ${attrs}><qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;

describe('qtim:toolName and qtim:toolVersion (md§2.4, String256 md§2.5.1)', () => {
  it('[md-3.0:qtim:toolName | md-3.0:qtim:toolVersion] md§2.5.1#Derived_String256: derived from tool-name and tool-version of the item, cut at 256 characters', () => {
    const md = cp.deriveQtiMetadata(
      parseItem(item(`tool-name="Editor" tool-version="${'1'.repeat(300)}"`)).root,
    );
    expect(md.toolName).toBe('Editor');
    expect(md.toolVersion).toBe('1'.repeat(256));
  });

  it('[md-3.0:qtim:toolName | md-3.0:qtim:toolVersion] md§2.5.1#Derived_String256: an item without them gives no element', () => {
    const md = cp.deriveQtiMetadata(parseItem(item('')).root);
    expect(md).not.toHaveProperty('toolName');
    expect(md).not.toHaveProperty('toolVersion');
  });

  it('[md-3.0:qtim:toolName | md-3.0:qtim:toolVersion] md§2.5.1#Derived_String256: written in schema order before toolVendor, read back, and the manifest is XSD-valid', async () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    const doc = parseItem(item('tool-name="Editor" tool-version="1.2"'));
    cp.addItem(pkg, doc, { path: 'q.xml', lom: false, manual: { toolVendor: 'Acme' } });
    const xml = cp.bytesToText(writePackage(pkg).files.get('imsmanifest.xml') as Uint8Array);
    const at = (n: string): number => xml.indexOf(`<qtim:${n}>`);
    expect(at('scoringMode') === -1 || at('scoringMode') < at('toolName')).toBe(true);
    expect(at('toolName')).toBeGreaterThan(-1);
    expect(at('toolName')).toBeLessThan(at('toolVersion'));
    expect(at('toolVersion')).toBeLessThan(at('toolVendor'));
    expect(xml).toContain('<qtim:toolName>Editor</qtim:toolName>');
    expect(xml).toContain('<qtim:toolVersion>1.2</qtim:toolVersion>');
    expect((await validateXsd({ m: xml })).m).toMatchObject({ valid: true, schema: 'cp-3.0.1' });
    const back = cp.readPackage(new Map([['imsmanifest.xml', cp.textToBytes(xml)]]))
      .package as cp.QtiPackage;
    const meta = cp
      .getResources(back.manifest.root)[0]
      ?.element.children.find(
        (c): c is XmlElement => c.kind === 'element' && c.name === 'metadata',
      );
    const q = meta?.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qtiMetadata',
    ) as XmlElement;
    expect(cp.readQtiMetadata(q)).toMatchObject({
      toolName: 'Editor',
      toolVersion: '1.2',
      toolVendor: 'Acme',
    });
  });

  it('[md-3.0:qtim:toolName | md-3.0:qtim:toolVersion] md§2.4 (ADR 0015): a value that differs from the item is a warning, one only in the metadata is not', () => {
    const derived = cp.deriveQtiMetadata(parseItem(item('tool-name="Editor"')).root);
    const found: cp.QtiMetadata = {
      interactionType: [],
      scoringMode: [],
      toolName: 'Other',
      toolVersion: '9',
    };
    const fields = cp.checkQtiMetadata(found, derived, 'R').map((m) => m.params?.['field']);
    expect(fields).toEqual(['toolName']);
  });

  it('[md-3.0:qtim:toolName | md-3.0:qtim:toolVersion] md§2.4: read from a qtiMetadata element, with the text trimmed', () => {
    const md = cp.readQtiMetadata(
      cp.qtiMetadataElement({
        interactionType: [],
        scoringMode: [],
        toolName: ' Editor ',
        toolVersion: '2',
      }),
    );
    expect(md).toMatchObject({ toolName: 'Editor', toolVersion: '2' });
  });
});
