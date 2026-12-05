import { describe, expect, it } from 'vitest';
import { parseXml } from '../src/xml/parse';
import type { XmlDocument } from '../src/xml/nodes';
import { createPackage, textToBytes, usedBy, type QtiPackage } from '../src/cp';
import { QTI_ASI_NAMESPACE } from '../src/namespaces';

const NS = `xmlns="${QTI_ASI_NAMESPACE}"`;
const item = (id: string, inner = '', materials = ''): string =>
  `<qti-assessment-item ${NS} identifier="${id}" title="${id}" adaptive="false" time-dependent="false">${inner}${materials}<qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`;
const stimRef = (href: string): string =>
  `<qti-assessment-stimulus-ref identifier="s" href="${href}"/>`;
const calc =
  '<qti-companion-materials-info><qti-calculator><qti-calculator-type>basic</qti-calculator-type><qti-description>d</qti-description></qti-calculator></qti-companion-materials-info>';
const stimulus = (inner: string): string =>
  `<qti-assessment-stimulus ${NS} identifier="st" title="st"><qti-stylesheet href="css/s.css" type="text/css"/><qti-stimulus-body>${inner}</qti-stimulus-body></qti-assessment-stimulus>`;
const test = `<qti-assessment-test ${NS} identifier="t" title="t"><qti-test-part identifier="p" navigation-mode="linear" submission-mode="individual"><qti-assessment-section identifier="s" title="s" visible="true"><qti-assessment-item-ref identifier="r" href="items/a.xml"/></qti-assessment-section></qti-test-part></qti-assessment-test>`;

const FILES: Record<string, string> = {
  'items/a.xml': item('a', stimRef('../stim/s.xml'), calc),
  'items/b.xml': item('b', stimRef('../stim/s.xml')),
  'items/c.xml': item('c', '').replace(
    '<p>x</p>',
    '<img src="../img/c.png" alt="c"/><img src="../img/c.png" alt="again"/>',
  ),
  'stim/s.xml': stimulus('<p><img src="../img/shared.png" alt="s"/></p>'),
  'tests/t.xml': test,
};

function pkg(): QtiPackage {
  const p = createPackage({ identifier: 'pk' });
  for (const [path, xml] of Object.entries(FILES)) p.files.set(path, textToBytes(xml));
  return p;
}

describe('usedBy: one count for every view of the package', () => {
  it('[impl§3.7.7] counts the items that point at a shared text, not tests or the text itself', () => {
    expect(usedBy(pkg(), 'stim/s.xml').items).toEqual(['items/a.xml', 'items/b.xml']);
    expect(usedBy(pkg(), 'stim/s.xml').count).toBe(2);
  });

  it('[impl§3.7.7] normalises the path asked for', () => {
    expect(usedBy(pkg(), './stim/s.xml').count).toBe(2);
    expect(usedBy(pkg(), '../outside.xml').count).toBe(0);
  });

  it('counts a file once per item, however often the item shows it', () => {
    expect(usedBy(pkg(), 'img/c.png').items).toEqual(['items/c.xml']);
  });

  it('[impl§3.7.7] an item uses what the shared text it shows uses', () => {
    expect(usedBy(pkg(), 'img/shared.png').items).toEqual(['items/a.xml', 'items/b.xml']);
    expect(usedBy(pkg(), 'stim/css/s.css').count).toBe(2);
  });

  it('[info§5.33] counts companion materials by element', () => {
    expect(usedBy(pkg(), { material: 'qti-calculator' }).items).toEqual(['items/a.xml']);
    expect(usedBy(pkg(), { material: 'qti-rule' }).count).toBe(0);
  });

  it('gives the same answer for a package and for the parsed documents of it', () => {
    const p = pkg();
    const documents = new Map<string, XmlDocument>();
    for (const [path, bytes] of p.files)
      documents.set(path, parseXml(new TextDecoder().decode(bytes)));
    for (const target of [
      'stim/s.xml',
      'img/shared.png',
      'img/c.png',
      { material: 'qti-calculator' },
    ])
      expect(usedBy({ documents }, target)).toEqual(usedBy(p, target));
  });

  it('ignores files that are not well-formed XML', () => {
    const p = pkg();
    p.files.set('items/broken.xml', textToBytes('<qti-assessment-item'));
    expect(usedBy(p, 'stim/s.xml').count).toBe(2);
  });
});
