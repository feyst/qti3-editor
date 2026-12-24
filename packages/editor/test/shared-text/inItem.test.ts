// The shared texts of a question as heads on its page (ADR 0050 step 3, variant B). Spec: info§7.6
// (qti-assessment-stimulus-ref), info§4.3 and info§5.137 (qti-assessment-stimulus and its
// qti-stimulus-body), STIM-01 (a reference whose file is missing), PKG-03 (the dependency of the
// item on the stimulus). The written documents are checked against the ASI 3.0.1 XSD. What the
// browser adds (the dialogs, the focus, one undo step of the page) is in the e2e shared-text*.
import { cp, parseItem, parseStimulus, parseXml } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { sharedText as S } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const item = (n: number, refs: string) =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q${String(n)}" title="Question ${String(n)}" adaptive="false" time-dependent="false">
  ${refs}
  <qti-item-body><p>Question ${String(n)}</p></qti-item-body>
</qti-assessment-item>`);
const REF = (id: string, href: string) =>
  `<qti-assessment-stimulus-ref identifier="${id}" href="${href}" title="Old title"/>`;

function pkg(): cp.QtiPackage {
  const p = cp.createPackage({ identifier: 'PKG-1' });
  cp.addStimulus(
    p,
    parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="bees" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees.</p><p>They make honey.</p></qti-stimulus-body>
</qti-assessment-stimulus>`),
    { path: 'stimuli/bees.xml' },
  );
  const refs = `${REF('bees', '../stimuli/bees.xml')}${REF('gone', '../stimuli/gone.xml')}`;
  cp.addItem(p, item(1, refs), { path: 'items/q1.xml' });
  cp.addItem(p, item(2, REF('bees', '../stimuli/bees.xml')), { path: 'items/q2.xml' });
  return p;
}

