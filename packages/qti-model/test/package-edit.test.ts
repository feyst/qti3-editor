import { describe, expect, it } from 'vitest';
import {
  cp,
  parseDocument,
  validatePackage,
  writePackage,
  type QtiPackage,
  type XmlDocument,
} from '../src';
import { validateXsd } from './helpers/validate';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);

const itemXml = (id: string, extra = ''): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Item ${id}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-stylesheet href="../styles/read.css" type="text/css"/>
  <qti-item-body>
    <div><p>The <span data-catalog-idref="c1">surveyor</span> walked.</p><img src="../media/pic.png" alt="a walk"/></div>
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Who walked?</qti-prompt><qti-simple-choice identifier="A">A</qti-simple-choice><qti-simple-choice identifier="B">B</qti-simple-choice></qti-choice-interaction>
    ${extra}
  </qti-item-body>
  <qti-catalog-info><qti-catalog id="c1"><qti-card support="glossary-on-screen"><qti-card-entry xml:lang="en"><qti-html-content><p>A surveyor measures land.</p></qti-html-content></qti-card-entry></qti-card></qti-catalog></qti-catalog-info>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`;

function build(): QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addFile(pkg, 'media/pic.png', new Uint8Array([1]));
  cp.addFile(pkg, 'styles/read.css', new TextEncoder().encode('p{color:#000}'));
  for (const id of ['q1', 'q2']) {
    const doc = parseDocument(itemXml(id));
    cp.addItem(pkg, doc as never, { path: `items/${id}.xml` });
  }
  cp.finalizePackage(pkg);
  return pkg;
}

async function expectValid(pkg: QtiPackage): Promise<void> {
  const out = writePackage(pkg);
  const docs: Record<string, string> = { manifest: dec(out.files.get('imsmanifest.xml')) };
  for (const [p, b] of out.files)
    if (p.endsWith('.xml') && p !== 'imsmanifest.xml') docs[p] = dec(b);
  for (const [name, r] of Object.entries(await validateXsd(docs)))
    expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
}

const problemsOf = (pkg: QtiPackage): Map<string, string[]> => {
  const documents = new Map<string, XmlDocument>();
  for (const [p, b] of pkg.files) if (p.endsWith('.xml')) documents.set(p, parseDocument(dec(b)));
  const r = validatePackage({ entries: [...pkg.files.keys()], manifest: pkg.manifest, documents });
  return new Map([...r].map(([k, v]) => [k, v.map((x) => x.ruleId)]));
};

describe('makeSharedText (ADR 0050; STIM-01, PKG-03, CAT-01)', () => {
  it('moves the block with glossary, style sheet and picture; the item points to it; all valid', async () => {
    const pkg = build();
    const r = cp.makeSharedText(pkg, 'items/q1.xml', {
      blocks: [0],
      path: 'texts/shared/walk.xml',
      title: 'The walk',
    });
    expect(r).toMatchObject({
      ok: true,
      stimulusPath: 'texts/shared/walk.xml',
      identifier: 'walk',
    });
    const stim = dec(pkg.files.get('texts/shared/walk.xml'));
    expect(stim).toContain('<qti-assessment-stimulus');
    expect(stim).toContain('href="../../styles/read.css"'); // rebased for the new folder
    expect(stim).toContain('src="../../media/pic.png"');
    expect(stim).toContain('id="c1"'); // the glossary comes along (CAT-01)
    expect(stim).toContain('xml:lang="en"');
    const item = dec(pkg.files.get('items/q1.xml'));
    expect(item).not.toContain('data-catalog-idref');
    expect(item).not.toContain('qti-catalog-info'); // unused catalog leaves the item
    expect(item).toMatch(/<qti-assessment-stimulus-ref[^>]*href="\.\.\/texts\/shared\/walk\.xml"/);
    expect(item).toContain('qti-choice-interaction');
    // PKG-03: the resource of q1 depends on the stimulus resource
    const res = cp.getResources(pkg.manifest.root);
    const q1 = res.find((x) => x.files.includes('items/q1.xml'));
    expect(q1?.dependencies).toContain(r.resource?.identifier);
    expect(cp.usedBy(pkg, 'texts/shared/walk.xml').items).toEqual(['items/q1.xml']);
    expect(cp.usedBy(pkg, 'media/pic.png').count).toBe(2); // q2 still has it, q1 through the text
    const rules = problemsOf(pkg);
    for (const [path, ids] of rules)
      expect({
        path,
        cat: ids.filter((i) => i.startsWith('CAT') || i.startsWith('STIM') || i === 'PKG-03'),
      }).toEqual({ path, cat: [] });
    await expectValid(pkg);
  });

  it('keeps a catalog that the rest of the item still uses', () => {
    const pkg = cp.createPackage({ identifier: 'P' });
    cp.addFile(pkg, 'media/pic.png', new Uint8Array([1]));
    cp.addFile(pkg, 'styles/read.css', new Uint8Array([1]));
    cp.addItem(
      pkg,
      parseDocument(itemXml('q1', '<p><span data-catalog-idref="c1">again</span></p>')) as never,
      { path: 'items/q1.xml' },
    );
    cp.makeSharedText(pkg, 'items/q1.xml', { blocks: [0], path: 'stimuli/s.xml', title: 'S' });
    expect(dec(pkg.files.get('items/q1.xml'))).toContain('qti-catalog-info');
    expect(dec(pkg.files.get('stimuli/s.xml'))).toContain('qti-catalog-info');
  });

  it('refuses interactions in a shared text, a taken path and a wrong selection; nothing changes', () => {
    const pkg = build();
    const before = [...pkg.files].map(([k, v]) => [k, dec(v)]);
    expect(
      cp.makeSharedText(pkg, 'items/q1.xml', { blocks: [1], path: 'stimuli/x.xml', title: 'x' })
        .messages[0],
    ).toMatchObject({
      code: 'cp.shared-text-not-allowed',
      params: { element: 'qti-choice-interaction' },
    });
    expect(
      cp.makeSharedText(pkg, 'items/q1.xml', { blocks: [0], path: 'items/q2.xml', title: 'x' })
        .messages[0]?.code,
    ).toBe('cp.file-exists');
    expect(
      cp.makeSharedText(pkg, 'items/q1.xml', { blocks: [9], path: 'stimuli/x.xml', title: 'x' })
        .messages[0]?.code,
    ).toBe('cp.blocks-invalid');
    expect(
      cp.makeSharedText(pkg, 'items/q1.xml', { blocks: [0], path: '../x.xml', title: 'x' })
        .messages[0]?.code,
    ).toBe('cp.unsafe-path');
    expect([...pkg.files].map(([k, v]) => [k, dec(v)])).toEqual(before);
  });
});

describe('copyStimulusForItem (ADR 0050 "Only in this item: make a copy")', () => {
  it('gives one item its own copy; the other keeps the original; dependencies follow', async () => {
    const pkg = build();
    cp.makeSharedText(pkg, 'items/q1.xml', {
      blocks: [0],
      path: 'stimuli/walk.xml',
      title: 'The walk',
    });
    // q2 shows the same text
    const q2 = dec(pkg.files.get('items/q2.xml')).replace('<qti-item-body>', '<qti-item-body>');
    pkg.files.set(
      'items/q2.xml',
      cp.textToBytes(
        q2.replace(
          '<qti-stylesheet',
          '<qti-assessment-stimulus-ref identifier="walk" href="../stimuli/walk.xml"/><qti-stylesheet',
        ),
      ),
    );
    cp.finalizePackage(pkg);
    expect(cp.usedBy(pkg, 'stimuli/walk.xml').count).toBe(2);
    const r = cp.copyStimulusForItem(pkg, 'items/q2.xml', 'walk');
    expect(r).toMatchObject({
      ok: true,
      stimulusPath: 'stimuli/walk-copy.xml',
      identifier: 'walk-copy',
    });
    expect(cp.usedBy(pkg, 'stimuli/walk.xml').items).toEqual(['items/q1.xml']);
    expect(cp.usedBy(pkg, 'stimuli/walk-copy.xml').items).toEqual(['items/q2.xml']);
    const res = cp.getResources(pkg.manifest.root);
    const dep = (file: string): string[] =>
      res.find((x) => x.files.includes(file))?.dependencies ?? [];
    const idOf = (file: string): string | undefined =>
      res.find((x) => x.files.includes(file))?.identifier;
    expect(dep('items/q2.xml')).toContain(idOf('stimuli/walk-copy.xml'));
    expect(dep('items/q2.xml')).not.toContain(idOf('stimuli/walk.xml'));
    expect(dep('items/q1.xml')).toContain(idOf('stimuli/walk.xml'));
    expect(cp.copyStimulusForItem(pkg, 'items/q2.xml', 'nope').ok).toBe(false);
    await expectValid(pkg);
  });
});

describe('suggestReplacement and pointReferences (STIM-01, PKG-01, PKG-03)', () => {
  function withBroken(): QtiPackage {
    const pkg = build();
    cp.makeSharedText(pkg, 'items/q1.xml', {
      blocks: [0],
      path: 'stimuli/Walk-Story.xml',
      title: 'A long walk',
    });
    pkg.files.set(
      'items/q2.xml',
      cp.textToBytes(
        dec(pkg.files.get('items/q2.xml')).replace(
          '<qti-stylesheet',
          '<qti-assessment-stimulus-ref identifier="s" href="../stimuli/walk-story.xml"/><qti-stylesheet',
        ),
      ),
    );
    return pkg;
  }

  it('puts the same name in other capitals first, then similar names and titles', () => {
    const pkg = withBroken();
    cp.addFile(pkg, 'media/walks.png', new Uint8Array([3]));
    const s = cp.suggestReplacement(pkg, 'stimuli/walk-story.xml', { kind: 'stimulus' });
    expect(s[0]).toEqual({
      path: 'stimuli/Walk-Story.xml',
      score: 1,
      reason: 'same-name-other-capitals',
    });
    expect(s.map((x) => x.path)).not.toContain('media/walks.png'); // not a stimulus
    const byTitle = cp.suggestReplacement(pkg, 'stimuli/a-long-walk.xml', { kind: 'stimulus' });
    expect(byTitle[0]).toMatchObject({ path: 'stimuli/Walk-Story.xml', reason: 'similar-title' });
    expect(cp.suggestReplacement(pkg, 'stimuli/zzzzzz.xml', { kind: 'stimulus' })).toEqual([]);
  });

  it('asks again after a file was replaced: the parsed documents it keeps are per byte array', () => {
    const pkg = withBroken();
    const first = cp.suggestReplacement(pkg, 'stimuli/a-long-walk.xml', { kind: 'stimulus' });
    expect(first[0]).toMatchObject({ path: 'stimuli/Walk-Story.xml' });
    expect(cp.suggestReplacement(pkg, 'stimuli/a-long-walk.xml', { kind: 'stimulus' })).toEqual(
      first,
    );
    pkg.files.set(
      'stimuli/Walk-Story.xml',
      cp.textToBytes(dec(pkg.files.get('stimuli/Walk-Story.xml')).replace('A long walk', 'Zebra')),
    );
    expect(cp.suggestReplacement(pkg, 'stimuli/a-long-walk.xml', { kind: 'stimulus' })).toEqual([]);
  });

  it('points the reference of one document at the file and adds the dependency; both documents with no option', async () => {
    const pkg = withBroken();
    const r = cp.pointReferences(pkg, 'stimuli/walk-story.xml', 'stimuli/Walk-Story.xml', {
      document: 'items/q2.xml',
    });
    expect(r.documents).toEqual(['items/q2.xml']);
    expect(dec(pkg.files.get('items/q2.xml'))).toContain('href="../stimuli/Walk-Story.xml"');
    const res = cp.getResources(pkg.manifest.root);
    const stim = res.find((x) => x.files.includes('stimuli/Walk-Story.xml'));
    expect(res.find((x) => x.files.includes('items/q2.xml'))?.dependencies).toContain(
      stim?.identifier,
    );
    expect(r.messages.some((m) => m.code === 'cp.dependency-added')).toBe(true);
    expect(() => cp.pointReferences(pkg, 'a.xml', 'nope.xml')).toThrow();
    await expectValid(pkg);
  });
});

describe('markAsDraft (ADR 0051 decision 5; md§2.3)', () => {
  it('sets lifeCycle/status to draft on every resource, or the ones given', async () => {
    const pkg = build();
    expect(
      cp.markAsDraft(pkg, [{ resource: cp.getResources(pkg.manifest.root)[0]?.identifier ?? '' }]),
    ).toEqual([]);
    const [a, b] = cp.getResources(pkg.manifest.root).map((r) => r.identifier);
    expect(cp.readLomRecords(pkg, { resource: a ?? '' })[0]?.fields.status).toBe('draft');
    expect(cp.readLomRecords(pkg, { resource: b ?? '' })[0]?.fields.status).toBeUndefined();
    cp.markAsDraft(pkg);
    for (const r of cp.getResources(pkg.manifest.root))
      expect(cp.readLomRecords(pkg, { resource: r.identifier })[0]?.fields.status).toBe('draft');
    expect(cp.markAsDraft(pkg, [{ resource: 'nope' }])[0]?.code).toBe('cp.resource-unknown');
    await expectValid(pkg);
  });
});
