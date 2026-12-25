import { describe, expect, it } from 'vitest';

// Tooling self-test (06-teststrategie: the tooling is tested, not the editor): no spec ref.
// The cache is off: every case reaches the validating child.
process.env['XMLLINT_CACHE'] = '0';
const { childCrashes, runXmllint } = await import('../src/index.mjs');

const SCHEMA = `<?xml version="1.0"?><xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:include schemaLocation="b.xsd"/><xs:element name="a" type="t"/></xs:schema>`;
const TYPES = `<?xml version="1.0"?><xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:simpleType name="t"><xs:restriction base="xs:string"><xs:maxLength value="3"/></xs:restriction></xs:simpleType></xs:schema>`;
const schema = [{ fileName: 's.xsd', contents: SCHEMA }];
const preload = [{ fileName: 'b.xsd', contents: TYPES }];
const validate = (...docs: string[]) =>
  runXmllint({
    xml: docs.map((contents, i) => ({ fileName: `doc${String(i)}.xml`, contents })),
    schema,
    preload,
  });
const messages = async (doc: string) => (await validate(doc)).errors.map((e) => e.rawMessage);

describe('validating child', () => {
  it('compiles a schema with its includes and words the errors as xmllint does', async () => {
    const r = await validate('<a>abc</a>', '<a>abcd</a>', '<b/>');
    expect(r.valid).toBe(false);
    expect(r.errors.map((e) => e.loc?.fileName)).toEqual(['doc1.xml', 'doc2.xml']);
    expect(r.errors[0]?.rawMessage).toMatch(/^doc1\.xml:1: Schemas validity error : .*maxLength/);
    expect((await validate('<a>x</a>')).valid).toBe(true);
  });

  it('never passes a document that does not parse', async () => {
    for (const doc of ['', '<a>', '<a>&nope;</a>', '<a x:y="1">x</a>']) {
      const errors = await messages(doc);
      expect(errors[0], doc).toMatch(/^doc0\.xml:\d+: parser error : /);
    }
  });

  it('validates what an internal entity stands for', async () => {
    const dtd = (value: string) => `<!DOCTYPE a [<!ENTITY e "${value}">]><a>&e;</a>`;
    expect(await messages(dtd('x'))).toEqual([]);
    expect(await messages(dtd('xxxx'))).toHaveLength(1);
  });

  it('throws for a schema that does not compile, and keeps working', async () => {
    const broken = runXmllint({
      xml: [{ fileName: 'a.xml', contents: '<a/>' }],
      schema: [{ fileName: 'broken.xsd', contents: '<a/>' }],
    });
    await expect(broken).rejects.toThrow();
    expect((await validate('<a>y</a>')).valid).toBe(true);
    expect(childCrashes.count).toBe(0);
  });
});
