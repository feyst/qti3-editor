// The package sheet (ADR 0050, from variant D): items × shared texts and companion materials.
// Spec: info§4.3 (qti-assessment-stimulus), info§7.6 (qti-assessment-stimulus-ref), info§5.33
// (qti-companion-materials-info: calculator, rule, protractor, digital and physical material, in
// that XSD order), STIM-01 (a stimulus-ref whose file is missing). Every written item is checked
// against the ASI 3.0.1 XSD.
import { cp, parseItem, parseStimulus, validate, validation } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { sharedText as S } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (n: number, extra = '') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
  ${extra}
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>`);
const CALC = (kind: string) =>
  `<qti-companion-materials-info><qti-calculator><qti-calculator-type>${kind}</qti-calculator-type><qti-description>${kind} calculator</qti-description></qti-calculator></qti-companion-materials-info>`;
const REF = (href: string) =>
  `<qti-assessment-stimulus-ref identifier="bees" href="${href}" title="Bees"/>`;

function pkg(): cp.QtiPackage {
  const p = cp.createPackage({ identifier: 'PKG-1' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee">
  <qti-stimulus-body><p>Bees.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  cp.addItem(p, item(1, `${REF('../stimuli/bees.xml')}${CALC('scientific')}`), {
    path: 'items/q1.xml',
  });
  cp.addItem(p, item(2, `${REF('../stimuli/bees.xml')}${CALC('scientific')}`), {
    path: 'items/q2.xml',
  });
  cp.addItem(p, item(3, CALC('basic')), { path: 'items/q3.xml' });
  cp.addItem(p, item(4, REF('../stimuli/gone.xml')), { path: 'items/q4.xml' });
  return p;
}

const written: Record<string, string> = {};
function expectValidItem(p: cp.QtiPackage, path: string): void {
  const text = cp.bytesToText(p.files.get(path) ?? new Uint8Array());
  written[`${expect.getState().currentTestName ?? ''} ${path}`] = text;
  expect(validate(parseItem(text)).filter((x) => x.severity === 'error')).toEqual([]);
}

describe('the package sheet', () => {
  it('has the items as rows, the shared texts and the materials as columns', () => {
    const sheet = S.readSheet(pkg());
    expect(sheet.rows.map((r) => r.identifier)).toEqual(['q1', 'q2', 'q3', 'q4']);
    expect(sheet.columns.map((c) => c.key)).toEqual([
      'stimulus:stimuli/bees.xml',
      'stimulus:stimuli/gone.xml',
      'material:calculator',
      'material:rule',
      'material:protractor',
      'material:other',
    ]);
    // A reference to a missing file is a column of its own (STIM-01).
    expect(sheet.columns[1]).toMatchObject({ kind: 'stimulus', missing: true });
    expect(sheet.rows.map((r) => r.cells['stimulus:stimuli/bees.xml'])).toEqual([
      'yes',
      'yes',
      '',
      '',
    ]);
    expect(sheet.feet['stimulus:stimuli/bees.xml']?.filled).toBe(2);
  });

  it('counts the values of a material and marks the cell that differs from most', () => {
    const sheet = S.readSheet(pkg());
    const key = 'material:calculator';
    expect(sheet.feet[key]?.counts).toEqual([
      { value: 'scientific', count: 2 },
      { value: 'basic', count: 1 },
    ]);
    // 2 × scientific, 1 × basic, 1 × none: scientific is most; basic and none differ.
    expect(sheet.feet[key]?.most).toBe('scientific');
    expect(sheet.rows.map((r) => S.differs(sheet, r, key))).toEqual([false, false, true, true]);
    // No single majority: nothing differs.
    const tie = S.readSheet(pkg());
    expect(tie.rows.some((r) => S.differs(tie, r, 'stimulus:stimuli/bees.xml'))).toBe(false);
  });

  it('sets a material for several items, per item in their own XML (ADR 0015)', () => {
    const p = pkg();
    const edit = S.setMaterial(p, ['items/q3.xml', 'items/q4.xml'], 'calculator', 'scientific');
    expect(edit.changed).toEqual(['items/q3.xml', 'items/q4.xml']);
    expect(S.setMaterial(p, ['items/q1.xml'], 'calculator', 'scientific').changed).toEqual([]);
    S.setMaterial(p, ['items/q1.xml'], 'rule', 'us');
    S.setMaterial(p, ['items/q2.xml'], 'protractor', 'si');
    S.setMaterial(p, ['items/q2.xml'], 'other', 'Squared paper');
    const sheet = S.readSheet(p);
    expect(sheet.feet['material:calculator']?.counts).toEqual([{ value: 'scientific', count: 4 }]);
    const q3 = cp.bytesToText(p.files.get('items/q3.xml') ?? new Uint8Array());
    expect(q3).toContain('<qti-description>Scientific calculator</qti-description>');
    for (const path of ['items/q1.xml', 'items/q2.xml', 'items/q3.xml', 'items/q4.xml'])
      expectValidItem(p, path);
    // Empty removes the kind; nothing left removes the element.
    S.setMaterial(p, ['items/q3.xml'], 'calculator', '');
    expect(cp.bytesToText(p.files.get('items/q3.xml') ?? new Uint8Array())).not.toContain(
      'qti-companion-materials-info',
    );
  });

  it('Ctrl+D copies the materials of that kind from the row above, with their settings', () => {
    const p = pkg();
    S.setMaterial(p, ['items/q1.xml'], 'rule', 'us');
    const edit = S.copyMaterial(p, 'items/q1.xml', ['items/q2.xml', 'items/q3.xml'], 'rule');
    expect(edit.changed).toEqual(['items/q2.xml', 'items/q3.xml']);
    const sheet = S.readSheet(p);
    expect(sheet.rows.map((r) => r.cells['material:rule'])).toEqual(['us', 'us', 'us', '']);
    // The calculator of q3 stays.
    expect(sheet.rows[2]?.cells['material:calculator']).toBe('basic');
    expectValidItem(p, 'items/q3.xml');
  });
});

describe('linking shared texts (Space)', () => {
  it('links a stimulus to items with the dependency, and takes it away again', () => {
    const p = pkg();
    const on = S.linkStimulus(p, ['items/q3.xml', 'items/q1.xml'], 'stimuli/bees.xml', true);
    // q1 already shows it: only q3 changes, and the manifest for its dependency.
    expect(on.changed).toEqual(['items/q3.xml', S.MANIFEST]);
    const q3 = cp.bytesToText(p.files.get('items/q3.xml') ?? new Uint8Array());
    expect(q3).toMatch(/<qti-assessment-stimulus-ref [^>]*href="\.\.\/stimuli\/bees\.xml"/);
    const manifest = () =>
      cp.bytesToText(
        cp.toPackageData(p, { finalize: false }).data.files.find((f) => f.path === S.MANIFEST)
          ?.bytes ?? new Uint8Array(),
      );
    const q3Resource =
      manifest().match(/<resource [^>]*href="items\/q3\.xml"[\s\S]*?<\/resource>/)?.[0] ?? '';
    expect(q3Resource).toContain('<dependency');
    expectValidItem(p, 'items/q3.xml');
    expect(S.readSheet(p).feet['stimulus:stimuli/bees.xml']?.filled).toBe(3);
    const off = S.linkStimulus(p, ['items/q1.xml'], 'stimuli/bees.xml', false);
    expect(off.changed).toEqual(['items/q1.xml', S.MANIFEST]);
    expect(cp.bytesToText(p.files.get('items/q1.xml') ?? new Uint8Array())).not.toContain(
      'qti-assessment-stimulus-ref',
    );
    expect(p.files.has('stimuli/bees.xml')).toBe(true);
    expectValidItem(p, 'items/q1.xml');
  });
});

const rulesOf = (p: cp.QtiPackage): string[] =>
  [
    ...validation
      .validatePackage({
        entries: [cp.MANIFEST_PATH, ...p.files.keys()],
        manifest: p.manifest,
        documents: cp.parsedDocuments(p),
      })
      .values(),
  ]
    .flat()
    .map((x) => x.ruleId);

describe('dialogs outside the page (step 2)', () => {
  it('Make the same: the majority row and all its materials go to the odd question', () => {
    const p = pkg();
    const rows = S.readSheet(p).rows.slice(0, 3);
    // q1 and q2 have a scientific calculator, q3 a basic one: q1 is the majority.
    expect(S.majorityRow(rows)?.path).toBe('items/q1.xml');
    expect(S.majorityRow(rows.slice(1, 3))).toBeUndefined();
    const edit = S.copyMaterials(p, 'items/q1.xml', ['items/q3.xml']);
    expect(edit.changed).toEqual(['items/q3.xml']);
    const [first, , third] = S.readSheet(p).rows;
    expect(third && S.materialSignature(third)).toBe(first && S.materialSignature(first));
    expectValidItem(p, 'items/q3.xml');
  });

  it('a missing shared text (STIM-01): point to another one, the dependency follows (PKG-03)', () => {
    const p = pkg();
    expect(rulesOf(p)).toContain('STIM-01');
    // "gone.xml" looks nothing like "bees.xml"; the title does not help either.
    expect(S.stimulusSuggestions(p, 'stimuli/gone.xml')).toEqual([]);
    expect(S.stimulusSuggestions(p, 'stimuli/Bees.xml')).toEqual(['stimuli/bees.xml']);
    const edit = S.pointStimulus(p, 'stimuli/gone.xml', 'stimuli/bees.xml');
    expect(edit.changed).toEqual(['items/q4.xml', S.MANIFEST]);
    const sheet = S.readSheet(p);
    expect(sheet.columns.some((c) => c.kind === 'stimulus' && c.missing)).toBe(false);
    expect(sheet.feet['stimulus:stimuli/bees.xml']?.filled).toBe(3);
    expect(rulesOf(p).filter((r) => r === 'STIM-01' || r === 'PKG-03')).toEqual([]);
    expectValidItem(p, 'items/q4.xml');
    // A target that is not in the package is refused, nothing changes.
    expect(S.pointStimulus(p, 'stimuli/bees.xml', 'stimuli/none.xml')).toMatchObject({
      changed: [],
      messages: [{ code: 'cp.file-missing' }],
    });
  });

  it('a missing shared text can also be taken out of its questions', () => {
    const p = pkg();
    const edit = S.linkStimulus(p, ['items/q4.xml'], 'stimuli/gone.xml', false);
    expect(edit.changed).toEqual(['items/q4.xml', S.MANIFEST]);
    expect(S.readSheet(p).columns.some((c) => c.kind === 'stimulus' && c.missing)).toBe(false);
    expectValidItem(p, 'items/q4.xml');
  });
});

describe('XSD (asi-3.0.1, libxml2)', () => {
  it('every item written above is valid', async () => {
    expect(Object.keys(written).length).toBeGreaterThan(3);
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