describe('shared texts in a question', () => {
  it('are the stimulus refs of the item, with their text and the questions that use them', () => {
    const p = pkg();
    const q1 = parseItem(cp.bytesToText(p.files.get('items/q1.xml') ?? new Uint8Array()));
    const heads = S.sharedTextsIn(p, 'items/q1.xml', q1);
    expect(heads.map((h) => [h.refIdentifier, h.path, h.title, h.missing])).toEqual([
      ['bees', 'stimuli/bees.xml', 'The life of a bee', false],
      // STIM-01: the file is not there; the head keeps the title of the ref.
      ['gone', 'stimuli/gone.xml', 'Old title', true],
    ]);
    expect(heads[0]?.usedBy).toEqual(['items/q1.xml', 'items/q2.xml']);
    expect(heads[0]?.lang).toBe('en');
    expect(heads[0]?.body.filter((n) => n.kind === 'element').length).toBe(2);
    expect(heads[1]?.usedBy).toEqual([]);
  });

  it('write a new text into the stimulus file and keep the rest of it', async () => {
    const p = pkg();
    const q1 = parseItem(cp.bytesToText(p.files.get('items/q1.xml') ?? new Uint8Array()));
    const [bees] = S.sharedTextsIn(p, 'items/q1.xml', q1);
    const nodes = parseXml(
      `<qti-stimulus-body xmlns="${NS}"><h2>Bees</h2><p>Bees live in a hive.</p></qti-stimulus-body>`,
    ).root.children;
    expect(S.setSharedTextBody(p, 'stimuli/bees.xml', nodes)).toBe(true);
    // The same text again changes nothing; no stimulus at the path changes nothing.
    expect(S.setSharedTextBody(p, 'stimuli/bees.xml', nodes)).toBe(false);
    expect(S.setSharedTextBody(p, 'items/q1.xml', nodes)).toBe(false);
    const xml = cp.bytesToText(p.files.get('stimuli/bees.xml') ?? new Uint8Array());
    expect(xml).toContain('<h2>Bees</h2><p>Bees live in a hive.</p>');
    expect(xml).toContain('title="The life of a bee"');
    expect(xml).toContain('xml:lang="en"');
    // Both questions show the new text.
    const after = S.sharedTextsIn(p, 'items/q1.xml', q1)[0];
    expect(after?.path).toBe(bees?.path);
    expect(after?.body.length).toBe(2);
    const result = await validateXsd({ 'bees.xml': xml });
    expect(Object.values(result).every((r) => r.valid)).toBe(true);
  });

  it('[asi-3.0.1:qti-assessment-stimulus-ref | PKG-03] Insert › Shared text… gives the question the reference and its resource the dependency; Remove from this item takes both away and keeps the text', async () => {
    const p = pkg();
    cp.addItem(p, item(3, ''), { path: 'items/q3.xml' });
    const resource = (path: string) =>
      cp.getResources(p.manifest.root).find((r) => r.files.includes(path));
    const bees = resource('stimuli/bees.xml')?.identifier;
    expect(bees).toBeTruthy();

    const linked = cp.linkSharedText(p, 'items/q3.xml', 'stimuli/bees.xml');
    expect(linked).toMatchObject({ ok: true, refIdentifier: 'bees' });
    const xml = cp.bytesToText(p.files.get('items/q3.xml') ?? new Uint8Array());
    expect(xml).toMatch(/<qti-assessment-stimulus-ref [^>]*href="\.\.\/stimuli\/bees\.xml"/);
    expect(resource('items/q3.xml')?.dependencies).toContain(bees);
    // The head of the question, and the other questions see one more user.
    const q3 = parseItem(xml);
    expect(S.sharedTextsIn(p, 'items/q3.xml', q3)[0]?.usedBy).toEqual([
      'items/q1.xml',
      'items/q2.xml',
      'items/q3.xml',
    ]);
    const result = await validateXsd({ 'q3.xml': xml });
    expect(Object.values(result).every((r) => r.valid)).toBe(true);

    expect(cp.unlinkSharedText(p, 'items/q3.xml', 'bees').ok).toBe(true);
    expect(cp.bytesToText(p.files.get('items/q3.xml') ?? new Uint8Array())).not.toContain(
      'qti-assessment-stimulus-ref',
    );
    expect(resource('items/q3.xml')?.dependencies ?? []).not.toContain(bees);
    // The shared text stays in the package, for the questions that still use it.
    expect(cp.bytesToText(p.files.get('stimuli/bees.xml') ?? new Uint8Array())).toContain(
      '<p>Bees.</p>',
    );
  });

  it('[asi-3.0.1:qti-assessment-stimulus | asi-3.0.1:qti-stimulus-body] Only in this item: the copy gets the new text, the other question keeps the shared one (ADR 0062 G6)', async () => {
    const p = pkg();
    const copy = cp.copyStimulusForItem(p, 'items/q2.xml', 'bees');
    expect(copy.ok).toBe(true);
    const path = copy.stimulusPath ?? '';
    expect(path).toBe('stimuli/bees-copy.xml');
    const nodes = parseXml(
      `<qti-stimulus-body xmlns="${NS}"><p>Bees.</p><p>Only for q2.</p></qti-stimulus-body>`,
    ).root.children;
    expect(S.setSharedTextBody(p, path, nodes)).toBe(true);
    const text = (file: string) => cp.bytesToText(p.files.get(file) ?? new Uint8Array());
    // q2 points to its copy, q1 to the shared text, which did not change.
    expect(text('items/q2.xml')).toContain('href="../stimuli/bees-copy.xml"');
    expect(text('items/q1.xml')).toContain('href="../stimuli/bees.xml"');
    expect(text('stimuli/bees.xml')).not.toContain('Only for q2.');
    expect(text(path)).toContain('<p>Only for q2.</p>');
    const q2 = parseItem(text('items/q2.xml'));
    expect(S.sharedTextsIn(p, 'items/q2.xml', q2)[0]?.usedBy).toEqual(['items/q2.xml']);
    // A resource of its own, and q2 depends on it (PKG-03).
    const resource = (file: string) =>
      cp.getResources(p.manifest.root).find((r) => r.files.includes(file));
    expect(resource(path)?.identifier).toBeTruthy();
    expect(resource('items/q2.xml')?.dependencies).toContain(resource(path)?.identifier);
    const result = await validateXsd({ 'q2.xml': text('items/q2.xml'), 'copy.xml': text(path) });
    expect(Object.values(result).every((r) => r.valid)).toBe(true);
  });
});
