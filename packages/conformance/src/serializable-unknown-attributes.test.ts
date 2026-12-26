import { describe, expect } from 'vitest';
import { checkSerializable, parseDocument } from '@qti3-editor/qti-model';
import { ASI } from './fixtures';
import { skipWithoutSpec, specTest } from './index';
import { validateQti } from './validator';

/**
 * `checkSerializable` (the editor's guard in front of the serializer, ADR 0013) must refuse an
 * attribute where the XSD refuses it: a simple-typed element such as `qti-minimum-length` has no
 * attributes at all, and a `##other` wildcard (`qti-custom-operator`) takes only prefixed ones.
 * Xerces rejects both (libxml2 only the first, in every position); the check used to let them pass.
 */
const item = (inner: string, after = ''): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${ASI}" identifier="i" title="t" time-dependent="false" xml:lang="en">
  ${inner}
  <qti-item-body><p>x</p></qti-item-body>
  ${after}
</qti-assessment-item>`;

const rule = (minAttrs = ''): string =>
  item(`<qti-companion-materials-info>
    <qti-rule><qti-description>Ruler</qti-description><qti-rule-system-si>
      <qti-minimum-length${minAttrs}>5</qti-minimum-length>
      <qti-major-increment unit="Centimeter">1</qti-major-increment>
    </qti-rule-system-si></qti-rule></qti-companion-materials-info>`);

const custom = (attrs = ''): string =>
  item(
    '<qti-outcome-declaration identifier="S" cardinality="single" base-type="float"/>',
    `<qti-response-processing><qti-set-outcome-value identifier="S">
      <qti-custom-operator class="c" definition="d"${attrs}/>
    </qti-set-outcome-value></qti-response-processing>`,
  );

const issues = (xml: string): string[] =>
  checkSerializable(parseDocument(xml))
    .filter((p) => p.messageKey.endsWith('unknown-attribute'))
    .map((p) => `${p.location.steps.at(-1)?.name ?? ''}@${String(p.params['attribute'])}`);

describe.skipIf(skipWithoutSpec('xsd'))(
  'checkSerializable agrees with the XSD on unknown attributes',
  () => {
    specTest(
      'info§5.127.1#DataAttribute_SIRuleSystem_qti-minimum-length',
      'a simple-typed element (qti-minimum-length) takes no attribute: XSD and check both refuse',
      async () => {
        expect((await validateQti(rule())).valid).toBe(true);
        expect(issues(rule())).toEqual([]);
        const bad = rule(' unit="Centimeter"');
        const xsd = await validateQti(bad);
        expect(xsd.valid).toBe(false);
        expect(xsd.errors.map((e) => e.message).join('\n')).toMatch(/unit/);
        expect(issues(bad)).toEqual(['qti-minimum-length@unit']);
      },
    );

    specTest(
      'info§5.37#Data_CustomOperator',
      'a ##other wildcard refuses an unprefixed attribute (Xerces does; libxml2 not in every position)',
      async () => {
        expect((await validateQti(custom())).valid).toBe(true);
        expect(issues(custom())).toEqual([]);
        // Xerces: "Attribute 'zz-unknown' is not allowed to appear in element 'qti-custom-operator'".
        // The XSD says ##other (only attributes of another namespace); libxml2 lets this one pass.
        expect(issues(custom(' zz-unknown="1"'))).toEqual(['qti-custom-operator@zz-unknown']);
        expect(issues(custom(' xmlns:x="urn:x" x:extra="1"'))).toEqual([]);
      },
    );

    specTest(
      'info§5.36#Data_CustomInteraction',
      'qti-custom-interaction takes a data-* attribute: XSD and check both accept (##other added to the ##any of its base)',
      async () => {
        const xml = item(
          '<qti-response-declaration identifier="R" cardinality="single" base-type="string"/>',
        ).replace(
          '<p>x</p>',
          '<div><qti-custom-interaction response-identifier="R" data-pci-height="620px"/></div>',
        );
        expect((await validateQti(xml)).valid).toBe(true);
        expect(issues(xml)).toEqual([]);
      },
    );
  },
);
