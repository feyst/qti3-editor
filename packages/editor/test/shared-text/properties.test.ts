// Properties of a shared text and of its link in a question (ADR 0057). Spec: info§4.3
// (qti-assessment-stimulus), info§5.137 (qti-stimulus-body), info§7.6 (qti-assessment-stimulus-ref),
// impl§3.7.7 Shared Stimulus (data-stimulus-idref, qti-shared-stimulus; ADR 0040). Every written
// document is checked against the ASI 3.0.1 XSD in the last test.
import {
  cp,
  parseItem,
  parseStimulus,
  serializeItem,
  type ItemDocument,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { sharedText as S } from '../../src';
import { validateXsd } from '../helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const REF = (id: string, href: string) =>
  `<qti-assessment-stimulus-ref identifier="${id}" href="${href}" title="Bees"/>`;
const item = (refs: string, body = '<p>Question 1</p>') =>
  parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="q1" title="Question 1" adaptive="false" time-dependent="false">
  ${refs}
  <qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`);
const stimulus = (id: string) =>
  parseStimulus(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-stimulus xmlns="${NS}" identifier="${id}" title="The life of a bee" xml:lang="en">
  <qti-stimulus-body><p>Bees.</p></qti-stimulus-body>
</qti-assessment-stimulus>`);

function pkg(body?: string): cp.QtiPackage {
  const p = cp.createPackage({ identifier: 'PKG-1' });
  cp.addStimulus(p, stimulus('bees'), { path: 'stimuli/bees.xml' });
  cp.addStimulus(p, stimulus('ants'), { path: 'stimuli/ants.xml' });
  const refs = `${REF('bees', '../stimuli/bees.xml')}${REF('ants', '../stimuli/ants.xml')}`;
  cp.addItem(p, item(refs, body), { path: 'items/q1.xml' });
  return p;
}
const text = (p: cp.QtiPackage, path: string) =>
  cp.bytesToText(p.files.get(path) ?? new Uint8Array());
const q1 = (p: cp.QtiPackage) => parseItem(text(p, 'items/q1.xml'));
const bodyXml = (p: cp.QtiPackage) =>
  /<qti-item-body>([\s\S]*)<\/qti-item-body>/.exec(text(p, 'items/q1.xml'))?.[1] ?? '';

const serializeBody = (item: ItemDocument) =>
  /<qti-item-body>([\s\S]*)<\/qti-item-body>/.exec(serializeItem(item))?.[1] ?? '';

const written: Record<string, string> = {};

