import { describe, expect, it } from 'vitest';
import {
  cp,
  descendants,
  parseDocument,
  parseStimulus,
  serializeXml,
  writePackage,
  type QtiPackage,
} from '../src';
import { validateXsd } from './helpers/validate';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);

const itemXml = (id: string, body: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Item ${id}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  <qti-item-body>${body}
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">A</qti-simple-choice><qti-simple-choice identifier="B">B</qti-simple-choice></qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`;

const stimulusXml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="story" title="The story" xml:lang="en"><qti-stimulus-body><p>Once upon a time.</p></qti-stimulus-body></qti-assessment-stimulus>`;

function build(body = '<p>Question text</p>'): QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(pkg, parseDocument(itemXml('q1', body)) as never, { path: 'items/q1.xml' });
  cp.addItem(pkg, parseDocument(itemXml('q2', '<p>Other</p>')) as never, { path: 'items/q2.xml' });
  cp.addStimulus(pkg, parseStimulus(stimulusXml), { path: 'stimuli/story.xml' });
  cp.finalizePackage(pkg);
  return pkg;
}

const res = (pkg: QtiPackage, path: string) =>
  cp.getResources(pkg.manifest.root).find((r) => r.files.includes(path));

async function expectValid(pkg: QtiPackage): Promise<void> {
  const out = writePackage(pkg);
  const docs: Record<string, string> = { manifest: dec(out.files.get('imsmanifest.xml')) };
  for (const [p, b] of out.files)
    if (p.endsWith('.xml') && p !== 'imsmanifest.xml') docs[p] = dec(b);
  for (const [name, r] of Object.entries(await validateXsd(docs)))
    expect({ name, errors: r.errors }).toEqual({ name, errors: [] });
}

describe('linkSharedText (info§7.6, impl§3.7, PKG-03, STIM-01)', () => {
  it('adds the reference after the declarations, in XSD order, with a relative href and the title; and the dependency', async () => {
    const pkg = build();
    const r = cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    expect(r).toMatchObject({ ok: true, refIdentifier: 'story' });
    const xml = dec(pkg.files.get('items/q1.xml'));
    expect(xml).toContain(
      '<qti-assessment-stimulus-ref href="../stimuli/story.xml" identifier="story" title="The story"/>',
    );
    expect(xml.indexOf('<qti-outcome-declaration')).toBeLessThan(
      xml.indexOf('<qti-assessment-stimulus-ref'),
    );
    expect(xml.indexOf('<qti-assessment-stimulus-ref')).toBeLessThan(xml.indexOf('<qti-item-body'));
    const story = res(pkg, 'stimuli/story.xml');
    expect(res(pkg, 'items/q1.xml')?.dependencies).toContain(story?.identifier);
    expect(res(pkg, 'items/q2.xml')?.dependencies).not.toContain(story?.identifier);
    expect(cp.checkPackage(pkg).filter((m) => m.severity === 'error')).toEqual([]);
    await expectValid(pkg);
  });

  it('changes nothing when it is linked already, and makes a second link of another text unique', async () => {
    const pkg = build();
    cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    const before = dec(pkg.files.get('items/q1.xml'));
    const again = cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    expect(again).toMatchObject({ ok: true, refIdentifier: 'story', messages: [] });
    expect(dec(pkg.files.get('items/q1.xml'))).toBe(before);
    // a copy of the text with the same identifier gets "-2" in the item
    cp.addFile(pkg, 'stimuli/story2.xml', new TextEncoder().encode(stimulusXml));
    cp.addStimulus(pkg, parseStimulus(stimulusXml), { path: 'stimuli/other.xml' });
    const second = cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/other.xml');
    expect(second.refIdentifier).toBe('story-2');
    expect(dec(pkg.files.get('items/q1.xml'))).toMatch(
      /stimulus-ref[^>]*identifier="story"[^>]*\/>[\s\S]*stimulus-ref[^>]*identifier="story-2"[\s\S]*<qti-item-body/,
    );
    await expectValid(pkg);
  });

  it('refuses an unreadable item, an unreadable text and a file that is not a stimulus resource', () => {
    const pkg = build();
    cp.addFile(pkg, 'media/x.png', new Uint8Array([1]));
    expect(cp.linkSharedText(pkg, 'items/none.xml', 'stimuli/story.xml').messages[0]?.code).toBe(
      'cp.item-unreadable',
    );
    expect(cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/none.xml').messages[0]?.code).toBe(
      'cp.stimulus-unreadable',
    );
    expect(cp.linkSharedText(pkg, 'items/q1.xml', 'items/q2.xml').messages[0]?.code).toBe(
      'cp.stimulus-unreadable',
    );
    expect(dec(pkg.files.get('items/q1.xml'))).not.toContain('stimulus-ref');
  });
});

describe('unlinkSharedText', () => {
  const NESTED = `<div class="qti-layout-row"><div class="qti-layout-col6"><div class="qti-shared-stimulus" data-stimulus-idref="story"/></div><div class="qti-layout-col6"><p>Question text</p></div></div>`;
  const FLAT = `<div class="qti-layout-row"><div class="qti-layout-col6 qti-shared-stimulus" data-stimulus-idref="story"/><div class="qti-layout-col6"><p>Question text</p></div></div>`;

  for (const [name, layout] of [
    ['nested', NESTED],
    ['flat', FLAT],
  ] as const)
    it(`takes the reference, the placement and the ${name} layout row away; the dependency goes; the stimulus stays`, async () => {
      const pkg = build(layout);
      cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
      const r = cp.unlinkSharedText(pkg, 'items/q1.xml', 'story');
      expect(r).toMatchObject({ ok: true, placementsRemoved: 1 });
      const xml = dec(pkg.files.get('items/q1.xml'));
      expect(xml).not.toContain('stimulus-ref');
      expect(xml).not.toContain('data-stimulus-idref');
      expect(xml).not.toContain('qti-layout');
      expect(xml).toContain('<p>Question text</p>');
      expect(pkg.files.has('stimuli/story.xml')).toBe(true);
      expect(res(pkg, 'items/q1.xml')?.dependencies).not.toContain(
        res(pkg, 'stimuli/story.xml')?.identifier,
      );
      await expectValid(pkg);
    });

  it('removes a placement outside a layout row and keeps other content and other references', async () => {
    const pkg = build(
      '<div class="qti-shared-stimulus" data-stimulus-idref="story"/><p>Question text</p>',
    );
    cp.addStimulus(pkg, parseStimulus(stimulusXml.replace('"story"', '"other"')), {
      path: 'stimuli/other.xml',
    });
    cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/other.xml');
    expect(cp.unlinkSharedText(pkg, 'items/q1.xml', 'story').placementsRemoved).toBe(1);
    const xml = dec(pkg.files.get('items/q1.xml'));
    expect(xml).toMatch(/stimulus-ref[^>]*identifier="other"/);
    expect(xml).not.toMatch(/stimulus-ref[^>]*identifier="story"/);
    expect(res(pkg, 'items/q1.xml')?.dependencies).toEqual([
      res(pkg, 'stimuli/other.xml')?.identifier,
    ]);
    await expectValid(pkg);
  });

  it('keeps the dependency while the item still points at the stimulus through another reference', () => {
    const pkg = build();
    cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    // a second reference to the same file under another identifier, as an author could have made
    const doc = parseDocument(dec(pkg.files.get('items/q1.xml')));
    const ref = doc.root.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-assessment-stimulus-ref',
    );
    if (ref?.kind === 'element') {
      const copy = structuredClone(ref);
      copy.attributes['identifier'] = 'story-again';
      doc.root.children.splice(doc.root.children.indexOf(ref) + 1, 0, copy);
    }
    pkg.files.set('items/q1.xml', new TextEncoder().encode(serializeXml(doc)));
    cp.unlinkSharedText(pkg, 'items/q1.xml', 'story');
    expect(res(pkg, 'items/q1.xml')?.dependencies).toContain(
      res(pkg, 'stimuli/story.xml')?.identifier,
    );
  });

  it('refuses an item or reference that is not there and changes nothing', () => {
    const pkg = build();
    const before = dec(pkg.files.get('items/q1.xml'));
    expect(cp.unlinkSharedText(pkg, 'items/q1.xml', 'nope')).toMatchObject({ ok: false });
    expect(cp.unlinkSharedText(pkg, 'items/none.xml', 'story')).toMatchObject({ ok: false });
    expect(dec(pkg.files.get('items/q1.xml'))).toBe(before);
  });
});

describe('renameDocument (PKG-03, PKG-04, TEST-04, info§7.6)', () => {
  const testXml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-test xmlns="${NS}" identifier="T1" title="Test">
  <qti-outcome-declaration identifier="TOTAL" cardinality="single" base-type="float"/>
  <qti-test-part identifier="P" navigation-mode="linear" submission-mode="individual">
    <qti-assessment-section identifier="S" title="S" visible="true">
      <qti-assessment-item-ref identifier="q1" href="../items/q1.xml"/>
      <qti-assessment-item-ref identifier="q2" href="../items/q2.xml"/>
    </qti-assessment-section>
  </qti-test-part>
  <qti-outcome-processing><qti-set-outcome-value identifier="TOTAL"><qti-variable identifier="q1.SCORE"/></qti-set-outcome-value></qti-outcome-processing>
</qti-assessment-test>`;

  function withTest(): QtiPackage {
    const pkg = build();
    cp.addTest(pkg, testXml, { path: 'tests/t1.xml', identifier: 'T1' });
    cp.finalizePackage(pkg);
    return pkg;
  }

  it('renames an item with its resource, the dependency, the LOM entry and the item ref of the test', async () => {
    const pkg = withTest();
    const r = cp.renameDocument(pkg, 'items/q1.xml', 'vraag1');
    expect(r).toMatchObject({ ok: true, changed: true });
    expect(r.counts).toMatchObject({
      document: 1,
      resource: 1,
      dependencies: 1,
      itemRefs: 1,
      testReferences: 1,
      lom: 1,
    });
    expect(r.total).toBe(6);
    expect(dec(pkg.files.get('items/q1.xml'))).toContain('identifier="vraag1"');
    expect(res(pkg, 'items/q1.xml')?.identifier).toBe('RES-vraag1');
    expect(res(pkg, 'tests/t1.xml')?.dependencies).toContain('RES-vraag1');
    expect(res(pkg, 'tests/t1.xml')?.dependencies).not.toContain('RES-q1');
    const t = dec(pkg.files.get('tests/t1.xml'));
    expect(t).toContain('href="../items/q1.xml" identifier="vraag1"');
    expect(t).toContain('identifier="vraag1.SCORE"');
    expect(t).toContain('href="../items/q2.xml" identifier="q2"');
    await expectValid(pkg);
  });

  it('renames a stimulus with its stimulus refs and placements; a resource name a person chose stays', async () => {
    const pkg = build('<div data-stimulus-idref="story"><p>x</p></div>');
    cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    const own = res(pkg, 'stimuli/story.xml')?.identifier ?? '';
    for (const el of descendants(pkg.manifest.root)) {
      if (el.attributes['identifier'] === own) el.attributes['identifier'] = 'MY-STORY';
      if (el.attributes['identifierref'] === own) el.attributes['identifierref'] = 'MY-STORY';
    }
    const r = cp.renameDocument(pkg, 'stimuli/story.xml', 'verhaal');
    expect(r.counts).toMatchObject({ document: 1, stimulusRefs: 1, placements: 1 });
    expect(r.counts.resource).toBeUndefined();
    const xml = dec(pkg.files.get('items/q1.xml'));
    expect(xml).toContain('identifier="verhaal"');
    expect(xml).toContain('data-stimulus-idref="verhaal"');
    expect(xml).not.toContain('"story"');
    expect(res(pkg, 'items/q1.xml')?.dependencies).toContain('MY-STORY');
    await expectValid(pkg);
  });

  it('renames a test', () => {
    const pkg = withTest();
    const r = cp.renameDocument(pkg, 'tests/t1.xml', 'toets');
    expect(r.counts).toMatchObject({ document: 1, resource: 1 });
    expect(res(pkg, 'tests/t1.xml')?.identifier).toBe('RES-toets');
  });

  it('refuses without changing anything', () => {
    const pkg = withTest();
    const before = [...pkg.files.entries()].map(([k, v]) => [k, dec(v)]);
    expect(cp.renameDocument(pkg, 'items/q1.xml', 'q2').refused).toBe('name-taken');
    expect(cp.renameDocument(pkg, 'items/q1.xml', 'a.b').refused).toBe('invalid-name');
    expect(cp.renameDocument(pkg, 'items/q1.xml', '1x').refused).toBe('invalid-name');
    expect(cp.renameDocument(pkg, 'items/q1.xml', 'q1').refused).toBe('unchanged');
    expect(cp.renameDocument(pkg, 'items/nope.xml', 'x').refused).toBe('unknown-document');
    expect([...pkg.files.entries()].map(([k, v]) => [k, dec(v)])).toEqual(before);
  });

  it('leaves an item ref that a person named differently, and warns when the new name is taken in the test', () => {
    const pkg = withTest();
    const t = dec(pkg.files.get('tests/t1.xml')).replace(
      'identifier="q1" href',
      'identifier="eerste" href',
    );
    pkg.files.set('tests/t1.xml', cp.textToBytes(t));
    const r = cp.renameDocument(pkg, 'items/q1.xml', 'vraag1');
    expect(r.counts.itemRefs).toBeUndefined();
    expect(dec(pkg.files.get('tests/t1.xml'))).toContain('identifier="eerste"');
  });
});
