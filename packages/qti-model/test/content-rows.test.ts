import { describe, expect, it } from 'vitest';
import { parseDocument, QTI_ASI_NAMESPACE, serializeXml } from '../src';
import { validateXsd } from './helpers/validate';

/** Parameters, catalog cards and SSML are kept as written (lossless) and stay XSD-valid. */
const NS = QTI_ASI_NAMESPACE;
const SSML = 'http://www.w3.org/2001/10/synthesis';

const written: Record<string, string> = {};
function keeps(xml: string, name: string): string {
  const out = serializeXml(parseDocument(xml));
  expect(serializeXml(parseDocument(out))).toBe(out);
  for (const m of xml.matchAll(/\s([\w:-]+)="([^"]*)"/g)) {
    const a = m[1] ?? '';
    if (a === 'xmlns' || a.startsWith('xmlns:')) continue;
    expect(out, `${a} kept`).toContain(`${a}="${m[2] ?? ''}"`);
  }
  written[name] = out;
  return out;
}

describe('content attributes and elements are kept as they are', () => {
  it('[info§7.29.1#DerivedCharacteristic_Param.Attr_name | info§7.29.2#DerivedCharacteristic_Param.Attr_value | info§7.29.3#DerivedCharacteristic_Param.Attr_valuetype | info§7.29.4#DerivedCharacteristic_Param.Attr_type] an object with param elements keeps name, value, valuetype and type', () => {
    keeps(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">
        <qti-item-body><div><object data="a.swf" type="application/x-shockwave-flash" width="10" height="10"><param name="quality" value="high" valuetype="DATA"/><param name="src" value="a.swf" valuetype="REF" type="application/x-shockwave-flash"/></object></div></qti-item-body>
      </qti-assessment-item>`,
      'param.xml',
    );
  });

  it('[info§5.27.3#DataCharacteristic_CardEntry.Attr_dataExtension | info§5.63.1#DataCharacteristic_HTMLContent.Attr_language | info§5.63.2#DataCharacteristic_HTMLContent.Attr_dataExtension] a card entry and its html content keep data-* and the language', () => {
    keeps(
      `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">
        <qti-item-body><p data-catalog-idref="c1">word</p></qti-item-body>
        <qti-catalog-info><qti-catalog id="c1"><qti-card support="keyword-translation"><qti-card-entry xml:lang="es" data-source="glossary"><qti-html-content xml:lang="es" data-note="x"><p>palabra</p></qti-html-content></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>
      </qti-assessment-item>`,
      'card.xml',
    );
  });

  it('[info§2.13.2#SSML] SSML elements inside html content are kept, with their attributes and text', () => {
    const body = [
      '<ssml:s>One sentence.</ssml:s>',
      '<ssml:p>A paragraph.</ssml:p>',
      '<ssml:sub alias="A-nina">Anina</ssml:sub>',
      '<ssml:phoneme alphabet="ipa" ph="təˈmɑːtoʊ">tomato</ssml:phoneme>',
      '<ssml:say-as interpret-as="cardinal">12</ssml:say-as>',
      '<ssml:emphasis level="strong">careful</ssml:emphasis>',
      '<ssml:break time="500ms"/>',
      '<ssml:prosody rate="slow" pitch="low">slowly</ssml:prosody>',
      '<ssml:voice gender="female">a voice</ssml:voice>',
      '<ssml:audio src="a.mp3">fallback</ssml:audio>',
      '<ssml:mark name="m1"/>',
    ].join(' ');
    const out = keeps(
      `<qti-assessment-item xmlns="${NS}" xmlns:ssml="${SSML}" identifier="i" title="t" adaptive="false" time-dependent="false">
        <qti-item-body><p data-catalog-idref="c1">word</p></qti-item-body>
        <qti-catalog-info><qti-catalog id="c1"><qti-card support="spoken"><qti-html-content>${body}</qti-html-content></qti-card></qti-catalog></qti-catalog-info>
      </qti-assessment-item>`,
      'ssml.xml',
    );
    for (const name of [
      's',
      'p',
      'sub',
      'phoneme',
      'say-as',
      'emphasis',
      'break',
      'prosody',
      'voice',
      'audio',
      'mark',
    ])
      expect(out, name).toContain(`<ssml:${name}`);
    expect(out).toContain('ph="təˈmɑːtoʊ"');
  });

  it('[info§2.13.2#SSML] the speak element and the prefix the author chose survive', () => {
    const out = keeps(
      `<qti-assessment-item xmlns="${NS}" xmlns:sp="${SSML}" identifier="i" title="t" adaptive="false" time-dependent="false">
        <qti-item-body><p data-catalog-idref="c1">word</p></qti-item-body>
        <qti-catalog-info><qti-catalog id="c1"><qti-card support="spoken"><qti-html-content><sp:speak version="1.1" xml:lang="en">Hello</sp:speak></qti-html-content></qti-card></qti-catalog></qti-catalog-info>
      </qti-assessment-item>`,
      'speak.xml',
    );
    expect(out).toContain('<sp:speak');
  });

  it('[asi-3.0.1] what was written is valid against the XSD (one run for all of the above)', async () => {
    const r = await validateXsd(written);
    expect(Object.keys(r).sort()).toEqual(Object.keys(written).sort());
    for (const [name, result] of Object.entries(r)) expect(result.errors, name).toEqual([]);
  });
});