describe('the properties of a shared text write the XML (ASI 3.0.1)', () => {
  // [matrix row, attribute, value]
  for (const [row, name, value] of [
    ['identifier', 'identifier', 'bees-2026'],
    ['title', 'title', 'Bees and honey'],
    ['label', 'label', 'Reading 1'],
    ['xml:lang', 'xml:lang', 'nl'],
    ['tool-name', 'tool-name', 'QTI 3 Editor'],
    ['tool-version', 'tool-version', '0.1'],
    ['data-*', 'data-origin', 'bank-7'],
  ] as const) {
    it(`[asi-3.0.1:qti-assessment-stimulus/@${row}] Shared text`, () => {
      const p = pkg();
      const el = S.stimulusElement(p, 'stimuli/bees.xml');
      expect(el?.attributes['identifier']).toBe('bees');
      const r = S.setStimulusAttributes(p, 'stimuli/bees.xml', {
        ...el?.attributes,
        [name]: value,
      });
      expect(r.changed).toEqual(['stimuli/bees.xml']);
      const xml = text(p, 'stimuli/bees.xml');
      expect(/<qti-assessment-stimulus [^>]*>/.exec(xml)?.[0]).toContain(`${name}="${value}"`);
      // The text of the stimulus stays.
      expect(xml).toContain('<qti-stimulus-body><p>Bees.</p></qti-stimulus-body>');
      // The same again: nothing changes.
      expect(
        S.setStimulusAttributes(p, 'stimuli/bees.xml', {
          ...S.stimulusElement(p, 'stimuli/bees.xml')?.attributes,
        }).changed,
      ).toEqual([]);
      written[`stimulus-${name}`] = xml;
    });
  }

  it('[asi-3.0.1:qti-stimulus-body/@lang | asi-3.0.1:qti-stimulus-body/@class | asi-3.0.1:qti-stimulus-body/@data-*] Attributes of the text', () => {
    const p = pkg();
    const r = S.setStimulusBodyAttributes(p, 'stimuli/bees.xml', {
      lang: 'nl',
      class: 'calm',
      'data-origin': 'bank-7',
    });
    expect(r.changed).toEqual(['stimuli/bees.xml']);
    const xml = text(p, 'stimuli/bees.xml');
    const tag = /<qti-stimulus-body[^>]*>/.exec(xml)?.[0] ?? '';
    for (const a of ['lang="nl"', 'class="calm"', 'data-origin="bank-7"']) expect(tag).toContain(a);
    expect(S.stimulusBodyElement(p, 'stimuli/bees.xml')?.attributes['lang']).toBe('nl');
    written['body'] = xml;
  });

  it('[asi-3.0.1:qti-stimulus-body/@xml:lang] kept and changeable when it was read (ADR 0016 §1)', () => {
    const p = pkg();
    S.setStimulusBodyAttributes(p, 'stimuli/bees.xml', { 'xml:lang': 'de' });
    expect(text(p, 'stimuli/bees.xml')).toContain('<qti-stimulus-body xml:lang="de">');
    S.setStimulusBodyAttributes(p, 'stimuli/bees.xml', { 'xml:lang': 'fr' });
    const xml = text(p, 'stimuli/bees.xml');
    expect(xml).toContain('<qti-stimulus-body xml:lang="fr">');
    written['body-xml-lang'] = xml;
  });

  it('[asi-3.0.1:qti-assessment-stimulus-ref/@data-*] Attributes of the link', () => {
    const p = pkg();
    const ref = S.stimulusRefElement(p, 'items/q1.xml', 'stimuli/bees.xml');
    expect(ref?.attributes['identifier']).toBe('bees');
    const r = S.setStimulusRefAttributes(p, 'items/q1.xml', 'bees', {
      ...ref?.attributes,
      'data-origin': 'bank-7',
    });
    expect(r.changed).toEqual(['items/q1.xml']);
    const xml = text(p, 'items/q1.xml');
    const tag = /<qti-assessment-stimulus-ref [^>]*identifier="bees"[^>]*>/.exec(xml)?.[0] ?? '';
    for (const a of ['data-origin="bank-7"', 'href="../stimuli/bees.xml"', 'title="Bees"'])
      expect(tag).toContain(a);
    // An unknown reference changes nothing.
    expect(S.setStimulusRefAttributes(p, 'items/q1.xml', 'wasps', {}).changed).toEqual([]);
    written['ref-data'] = xml;
  });
});

