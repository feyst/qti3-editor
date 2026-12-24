// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { cleanup, fireEvent, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import '../../controls'; // registers the texts of the shell before the label's own
import { Label } from './Label';
import { LabelForMany } from './LabelForMany';
import { buildPackage, mount, resourceOf } from './testkit';

/**
 * The values the label offers for a LOM vocabulary are values of that vocabulary. The CP 3.0.1 XSD
 * imports the loose LOM binding, which checks no vocabulary; the source of the values is therefore
 * the strict binding of the same version (IMS Meta-data 1.3.2, `imsmd_strict_v1p3p2.xsd`, source
 * `lom-strict-1.3.2` in spec/sources.json), plus the QTI profile `md§2.7.5.1`: learningResourceType
 * only `exercise` or `questionnaire`, `self assessment` and `exam` are forbidden.
 */

afterEach(cleanup);

/** The repository root: the first directory up from the working directory that has spec/sources.json. */
function repoRoot(): string {
  let dir = process.cwd();
  while (!existsSync(join(dir, 'spec', 'sources.json'))) {
    const up = dirname(dir);
    if (up === dir) throw new Error('no spec/sources.json above the working directory');
    dir = up;
  }
  return dir;
}

const STRICT_LOM = join(
  repoRoot(),
  'spec/xsd/purl.imsglobal.org/spec/md/v1p3/schema/xsd/imsmd_strict_v1p3p2.xsd',
);

/** The enumerated values of each complex type of the strict binding (`Status.Type` → draft, final, …). */
function vocabularies(): Map<string, string[]> {
  const xsd = readFileSync(STRICT_LOM, 'utf8');
  const out = new Map<string, string[]>();
  for (const m of xsd.matchAll(/<xs:complexType name="([^"]+)"[\s\S]*?<\/xs:complexType>/g)) {
    const values = [...m[0].matchAll(/<xs:enumeration value="([^"]*)"/g)].map((v) => v[1] ?? '');
    if (values.length > 0 && m[1]) out.set(m[1], values);
  }
  return out;
}

/** The non-empty option values of the select with this control id. */
function offered(id: string): string[] {
  const el = document.querySelector(`select[data-control-id="${id}"]`);
  if (!el) throw new Error(`no select ${id}`);
  return [...el.querySelectorAll('option')].map((o) => o.value).filter((v) => v !== '');
}

describe('LOM vocabularies of the label (strict LOM 1.3.2 binding, md§2.7)', () => {
  const vocab = vocabularies();

  it('reads the vocabularies from the strict binding', () => {
    expect(vocab.get('Status.Type')).toEqual(['draft', 'final', 'revised', 'unavailable']);
    expect(vocab.get('CopyrightAndOtherRestrictions.Type')).toEqual(['yes', 'no']);
    expect(vocab.get('LearningResourceType.Type')).toContain('exercise');
  });

  it('offers only LOMv1.0 values for Status, Kind and Copyright applies (md§2.7.2.2, §2.7.5.1, §2.7.6.2)', () => {
    const pkg = buildPackage();
    mount(pkg, (p, edit) => (
      <Label pkg={p} owner={{ resource: resourceOf(pkg, 'items/q1.xml') }} edit={edit} />
    ));
    expect(offered('label.status')).toEqual(vocab.get('Status.Type'));
    for (const v of offered('label.copyright'))
      expect(vocab.get('CopyrightAndOtherRestrictions.Type')).toContain(v);
    // md§2.7.5.1: "only the values exercise or questionnaire should be used to describe an item".
    expect(offered('label.kind')).toEqual(['exercise', 'questionnaire']);
    for (const v of offered('label.kind'))
      expect(vocab.get('LearningResourceType.Type')).toContain(v);
  });

  it('offers the vocabulary of the strict binding for every choice line of More lines', () => {
    const pkg = buildPackage();
    mount(pkg, (p, edit) => (
      <Label pkg={p} owner={{ resource: resourceOf(pkg, 'items/q1.xml') }} edit={edit} />
    ));
    const lines: ReadonlyArray<readonly [string, string, string]> = [
      ['structure', 'Structure', 'Structure.Type'],
      ['aggregationLevel', 'Size of the whole', 'AggregationLevel.Type'],
      ['interactivityType', 'Doing or reading', 'InteractivityType.Type'],
      ['interactivityLevel', 'How much the student does', 'InteractivityLevel.Type'],
      ['semanticDensity', 'How dense the content is', 'SemanticDensity.Type'],
      ['difficulty', 'Difficulty', 'Difficulty.Type'],
      ['context', 'Where it is used', 'Context.Type'],
      ['endUser', 'Meant for', 'IntendedEndUserRole.Type'],
      ['cost', 'Costs money', 'Cost.Type'],
    ];
    for (const [key, name, type] of lines) {
      fireEvent.click(within(document.body).getByText('Add a line…'));
      fireEvent.click(
        within(document.body).getByRole('menuitem', { name: new RegExp(`^${name}`) }),
      );
      expect(offered(`label.line.${key}`), key).toEqual(vocab.get(type));
    }
  });

  it('offers only LOMv1.0 status values on the label for many', () => {
    const pkg = buildPackage();
    mount(pkg, (p, edit) => (
      <LabelForMany
        pkg={p}
        resources={['items/q1.xml', 'items/q2.xml'].map((x) => resourceOf(pkg, x))}
        edit={edit}
        onClose={() => undefined}
      />
    ));
    for (const v of offered('label.many.status')) expect(vocab.get('Status.Type')).toContain(v);
  });
});
