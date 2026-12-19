import { describe, expect, it } from 'vitest';
import { parseDocument, parseItem, QTI_ASI_NAMESPACE, serializeXml } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * Attributes without behaviour of their own in the engine (labels, classes, tool data,
 * informational text) must survive a read and write unchanged and stay XSD-valid. Each test names
 * the spec paragraphs of the attributes it carries.
 */
const NS = QTI_ASI_NAMESPACE;

const written: Record<string, string> = {};

function roundTrips(xml: string, name: string, validate = true): void {
  const out = serializeXml(parseDocument(xml));
  const again = serializeXml(parseDocument(out));
  expect(again).toBe(out);
  for (const attr of xml.matchAll(/\s([\w:-]+)="([^"]*)"/g)) {
    if (attr[1] === 'xmlns' || attr[1]?.startsWith('xmlns:')) continue;
    expect(out, `${attr[1] ?? ''}="${attr[2] ?? ''}" kept`).toContain(
      `${attr[1] ?? ''}="${attr[2] ?? ''}"`,
    );
  }
  // The XSD's wildcard for foreign attributes is strict: it only accepts declared ones.
  if (validate) written[name] = out;
}

describe('attributes that are kept as they are', () => {
  it('[info§4.4.3#RootCharacteristic_AssessmentTest.Attr_class | info§4.4.4#RootCharacteristic_AssessmentTest.Attr_tool-name | info§4.4.5#RootCharacteristic_AssessmentTest.Attr_tool-version | info§4.4.6#RootCharacteristic_AssessmentTest.Attr_dataExtension | info§5.159.3#DataCharacteristic_TestPart.Attr_class | info§5.159.6#DataCharacteristic_TestPart.Attr_dataExtension | info§4.2.5#RootCharacteristic_AssessmentSection.Attr_class | info§4.2.8#RootCharacteristic_AssessmentSection.Attr_dataExtension | info§5.6.4#DataCharacteristic_AssessmentItemRef.Attr_class | info§5.6.7#DataCharacteristic_AssessmentItemRef.Attr_dataExtension | info§7.5.2#DerivedCharacteristic_AssessmentSectionRef.Attr_class | info§7.5.4#DerivedCharacteristic_AssessmentSectionRef.Attr_dataExtension] a test with class, tool name and version and data-* on the test, part, section, item reference and section reference', () => {
    roundTrips(
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="t" class="a b" tool-name="editor" tool-version="1.2" data-owner="x">
        <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual" class="pc" data-p="1">
          <qti-assessment-section identifier="S" title="S" visible="true" class="sc" data-s="2">
            <qti-assessment-item-ref identifier="q" href="q.xml" class="ic" data-i="3" category="x y"/>
          </qti-assessment-section>
          <qti-assessment-section-ref identifier="R" href="r.xml" class="rc" data-r="4"/>
        </qti-test-part>
      </qti-assessment-test>`,
      'test.xml',
    );
  });

  it('[info§5.159.1#DataCharacteristic_TestPart.Attr_identifier | info§5.6.6#DataCharacteristic_AssessmentItemRef.Attr_category | info§5.6.2#DataCharacteristic_AssessmentItemRef.Attr_required | info§5.6.3#DataCharacteristic_AssessmentItemRef.Attr_fixed | info§4.2.3#RootCharacteristic_AssessmentSection.Attr_fixed] identifier, category, required and fixed are written back as they were read', () => {
    roundTrips(
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
        <qti-test-part identifier="P" navigation-mode="nonlinear" submission-mode="simultaneous">
          <qti-assessment-section identifier="S" title="S" visible="false" fixed="true" keep-together="false">
            <qti-assessment-item-ref identifier="q" href="q.xml" category="a b" required="true" fixed="true"/>
          </qti-assessment-section>
        </qti-test-part>
      </qti-assessment-test>`,
      'test2.xml',
    );
  });

  it('[info§5.3#Data_AdaptiveSelection | info§7.3#Derived_AdaptiveHref | info§7.3.1#DerivedCharacteristic_AdaptiveHref.Attr_identifier | info§7.3.2#DerivedCharacteristic_AdaptiveHref.Attr_href] an adaptive selection keeps its references to the engine, settings, usage data and metadata', () => {
    roundTrips(
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
        <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
          <qti-assessment-section identifier="S" title="S" visible="true">
            <qti-adaptive-selection>
              <qti-adaptive-engine-ref identifier="e" href="engine.xml"/>
              <qti-adaptive-settings-ref identifier="s" href="settings.xml"/>
              <qti-usagedata-ref identifier="u" href="usage.xml"/>
              <qti-metadata-ref identifier="m" href="metadata.xml"/>
            </qti-adaptive-selection>
          </qti-assessment-section>
        </qti-test-part>
      </qti-assessment-test>`,
      'adaptive.xml',
    );
  });

  it('[info§5.35.1#DataCharacteristic_CorrectResponse.Attr_interpretation | info§5.41.1#DataCharacteristic_DefaultValue.Attr_interpretation | info§4.5.11#RootCharacteristic_OutcomeDeclaration.Attr_variable-identifier-ref | info§5.79.1#DataCharacteristic_ItemBody.Attr_id | info§5.79.2#DataCharacteristic_ItemBody.Attr_class | info§5.79.3#DataCharacteristic_ItemBody.Attr_language | info§5.79.4#DataCharacteristic_ItemBody.Attr_label | info§5.79.5#DataCharacteristic_ItemBody.Attr_dir | info§5.79.6#DataCharacteristic_ItemBody.Attr_data-catalog-idref] an item keeps the interpretation of correct and default values, the variable an outcome derives from and the attributes of its body', () => {
    const xml = `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false">
      <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string">
        <qti-default-value interpretation="what the candidate starts with"><qti-value>x</qti-value></qti-default-value>
        <qti-correct-response interpretation="the capital of France"><qti-value>Paris</qti-value></qti-correct-response>
      </qti-response-declaration>
      <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float" variable-identifier-ref="RESPONSE"/>
      <qti-item-body id="body" class="main" xml:lang="nl" label="Body" dir="ltr" data-catalog-idref="cat"><p>x</p></qti-item-body>
    </qti-assessment-item>`;
    expect(parseItem(xml).root.name).toBe('qti-assessment-item');
    roundTrips(xml, 'item.xml');
  });

  it('[info§10.1#Extensions | info§5.129.1#DataCharacteristic_Selection.Attr_select | info§5.98.1#DataCharacteristic_Ordering.Attr_shuffle] attributes of another namespace on selection and ordering are kept next to select and shuffle', () => {
    roundTrips(
      `<qti-assessment-test xmlns="${NS}" xmlns:x="urn:example:ext" identifier="t" title="t">
        <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
          <qti-assessment-section identifier="S" title="S" visible="true">
            <qti-selection select="1" x:strategy="stratified"/>
            <qti-ordering shuffle="true" x:seed="42"/>
            <qti-assessment-item-ref identifier="q" href="q.xml"/>
          </qti-assessment-section>
        </qti-test-part>
      </qti-assessment-test>`,
      'ext.xml',
      false,
    );
  });

  it('[info§10.1#Extensions | info§5.129.1#DataCharacteristic_Selection.Attr_select | info§5.98.1#DataCharacteristic_Ordering.Attr_shuffle] xml:base, an attribute of a known schema, on selection and ordering is kept and XSD-valid', () => {
    roundTrips(
      `<qti-assessment-test xmlns="${NS}" identifier="t" title="t">
        <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
          <qti-assessment-section identifier="S" title="S" visible="true">
            <qti-selection select="1" xml:base="pool/"/>
            <qti-ordering shuffle="true" xml:base="pool/"/>
            <qti-assessment-item-ref identifier="q" href="q.xml"/>
          </qti-assessment-section>
        </qti-test-part>
      </qti-assessment-test>`,
      'xmlbase.xml',
    );
  });

  it('[asi-3.0.1] what was written is valid against the XSD (one run for all of the above)', async () => {
    const r = await validateXsd(written);
    expect(Object.keys(r).sort()).toEqual(Object.keys(written).sort());
    for (const [name, result] of Object.entries(r)) expect(result.errors, name).toEqual([]);
  });
});
