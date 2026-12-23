import { describe, expect } from 'vitest';
import { cp, parseDocument, serializeXml } from '@qti3-editor/qti-model';
import {
  attributeRoundTripCases,
  checkAttributeRoundTrip,
  runAttributeRoundTrip,
  type AttributeRoundTripCase,
} from './attribute-roundtrip';
import { loadMatrix } from './coverage';
import { skipWithoutSpec } from './paths';
import { specTest } from './spec-test';
import { syntheticDocumentWith } from './synthetic';
import { validateQti } from './validator';

// Layer 2 of 06-teststrategie: every attribute row of the areas below, with a valid value from its XSD type,
// is valid, survives parse and serialize and stays canonically equal. One test per matrix row.
runAttributeRoundTrip(attributeRoundTripCases('item'));
runAttributeRoundTrip(attributeRoundTripCases('stimulus'));
runAttributeRoundTrip(attributeRoundTripCases('feedback'));
runAttributeRoundTrip(attributeRoundTripCases('templates'));
runAttributeRoundTrip(attributeRoundTripCases('toets'));
runAttributeRoundTrip(attributeRoundTripCases('rp-expressies'));
runAttributeRoundTrip(attributeRoundTripCases('catalog-toegankelijkheid'));
runAttributeRoundTrip(attributeRoundTripCases('interacties'));
runAttributeRoundTrip(attributeRoundTripCases('inhoud'));
runAttributeRoundTrip(attributeRoundTripCases('packaging-metadata'));
// The manifest through the package code of the model (what Save of a package writes).
runAttributeRoundTrip(attributeRoundTripCases('packaging-metadata'), {
  via: 'manifest-writer',
  roundTrip: (xml) => cp.writeManifest(cp.parseManifest(xml)).xml,
});

const adaptive = attributeRoundTripCases('item').find(
  (c) => c.id === 'asi-3.0.1:qti-assessment-item/@adaptive',
) as AttributeRoundTripCase;
const roundTrip = (xml: string): string => serializeXml(parseDocument(xml));
const problemsOf = async (
  c: AttributeRoundTripCase,
  through?: (xml: string) => string,
): Promise<string> => {
  const r = await checkAttributeRoundTrip([c], through);
  return (r.get(c.id)?.problems ?? ['no outcome']).join('\n');
};

describe('the attribute round trip itself', () => {
  specTest(
    'info§4.1#Root_AssessmentItem',
    'there is a case for every attribute row of the matrix, with the row id as its id',
    () => {
      const rows = loadMatrix().rows.filter((r) => r.kind === 'attribute');
      const cases = attributeRoundTripCases();
      expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
      expect(cases.map((c) => c.id).sort()).toEqual(rows.map((r) => r.id).sort());
      for (const c of cases) if (c.skip === undefined) expect(c.root, c.id).toBeDefined();
      for (const c of cases)
        if (c.skip !== undefined) expect(c.skip.length, c.id).toBeGreaterThan(10);
    },
  );

  describe.skipIf(skipWithoutSpec('xsd'))('it notices what goes wrong', () => {
    specTest(
      'info§4.1#Root_AssessmentItem',
      'a value the XSD does not allow is reported',
      async () => {
        expect(await problemsOf({ ...adaptive, value: 'maybe' })).toMatch(
          /not valid against the XSD/,
        );
      },
    );

    specTest(
      'info§4.1#Root_AssessmentItem',
      'an attribute that the round trip drops is reported',
      async () => {
        expect(
          await problemsOf(adaptive, (x) => roundTrip(x).replace(/ adaptive="[^"]*"/, '')),
        ).toMatch(/after the round trip/);
      },
    );

    specTest(
      'info§4.1#Root_AssessmentItem',
      'an attribute that the round trip changes is reported',
      async () => {
        const flip = (x: string): string =>
          roundTrip(x).replace(
            / adaptive="(true|false)"/,
            (_m, v: string) => ` adaptive="${v === 'true' ? 'false' : 'true'}"`,
          );
        expect(await problemsOf(adaptive, flip)).toMatch(/after the round trip/);
      },
    );

    specTest(
      'info§4.1#Root_AssessmentItem',
      'a document that changes in another place is reported',
      async () => {
        expect(
          await problemsOf(adaptive, (x) =>
            roundTrip(x).replace(/ title="[^"]*"/, ' title="changed"'),
          ),
        ).toMatch(/canonical/);
      },
    );

    specTest(
      'info§4.1#Root_AssessmentItem',
      'a value of an enumeration that the round trip changes, other than the first one tried, is reported',
      async () => {
        const role = attributeRoundTripCases('inhoud').find((c) => c.id === 'asi-3.0.1:p/@role');
        expect(role?.values?.length).toBeGreaterThan(10);
        const c = role as AttributeRoundTripCase;
        const last = c.values?.[c.values.length - 2] ?? '';
        const bad = (x: string): string =>
          roundTrip(x).replace(`role="${last}"`, 'role="presentation"');
        expect(await problemsOf(c)).toBe('');
        expect(await problemsOf(c, bad)).toMatch(/after the round trip/);
      },
    );

    // The strict wildcards are skipped by name (STRICT_WILDCARD); this is the XSD fact behind that list.
    specTest(
      'info§10.1#Extensions',
      'a foreign attribute is valid on a type with a lax wildcard and not on one with a strict wildcard',
      async () => {
        const foreign = [
          { name: 'xmlns:rt', value: 'urn:example:rt' },
          { name: 'rt:roundtrip', value: 'v' },
        ];
        const lax = syntheticDocumentWith('qti-custom-interaction', undefined, foreign);
        const strict = syntheticDocumentWith('qti-selection', undefined, foreign);
        expect((await validateQti(lax?.document.xml ?? '')).valid).toBe(true);
        expect((await validateQti(strict?.document.xml ?? '')).valid).toBe(false);
      },
    );
  });
});
