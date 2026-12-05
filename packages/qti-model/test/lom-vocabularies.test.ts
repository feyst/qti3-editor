import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cp } from '../src';

const STRICT = new URL(
  '../../../spec/xsd/purl.imsglobal.org/spec/md/v1p3/schema/xsd/imsmd_strict_v1p3p2.xsd',
  import.meta.url,
);

/** The enumerations of the strict LOM binding, by the name of the type that holds them. */
function enumerations(): Map<string, string[]> {
  const xml = readFileSync(STRICT, 'utf8');
  const out = new Map<string, string[]>();
  const types = xml.matchAll(
    /<xs:(?:simpleType|complexType)\s+name="([^"]+)"[^>]*>((?:(?!<xs:(?:simpleType|complexType)\s+name=)[\s\S])*?)<\/xs:(?:simpleType|complexType)>/g,
  );
  for (const t of types) {
    const values = [...(t[2] ?? '').matchAll(/enumeration value="([^"]*)"/g)].map(
      (m) => m[1] ?? '',
    );
    if (values.length > 0) out.set(t[1] ?? '', values);
  }
  return out;
}

describe('LOM_VOCABULARIES against the strict LOM binding (md§2.7)', () => {
  const strict = enumerations();
  const table: Array<[keyof typeof cp.LOM_VOCABULARIES, string]> = [
    ['status', 'Status.Type'],
    ['roleLifeCycle', 'RoleLifeCycle.Type'],
    ['roleMetaMetadata', 'RoleMetaMetadata.Type'],
    ['structure', 'Structure.Type'],
    ['aggregationLevel', 'AggregationLevel.Type'],
    ['requirementType', 'Type.Type'],
    ['requirementName', 'Name.Type'],
    ['interactivityType', 'InteractivityType.Type'],
    ['learningResourceType', 'LearningResourceType.Type'],
    ['interactivityLevel', 'InteractivityLevel.Type'],
    ['semanticDensity', 'SemanticDensity.Type'],
    ['intendedEndUserRole', 'IntendedEndUserRole.Type'],
    ['context', 'Context.Type'],
    ['difficulty', 'Difficulty.Type'],
    ['cost', 'Cost.Type'],
    ['copyrightAndOtherRestrictions', 'CopyrightAndOtherRestrictions.Type'],
    ['relationKind', 'Kind.Type'],
    ['purpose', 'Purpose.Type'],
  ];

  it.each(table)('%s is the enumeration of %s', (key, type) => {
    expect(strict.get(type)).toBeDefined();
    expect([...cp.LOM_VOCABULARIES[key]]).toEqual(strict.get(type));
  });

  it('lists every enumeration of the strict binding', () => {
    expect([...strict.keys()].toSorted()).toEqual(table.map(([, t]) => t).toSorted());
  });
});
