import { describe, expect, it } from 'vitest';
import { cp } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * A manifest that arrives without `metadata`, `schema` or `schemaversion` is written with them: the
 * CP 3.0.1 XSD requires `metadata` first in a manifest (ADR 0006: the editor writes 3.0.1).
 */
const CP_NS = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscp_v1p1';
const manifest = (metadata: string): string =>
  `<manifest xmlns="${CP_NS}" identifier="M">${metadata}<organizations/><resources/></manifest>`;
const saved = (xml: string): { text: string; messages: cp.PackageMessage[] } => {
  const read = cp.readPackage([['imsmanifest.xml', cp.textToBytes(xml)]]);
  const out = cp.writePackage(read.package as cp.QtiPackage);
  return {
    text: cp.bytesToText(out.files.get('imsmanifest.xml') as Uint8Array),
    messages: out.messages,
  };
};

describe('a manifest without schema information (impl§6.1, CP 3.0.1 XSD)', () => {
  it.each([
    ['no metadata at all', manifest('')],
    ['an empty metadata', manifest('<metadata/>')],
    [
      'a schema without schemaversion',
      manifest('<metadata><schema>QTI Package</schema></metadata>'),
    ],
    [
      'a schemaversion without schema',
      manifest('<metadata><schemaversion>3.0.1</schemaversion></metadata>'),
    ],
  ])(
    '%s: is written with schema "QTI Package" and schemaversion 3.0.1, XSD-valid',
    async (_n, xml) => {
      const { text, messages } = saved(xml);
      expect(text).toContain('<schema>QTI Package</schema>');
      expect(text).toContain('<schemaversion>3.0.1</schemaversion>');
      expect(messages.some((m) => m.code === 'cp.upgraded.metadata-added')).toBe(true);
      const result = (await validateXsd({ m: text })).m;
      expect(result?.errors).toEqual([]);
    },
  );

  it('a complete manifest is written as it was: no message, schema kept', () => {
    const { text, messages } = saved(
      manifest(
        '<metadata><schema>QTI Package</schema><schemaversion>3.0.1</schemaversion></metadata>',
      ),
    );
    expect(messages.some((m) => m.code === 'cp.upgraded.metadata-added')).toBe(false);
    expect(text.match(/<schema>/g)).toHaveLength(1);
  });

  it('a package metadata of another schema (QTI Test) keeps its schema name', () => {
    const { text } = saved(manifest('<metadata><schema>QTI Test</schema></metadata>'));
    expect(text).toContain('<schema>QTI Test</schema>');
    expect(text).toContain('<schemaversion>3.0.1</schemaversion>');
  });
});
