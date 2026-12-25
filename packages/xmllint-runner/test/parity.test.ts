import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { memoryPages as pages, validateXML } from 'xmllint-wasm';
import { describe, expect, it } from 'vitest';

// Tooling self-test (06-teststrategie: the tooling is tested, not the editor): no spec ref.
// ADR 0073: the compiled libxml2-wasm schema must give the verdict and the message of xmllint-wasm
// against the real ASI 3.0.1 schema. `spec/fetch.sh` puts that in spec/xsd.
process.env['XMLLINT_CACHE'] = '0';
const { loadSchemaSet, runXmllint } = await import('../src/index.mjs');

const xsdDir = join(dirname(fileURLToPath(import.meta.url)), '../../../spec/xsd');
const item = (body: string, pre = '') =>
  `<?xml version="1.0" encoding="UTF-8"?>${pre}<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="a" title="t" time-dependent="false"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

const VALID = {
  plain: item('<p>x</p>'),
  internalEntity: item('<p>&e;</p>', '<!DOCTYPE qti-assessment-item [<!ENTITY e "x">]>'),
  externalDtd: item('<p>x</p>', '<!DOCTYPE qti-assessment-item SYSTEM "http://x.invalid/a.dtd">'),
  ssml: item('<p><break xmlns="http://www.w3.org/2001/10/synthesis" time="1s"/></p>'),
};
const INVALID = {
  unknownElement: item('<foo/>'),
  twoErrors: item('<foo/><p bogus="1">x</p>'),
  duplicateId: item('<p id="a">x</p><p id="a">y</p>'),
  badId: item('<p id="1 a">x</p>'),
  badLang: item('<p xml:lang="not a lang">x</p>'),
  mathml: item('<p><math xmlns="http://www.w3.org/1998/Math/MathML"><mfoo/></math></p>'),
  wrongRoot: '<a/>',
  mismatch: item('<p>x</div>'),
  unclosed: item('<p>x'),
  duplicateAttribute: item('<p class="a" class="b">x</p>'),
  undefinedEntity: item('<p>&nbsp;</p>'),
  controlCharacter: item('<p>\u0001</p>'),
  empty: '',
};

describe('libxml2-wasm gives what xmllint-wasm gives', () => {
  it('has the same verdict and messages for every document of a fixed set', async () => {
    const { schema, preload } = loadSchemaSet(xsdDir, 'asi-3.0.1');
    const xml = Object.entries({ ...VALID, ...INVALID }).map(([name, contents]) => ({
      fileName: `${name}.xml`,
      contents,
    }));
    const job = {
      xml,
      schema,
      preload,
      initialMemoryPages: 256 * 16,
      maxMemoryPages: 2 * pages.GiB,
    };
    // Lines about a document; the closing "fails to validate" lines of xmllint name none.
    const byDocument = (errors: readonly { rawMessage: string; loc: unknown }[]) =>
      Object.fromEntries(
        xml.map(({ fileName }) => [
          fileName,
          errors
            .filter((e) => e.loc && e.rawMessage.startsWith(`${fileName}:`))
            .map((e) => e.rawMessage),
        ]),
      );
    const theirs = byDocument((await validateXML(job)).errors);
    const ours = byDocument((await runXmllint(job)).errors);
    expect(ours).toEqual(theirs);
    const refused = Object.keys(ours).filter((name) => (ours[name]?.length ?? 0) > 0);
    expect(refused).toEqual(Object.keys(INVALID).map((name) => `${name}.xml`));
  });
});