describe('where the question shows a shared text (impl§3.7.7, ADR 0040)', () => {
  it('[impl:data-stimulus-idref | impl:qti-shared-stimulus] Above the question', () => {
    const p = pkg();
    expect(S.placeOf(q1(p), 'bees')).toBe('player');
    expect(S.placeSharedText(p, 'items/q1.xml', 'bees', 'above').changed).toEqual(['items/q1.xml']);
    expect(bodyXml(p)).toBe(
      '<div class="qti-shared-stimulus" data-stimulus-idref="bees"/><p>Question 1</p>',
    );
    expect(S.placeOf(q1(p), 'bees')).toBe('above');
    // Again: nothing changes.
    expect(S.placeSharedText(p, 'items/q1.xml', 'bees', 'above').changed).toEqual([]);
    written['place-above'] = text(p, 'items/q1.xml');
  });

  it('[impl:data-stimulus-idref] Left of the question, then Right, then the player decides', () => {
    const p = pkg();
    S.placeSharedText(p, 'items/q1.xml', 'bees', 'left');
    expect(bodyXml(p)).toBe(
      '<div class="qti-layout-row"><div class="qti-layout-col6"><div class="qti-shared-stimulus" data-stimulus-idref="bees"/></div><div class="qti-layout-col6"><p>Question 1</p></div></div>',
    );
    expect(S.placeOf(q1(p), 'bees')).toBe('left');
    written['place-left'] = text(p, 'items/q1.xml');
    // A second text joins the column, in the order of the references.
    S.placeSharedText(p, 'items/q1.xml', 'ants', 'left');
    expect(bodyXml(p)).toContain(
      '<div class="qti-layout-col6"><div class="qti-shared-stimulus" data-stimulus-idref="bees"/><div class="qti-shared-stimulus" data-stimulus-idref="ants"/></div>',
    );
    S.placeSharedText(p, 'items/q1.xml', 'ants', 'player');
    S.placeSharedText(p, 'items/q1.xml', 'bees', 'right');
    expect(bodyXml(p)).toBe(
      '<div class="qti-layout-row"><div class="qti-layout-col6"><p>Question 1</p></div><div class="qti-layout-col6"><div class="qti-shared-stimulus" data-stimulus-idref="bees"/></div></div>',
    );
    expect(S.placeOf(q1(p), 'bees')).toBe('right');
    written['place-right'] = text(p, 'items/q1.xml');
    // The player decides: the row goes, the question is plain content again.
    S.placeSharedText(p, 'items/q1.xml', 'bees', 'player');
    expect(bodyXml(p)).toBe('<p>Question 1</p>');
    expect(S.placeOf(q1(p), 'bees')).toBe('player');
  });

  it('[impl:data-stimulus-idref] placeInItem does the same on the item the page has, without the package', () => {
    const p = pkg();
    const before = q1(p);
    const left = S.placeInItem(before, 'bees', 'left');
    expect(left && S.placeOf(left, 'bees')).toBe('left');
    // The item it was given stays as it was; the same place again is null.
    expect(S.placeOf(before, 'bees')).toBe('player');
    expect(left && S.placeInItem(left, 'bees', 'left')).toBeNull();
    expect(S.placeInItem(before, 'wasps', 'left')).toBeNull();
  });

  it('keeps the widths of a row that was read, and writes the nested form for the flat one', () => {
    const p = pkg(
      '<div class="qti-layout-row"><div class="qti-layout-col4 qti-shared-stimulus" data-stimulus-idref="bees"/><div class="qti-layout-col8"><p>Question 1</p></div></div>',
    );
    expect(S.placeOf(q1(p), 'bees')).toBe('left');
    S.placeSharedText(p, 'items/q1.xml', 'ants', 'left');
    expect(bodyXml(p)).toBe(
      '<div class="qti-layout-row"><div class="qti-layout-col4"><div class="qti-shared-stimulus" data-stimulus-idref="bees"/><div class="qti-shared-stimulus" data-stimulus-idref="ants"/></div><div class="qti-layout-col8"><p>Question 1</p></div></div>',
    );
    written['place-widths'] = text(p, 'items/q1.xml');
  });

  it('[impl:data-stimulus-idref | impl:qti-shared-stimulus] placeAtBlock: at the cursor, before the block, the old place gone', () => {
    const p = pkg(
      '<div class="qti-shared-stimulus" data-stimulus-idref="bees"/><p>Read this:</p><p>Question 1</p>',
    );
    const item = q1(p);
    // Page blocks 0, 1, 2: the dock, "Read this:", "Question 1". Before block 2:
    const here = S.placeAtBlock(item, 'bees', 2);
    expect(here && serializeBody(here)).toBe(
      '<p>Read this:</p><div class="qti-shared-stimulus" data-stimulus-idref="bees"/><p>Question 1</p>',
    );
    expect(here && S.placeOf(here, 'bees')).toBe('other');
    // At the very start it is "above"; the same block again changes nothing.
    const top = here && S.placeAtBlock(here, 'bees', 0);
    expect(top && S.placeOf(top, 'bees')).toBe('above');
    expect(top && S.placeAtBlock(top, 'bees', 0)).toBeNull();
    // Not while the text stands beside the question (the row is one block), nor for an unknown ref.
    const left = S.placeInItem(item, 'bees', 'left');
    expect(left && S.placeAtBlock(left, 'bees', 0)).toBeNull();
    expect(S.placeAtBlock(item, 'wasps', 1)).toBeNull();
    if (here) written['place-here'] = serializeItem(here);
  });

  it('calls a docking element elsewhere in the question "other" and leaves it until a place is chosen', () => {
    const p = pkg('<p>Read this:</p><div data-stimulus-idref="bees"/><p>Question 1</p>');
    expect(S.placeOf(q1(p), 'bees')).toBe('other');
    S.placeSharedText(p, 'items/q1.xml', 'bees', 'above');
    expect(bodyXml(p)).toBe(
      '<div class="qti-shared-stimulus" data-stimulus-idref="bees"/><p>Read this:</p><p>Question 1</p>',
    );
  });
});

