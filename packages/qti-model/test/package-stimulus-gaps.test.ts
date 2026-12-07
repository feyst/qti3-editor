import { describe, expect, it } from 'vitest';
import {
  cp,
  parseDocument,
  parseStimulus,
  serializeXml,
  writePackage,
  type QtiPackage,
} from '../src';
import { validateXsd } from './helpers/validate';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const dec = (b: Uint8Array | undefined): string => cp.bytesToText(b as Uint8Array);

const itemXml = (
  id: string,
  body: string,
  head = '',
): string => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="${id}" title="Item ${id}" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
  ${head}
  <qti-item-body>${body}
    <qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">A</qti-simple-choice><qti-simple-choice identifier="B">B</qti-simple-choice></qti-choice-interaction>
  </qti-item-body>
  <qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/>
</qti-assessment-item>`;

const stimulusXml = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="story" title="The story" xml:lang="en"><qti-stimulus-body><p>Once upon a time.</p></qti-stimulus-body></qti-assessment-stimulus>`;

function build(body: string, head = ''): QtiPackage {
  const pkg = cp.createPackage({ identifier: 'PKG' });
  cp.addItem(pkg, parseDocument(itemXml('q1', body, head)) as never, { path: 'items/q1.xml' });
  cp.addStimulus(pkg, parseStimulus(stimulusXml), { path: 'stimuli/story.xml' });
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

const snapshot = (pkg: QtiPackage): string[][] => [...pkg.files].map(([k, v]) => [k, dec(v)]);

describe('qti-resource-icon (info§5.80.4)', () => {
  const material = (icon: string): string =>
    `<qti-companion-materials-info><qti-digital-material mime-type="text/html"><qti-file-href>../cat/d.html</qti-file-href><qti-resource-icon>${icon}</qti-resource-icon></qti-digital-material></qti-companion-materials-info>`;
  const itemWithIcon = (icon: string): string => itemXml('q1', '<p>x</p>', material(icon));

  function withIcon(icon: string): QtiPackage {
    const pkg = cp.createPackage({ identifier: 'PKG' });
    cp.addFile(pkg, 'cat/d.html', cp.textToBytes('<p>d</p>'));
    cp.addFile(pkg, 'cat/i.png', new Uint8Array([1]));
    cp.addItem(pkg, parseDocument(itemWithIcon(icon)) as never, { path: 'items/q1.xml' });
    cp.finalizePackage(pkg);
    return pkg;
  }

  it('is a reference of the document and a file of its resource', () => {
    const pkg = withIcon('../cat/i.png');
    const doc = parseDocument(dec(pkg.files.get('items/q1.xml')));
    expect(cp.documentReferences(doc, 'items/q1.xml').media).toContain('cat/i.png');
    const r = cp.getResources(pkg.manifest.root).find((x) => x.files.includes('items/q1.xml'));
    expect(r?.files).toContain('cat/i.png');
  });

  it('follows a rename and a move; stays valid', async () => {
    const pkg = withIcon('../cat/i.png');
    cp.renameFile(pkg, 'cat/i.png', 'icons/j.png');
    expect(dec(pkg.files.get('items/q1.xml'))).toContain(
      '<qti-resource-icon>../icons/j.png</qti-resource-icon>',
    );
    cp.renameFile(pkg, 'items/q1.xml', 'deep/er/q1.xml');
    expect(dec(pkg.files.get('deep/er/q1.xml'))).toContain(
      '<qti-resource-icon>../../icons/j.png</qti-resource-icon>',
    );
    cp.finalizePackage(pkg);
    await expectValid(pkg);
  });

  it('is retargeted and removed per document like qti-file-href; the card stays valid', async () => {
    const pkg = withIcon('../cat/i.png');
    const doc = parseDocument(dec(pkg.files.get('items/q1.xml')));
    expect(cp.retargetReference(doc, 'items/q1.xml', 'cat/i.png', 'cat/k.png')).toBeGreaterThan(0);
    expect(serializeXml(doc)).toContain('<qti-resource-icon>../cat/k.png</qti-resource-icon>');
    cp.removeReferences(doc, 'items/q1.xml', 'cat/k.png');
    expect(serializeXml(doc)).not.toContain('qti-resource-icon');
    expect(serializeXml(doc)).toContain('qti-file-href');
    pkg.files.set('items/q1.xml', cp.textToBytes(serializeXml(doc)));
    cp.finalizePackage(pkg);
    await expectValid(pkg);
  });
});

describe('unlinkSharedText flattens only the row of the removed placement (ADR 0050 repair 6)', () => {
  const OTHER = `<div class="qti-layout-row"><div class="qti-layout-col12"><p>alone</p></div></div>`;
  const EMPTY = `<div class="qti-layout-row"/>`;
  const MINE = `<div class="qti-layout-row"><div class="qti-layout-col6"><div class="qti-shared-stimulus" data-stimulus-idref="story"/></div><div class="qti-layout-col6"><p>Question text</p></div></div>`;

  it('leaves another row with one column, and an empty row, as the author made them', async () => {
    const pkg = build(`${OTHER}${MINE}${EMPTY}`);
    cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    expect(cp.unlinkSharedText(pkg, 'items/q1.xml', 'story')).toMatchObject({
      ok: true,
      placementsRemoved: 1,
    });
    const xml = dec(pkg.files.get('items/q1.xml'));
    expect(xml).toContain(OTHER);
    expect(xml).toContain('<div class="qti-layout-row"/>');
    expect(xml).not.toContain('qti-layout-col6');
    expect(xml).toContain('<p>Question text</p>');
    await expectValid(pkg);
  });

  it('keeps the row of a placement that still has two columns', async () => {
    const two = `<div class="qti-layout-row"><div class="qti-layout-col4"><div data-stimulus-idref="story"/></div><div class="qti-layout-col4"><p>a</p></div><div class="qti-layout-col4"><p>b</p></div></div>`;
    const pkg = build(two);
    cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    cp.unlinkSharedText(pkg, 'items/q1.xml', 'story');
    const xml = dec(pkg.files.get('items/q1.xml'));
    expect(xml).toContain('qti-layout-row');
    expect(xml).toContain('<p>a</p>');
    await expectValid(pkg);
  });
});

describe('makeSharedText refuses what would break (ADR 0050, spec brief §4.2)', () => {
  it('refuses a block with an id that the staying part references (IDREF-01)', () => {
    const pkg = build('<p id="note">A note</p><p>Text</p>');
    const body = dec(pkg.files.get('items/q1.xml')).replace(
      '<qti-choice-interaction ',
      '<qti-choice-interaction aria-describedby="note" ',
    );
    pkg.files.set('items/q1.xml', cp.textToBytes(body));
    const before = snapshot(pkg);
    const r = cp.makeSharedText(pkg, 'items/q1.xml', {
      blocks: [0],
      path: 'stimuli/s.xml',
      title: 'S',
    });
    expect(r.ok).toBe(false);
    expect(r.messages[0]).toMatchObject({
      code: 'cp.shared-text-id-referenced',
      params: { id: 'note' },
    });
    expect(snapshot(pkg)).toEqual(before);
  });

  it('refuses a block that references an id which stays behind', () => {
    const pkg = build('<p aria-labelledby="head">Text</p><h2 id="head">Head</h2>');
    const r = cp.makeSharedText(pkg, 'items/q1.xml', {
      blocks: [0],
      path: 'stimuli/s.xml',
      title: 'S',
    });
    expect(r.messages[0]).toMatchObject({ code: 'cp.shared-text-id-referenced' });
  });

  it('moves a block with an id that nothing references, and both ends of a reference together', async () => {
    const pkg = build('<p id="a" aria-describedby="b">One</p><p id="b">Two</p><p>Rest</p>');
    const r = cp.makeSharedText(pkg, 'items/q1.xml', {
      blocks: [0, 1],
      path: 'stimuli/s.xml',
      title: 'S',
    });
    expect(r.ok).toBe(true);
    await expectValid(pkg);
  });

  it('refuses a block that holds a placement of another shared text', () => {
    const pkg = build('<div class="qti-shared-stimulus" data-stimulus-idref="story"/><p>Text</p>');
    cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    const before = snapshot(pkg);
    const r = cp.makeSharedText(pkg, 'items/q1.xml', {
      blocks: [0, 1],
      path: 'stimuli/s.xml',
      title: 'S',
    });
    expect(r.ok).toBe(false);
    expect(r.messages[0]).toMatchObject({
      code: 'cp.shared-text-placement',
      params: { reference: 'story' },
    });
    expect(snapshot(pkg)).toEqual(before);
  });
});

describe('copyStimulusForItem with a new title', () => {
  it('writes the title on the stimulus and on the reference of the item', async () => {
    const pkg = build('<p>Text</p>');
    cp.linkSharedText(pkg, 'items/q1.xml', 'stimuli/story.xml');
    const r = cp.copyStimulusForItem(pkg, 'items/q1.xml', 'story', { title: 'A new title' });
    expect(r.ok).toBe(true);
    expect(dec(pkg.files.get(r.stimulusPath as string))).toContain('title="A new title"');
    expect(dec(pkg.files.get('items/q1.xml'))).toMatch(
      /<qti-assessment-stimulus-ref[^>]*title="A new title"/,
    );
    expect(dec(pkg.files.get('items/q1.xml'))).not.toContain('The story');
    await expectValid(pkg);
  });
});

describe('makeSharedText with place (ADR 0040, impl§3.7.7)', () => {
  it('leaves a placement where the first block stood; item and stimulus stay valid and linked', async () => {
    const pkg = build('<p>Intro</p><p>Text one</p><p>Text two</p>');
    const r = cp.makeSharedText(pkg, 'items/q1.xml', {
      blocks: [1, 2],
      path: 'stimuli/s.xml',
      title: 'S',
      refIdentifier: 'shared',
      place: true,
    });
    expect(r.ok).toBe(true);
    const xml = dec(pkg.files.get('items/q1.xml'));
    expect(xml).toMatch(
      /<p>Intro<\/p>\s*<div class="qti-shared-stimulus" data-stimulus-idref="shared"\/>\s*<qti-choice-interaction/,
    );
    expect(xml).not.toContain('Text one');
    expect(dec(pkg.files.get('stimuli/s.xml'))).toContain('Text two');
    await expectValid(pkg);
  });

  it('leaves no placement without the option', () => {
    const pkg = build('<p>Text</p>');
    cp.makeSharedText(pkg, 'items/q1.xml', { blocks: [0], path: 'stimuli/s.xml', title: 'S' });
    expect(dec(pkg.files.get('items/q1.xml'))).not.toContain('data-stimulus-idref');
  });
});
