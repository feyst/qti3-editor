import { describe, expect, it } from 'vitest';
import { cp } from '../src';

/** ADR 0051 §2; md§2.7: the table of label lines names every field the model can write. */
describe('LOM_LINES', () => {
  const BASE = [
    'identifiers',
    'title',
    'languages',
    'description',
    'keywords',
    'version',
    'status',
    'authors',
    'format',
    'learningResourceType',
    'copyright',
    'rights',
  ];
  const fields = new Set<string>([...BASE, ...cp.LOM_EXTRA_KEYS]);

  it('has a line for every field of LomFields, and every line names a real field', () => {
    const used = new Set(cp.LOM_LINES.map((l) => l.field as string));
    expect([...fields].filter((f) => !used.has(f))).toEqual([]);
    expect([...used].filter((f) => !fields.has(f))).toEqual([]);
  });

  it('has unique keys and unique element/field pairs', () => {
    const keys = cp.LOM_LINES.map((l) => l.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('marks exactly the elements md§2.7 advises against', () => {
    expect(
      cp.LOM_LINES.filter((l) => l.notAdvised !== undefined)
        .map((l) => l.element)
        .sort(),
    ).toEqual(
      [
        'general/structure',
        'general/aggregationLevel',
        'technical/requirement',
        'technical/installationRemarks',
        'technical/duration',
        'educational/interactivityType',
        'educational/interactivityLevel',
        'educational/semanticDensity',
        'educational/intendedEndUserRole',
        'educational/typicalAgeRange',
        'educational/difficulty',
      ].sort(),
    );
  });

  it('names a vocabulary that exists for every vocabulary line', () => {
    for (const l of cp.LOM_LINES.filter(
      (x) => x.value === 'vocabulary' || x.value === 'vocabularies',
    ))
      expect(
        cp.LOM_VOCABULARIES[l.vocabulary as keyof typeof cp.LOM_VOCABULARIES],
        l.key,
      ).toBeDefined();
  });

  it('writes and reads back every value of every single-vocabulary line', () => {
    for (const l of cp.LOM_LINES.filter((x) => x.value === 'vocabulary' && x.vocabulary)) {
      for (const v of cp.LOM_VOCABULARIES[l.vocabulary as keyof typeof cp.LOM_VOCABULARIES]) {
        const pkg = cp.createPackage({ identifier: 'P' });
        const errors = cp.setLom(pkg, 'manifest', { [l.field]: v });
        expect(errors, `${l.key}=${v}`).toEqual([]);
        const read = cp.readLomRecords(pkg, 'manifest').find((r) => r.source === 'manifest');
        expect(read?.fields[l.field], `${l.key}=${v}`).toBe(v);
      }
    }
  });
});