describe('style sheets of a shared text', () => {
  it('[asi-3.0.1:qti-stylesheet] sets them before the text, reads them back, removes them again', () => {
    const p = pkg();
    expect(S.stimulusStylesheets(p, 'stimuli/bees.xml')).toEqual([]);
    const r = S.setStimulusStylesheets(p, 'stimuli/bees.xml', [
      { href: 'bees.css', type: '', media: 'screen', title: 'Bees' },
    ]);
    expect(r.changed).toEqual(['stimuli/bees.xml']);
    expect(S.stimulusStylesheets(p, 'stimuli/bees.xml')).toEqual([
      { href: 'bees.css', type: 'text/css', media: 'screen', title: 'Bees' },
    ]);
    const xml = text(p, 'stimuli/bees.xml');
    expect(xml.indexOf('qti-stylesheet')).toBeLessThan(xml.indexOf('qti-stimulus-body'));
    expect(
      S.setStimulusStylesheets(p, 'stimuli/bees.xml', S.stimulusStylesheets(p, 'stimuli/bees.xml'))
        .changed,
    ).toEqual([]);
    written['stimulus-css'] = xml;
    S.setStimulusStylesheets(p, 'stimuli/bees.xml', []);
    expect(text(p, 'stimuli/bees.xml')).not.toContain('qti-stylesheet');
  });
});

describe('a new shared text', () => {
  it('[asi-3.0.1:qti-assessment-stimulus | asi-3.0.1:qti-assessment-stimulus/@identifier | asi-3.0.1:qti-assessment-stimulus/@xml:lang] File › New › Shared text', () => {
    const p = pkg();
    const path = S.sharedTextPath(p, 'The life of a bee');
    const r = S.newSharedText(p, { title: 'The life of a bee', lang: 'en', path });
    expect(r.path).toBe('stimuli/the-life-of-a-bee.xml');
    expect(r.changed).toEqual([path, 'imsmanifest.xml']);
    const el = S.stimulusElement(p, path);
    expect(el?.attributes).toEqual({
      identifier: 'the-life-of-a-bee',
      title: 'The life of a bee',
      'xml:lang': 'en',
    });
    // A resource of its own on the package list.
    const sheet = S.readSheet(p);
    expect(sheet.columns.some((c) => c.kind === 'stimulus' && c.path === path)).toBe(true);
    written['new'] = text(p, path);
  });

  it('the identifier from a title (walkthrough H6): words joined by -, unique, a letter first', () => {
    const p = pkg();
    const path = S.sharedTextPath(p, 'New shared text');
    S.newSharedText(p, { title: 'New shared text', path });
    expect(S.stimulusElement(p, path)?.attributes['identifier']).toBe('new-shared-text');
    // Its own identifier does not count; one of another stimulus does.
    expect(S.identifierForTitle(p, 'New shared text', path)).toBe('new-shared-text');
    expect(S.identifierForTitle(p, 'Whales and sharks', path)).toBe('whales-and-sharks');
    expect(S.identifierForTitle(p, 'Bees', path)).toBe('bees-2');
    expect(S.identifierForTitle(p, 'Éclair über café', path)).toBe('eclair-uber-cafe');
    expect(S.identifierForTitle(p, '1914', path)).toBe('S-1914');
    expect(S.identifierForTitle(p, '!!!', path)).toBe('shared-text');
    // Written as the new identifier, the stimulus stays valid.
    const attrs = { ...S.stimulusElement(p, path)?.attributes };
    S.setStimulusAttributes(p, path, {
      ...attrs,
      title: 'Whales and sharks',
      identifier: S.identifierForTitle(p, 'Whales and sharks', path),
    });
    written['titled'] = text(p, path);
  });

  it('[asi-3.0.1] every document written above is valid against the XSD', async () => {
    const result = await validateXsd(written);
    const invalid = Object.entries(result).filter(([, v]) => !v.valid);
    expect(invalid.map(([k, v]) => `${k}: ${v.errors.join('; ')}`)).toEqual([]);
  });
});
