// @vitest-environment jsdom
import { parseItem, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { graphicAssociateKind } from '../../src/view/interactions/graphic/graphicAssociate';
import { graphicGapMatchKind } from '../../src/view/interactions/graphic/graphicGapMatch';
import { graphicOrderKind } from '../../src/view/interactions/graphic/graphicOrder';
import { hotspotKind } from '../../src/view/interactions/graphic/hotspot';
import { selectPointKind } from '../../src/view/interactions/graphic/selectPoint';
import type { InteractionKind, TryHandle } from '../../src/view/interactions/kind';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;

const IMG =
  '<img src="images/nl-map.png" alt="A map of the Netherlands" width="600" height="400"/>';
const areas = (tag: string, extra = '') => `
  <${tag} identifier="A1" shape="rect" coords="270,155,390,185" hotspot-label="Amsterdam"${extra}/>
  <${tag} identifier="A2" shape="circle" coords="245,240,15" hotspot-label="The Hague"${extra}/>
  <${tag} identifier="A3" shape="poly" coords="260,250,300,250,280,290" hotspot-label="Rotterdam"${extra}/>`;

function interaction(body: string): XmlElement {
  const doc = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="identifier"/>
<qti-item-body>${body}</qti-item-body>
</qti-assessment-item>`);
  const find = (nodes: readonly XmlNode[]): XmlElement | undefined => {
    for (const n of nodes) {
      if (n.kind !== 'element') continue;
      if (n.name.endsWith('-interaction')) return n;
      const deeper = find(n.children);
      if (deeper) return deeper;
    }
    return undefined;
  };
  const found = find(doc.root.children);
  if (!found) throw new Error('no interaction');
  return found;
}

function build(kind: InteractionKind, xml: XmlElement, key: string[] = []) {
  const host = document.createElement('div');
  document.body.append(host);
  const spec = kind.tryIt;
  if (!spec) throw new Error('no Try it');
  const handle: TryHandle = spec.build(host, { t, xml, key, state: {}, uid: 'u1' });
  return { host, handle };
}

const hits = (host: HTMLElement) => Array.from(host.querySelectorAll<SVGElement>('.qe-try-hit'));

/** Text a sighted student sees: everything not hidden for screen readers only. */
const visibleText = (host: HTMLElement) => {
  const clone = host.cloneNode(true) as HTMLElement;
  for (const sr of Array.from(clone.querySelectorAll('.qe-sr'))) sr.remove();
  return clone.textContent;
};

describe('Try it on a picture with areas (user test #4)', () => {
  it('hotspot: the picture with one shape per area, the names only as accessible names', () => {
    const xml = interaction(
      `<qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">${IMG}${areas('qti-hotspot-choice')}</qti-hotspot-interaction>`,
    );
    const { host, handle } = build(hotspotKind, xml);
    expect(host.querySelector('img')?.getAttribute('src')).toBe('images/nl-map.png');
    const shapes = hits(host);
    expect(shapes.map((s) => s.tagName)).toEqual(['rect', 'circle', 'polygon']);
    expect(shapes.map((s) => s.getAttribute('aria-label'))).toEqual([
      'Amsterdam',
      'The Hague',
      'Rotterdam',
    ]);
    expect(
      shapes.every(
        (s) => s.getAttribute('role') === 'button' && s.getAttribute('tabindex') === '0',
      ),
    ).toBe(true);
    expect(host.querySelector('button')).toBeNull();
    expect(visibleText(host)).not.toMatch(/Amsterdam|Hague|Rotterdam/);
    // one answer: a second click moves the choice
    shapes[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    shapes[2]?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(handle.given()).toEqual(['A3']);
    expect(shapes.map((s) => s.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);
    expect(host.querySelector('[role="group"]')?.getAttribute('aria-label')).toContain(
      'A map of the Netherlands',
    );
  });

  it('hotspot: Fill in the correct answer presses the key areas', () => {
    const xml = interaction(
      `<qti-hotspot-interaction response-identifier="RESPONSE" max-choices="0">${IMG}${areas('qti-hotspot-choice')}</qti-hotspot-interaction>`,
    );
    const { host, handle } = build(hotspotKind, xml, ['A1', 'A2']);
    handle.fill();
    expect(handle.given()).toEqual(['A1', 'A2']);
    expect(hits(host).map((s) => s.getAttribute('aria-pressed'))).toEqual([
      'true',
      'true',
      'false',
    ]);
  });

  it('graphic order: clicks give the order, shown as numbers on the picture', () => {
    const xml = interaction(
      `<qti-graphic-order-interaction response-identifier="RESPONSE">${IMG}${areas('qti-hotspot-choice')}</qti-graphic-order-interaction>`,
    );
    const { host, handle } = build(graphicOrderKind, xml);
    const shapes = hits(host);
    shapes[1]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    shapes[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(handle.given()).toEqual(['A2', 'A1']);
    expect(visibleText(host)).toBe('21');
    expect(shapes[0]?.getAttribute('aria-description')).toContain('"n":2');
    expect(visibleText(host)).not.toMatch(/Amsterdam|Hague|Rotterdam/);
  });

  it('graphic associate: a pair is a line; the names are for screen readers only', () => {
    const xml = interaction(
      `<qti-graphic-associate-interaction response-identifier="RESPONSE" max-associations="0">${IMG}${areas('qti-associable-hotspot', ' match-max="1"')}</qti-graphic-associate-interaction>`,
    );
    const { host, handle } = build(graphicAssociateKind, xml);
    const shapes = hits(host);
    shapes[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    shapes[2]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(handle.given()).toEqual(['A1 A3']);
    expect(host.querySelectorAll('line.qe-try-line-pair')).toHaveLength(1);
    expect(visibleText(host)).not.toMatch(/Amsterdam|Hague|Rotterdam/);
    expect(host.querySelector('.qe-try-pairs.qe-sr')?.textContent).toContain('Amsterdam');
  });

  it('graphic gap match: the areas are shapes on the picture, the pieces stay buttons', () => {
    const xml =
      interaction(`<qti-graphic-gap-match-interaction response-identifier="RESPONSE">${IMG}
      <qti-gap-text identifier="G1" match-max="1">capital</qti-gap-text>
      ${areas('qti-associable-hotspot', ' match-max="1"')}</qti-graphic-gap-match-interaction>`);
    const { host, handle } = build(graphicGapMatchKind, xml);
    const piece = host.querySelector<HTMLButtonElement>('button[data-id="G1"]');
    expect(piece?.textContent).toBe('capital');
    piece?.click();
    hits(host)[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(handle.given()).toEqual(['G1 A1']);
    expect(visibleText(host)).not.toMatch(/Amsterdam|Hague|Rotterdam/);
    expect(host.querySelector('.qe-try-badge-text')?.textContent).toBe('capital');
  });

  it('[WCAG 1.3.2] graphic gap match: what went where is read in the pair of the language', () => {
    const xml =
      interaction(`<qti-graphic-gap-match-interaction response-identifier="RESPONSE">${IMG}
      <qti-gap-text identifier="G1" match-max="1">capital</qti-gap-text>
      ${areas('qti-associable-hotspot', ' match-max="1"')}</qti-graphic-gap-match-interaction>`);
    const { host } = build(graphicGapMatchKind, xml);
    host.querySelector<HTMLButtonElement>('button[data-id="G1"]')?.click();
    hits(host)[0]?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(host.querySelector('.qe-try-gg-pairs')?.textContent).toMatch(
      /^editor\.arrowPair \{"from":"capital","to":"/,
    );
  });

  it('select point: Fill in the correct answer gives the point of the key', () => {
    const point = interaction(
      `<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1">${IMG}</qti-select-point-interaction>`,
    );
    const select = build(selectPointKind, point, ['470 90']);
    select.handle.fill();
    expect(select.handle.given()).toEqual(['470 90']);
    expect(select.host.querySelectorAll('circle').length).toBeGreaterThan(0);
  });
});
