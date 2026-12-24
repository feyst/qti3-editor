// "Points for a right answer" on a question scored by an area mapping (select point, position
// object): the rule multiplies the mapping, which keeps its standard form of ADR 0030 (walkthrough of
// the graphic questions, 2026-12-24, H1). info§2.11.3.16 (product), info§2.11.1.6 (map response point), info§5.5 (area mapping), info§5.128.
import {
  parseItem,
  rp,
  serializeItem,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { maxOf, readAutoState, recognise, syncScoring } from '../src/view/scoring';
import { validateXsd } from './helpers';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<qti-assessment-item xmlns="${NS}" identifier="sun" title="Sun" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="point">
    <qti-correct-response><qti-value>470 90</qti-value></qti-correct-response>
    <qti-area-mapping default-value="0" upper-bound="1"><qti-area-map-entry shape="circle" coords="470,90,30" mapped-value="1"/></qti-area-mapping>
  </qti-response-declaration>
  <qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
  <qti-item-body>
    <qti-select-point-interaction response-identifier="RESPONSE" max-choices="1"><img src="images/sun.png" alt="The sun" width="600" height="400"/></qti-select-point-interaction>
    <p>Second question: <qti-text-entry-interaction response-identifier="RESPONSE_2"/></p>
  </qti-item-body>
</qti-assessment-item>`;

const find = (el: XmlElement, name: string): XmlElement | undefined => {
  if (el.name === name) return el;
  for (const c of el.children)
    if (c.kind === 'element') {
      const hit = find(c, name);
      if (hit) return hit;
    }
  return undefined;
};

function written(points: number | undefined) {
  const item = parseItem(ITEM);
  const children = structuredClone<XmlNode[]>([...item.root.children]);
  const xml = find(item.root, 'qti-select-point-interaction');
  if (!xml) throw new Error('no interaction');
  syncScoring(children, {
    adaptive: false,
    changed: true,
    interactions: [
      { id: 'RESPONSE', xml, state: points === undefined ? {} : { points } },
      {
        id: 'RESPONSE_2',
        xml: find(item.root, 'qti-text-entry-interaction') ?? xml,
        state: { scoring: 'none' },
      },
    ],
  });
  return { ...item, root: { ...item.root, children } };
}

describe('points for a right answer on a picture (area mapping)', () => {
  it('[info§2.11.3.16] 2 points: the rule is n × map-response-point, recognised, maximum 2, XSD-valid', async () => {
    const item = written(2);
    const xml = serializeItem(item, { asiVersion: 'preserve' });
    expect(xml).toMatch(
      /<qti-product>\s*<qti-base-value base-type="float">2<\/qti-base-value>\s*<qti-map-response-point identifier="RESPONSE"\/>/,
    );
    // The mapping keeps its standard form (ADR 0030).
    expect(xml).toContain('upper-bound="1"');
    const known = recognise(item.root.children, ['RESPONSE', 'RESPONSE_2']);
    expect(known.form).toBe('standard');
    expect(known.rules.find((r) => r.id === 'RESPONSE')).toMatchObject({ kind: 'area', n: 2 });
    const interaction = find(item.root, 'qti-select-point-interaction');
    const decl = find(item.root, 'qti-response-declaration');
    expect(interaction && maxOf('area', decl, interaction, 2)).toBe(2);
    expect(interaction && readAutoState(item.root, interaction)).toEqual({ points: 2 });
    expect(xml).toMatch(/identifier="MAXSCORE"[\s\S]*?<qti-value>2<\/qti-value>/);
    expect((await validateXsd({ item: xml }))['item']?.errors).toEqual([]);

    const s = rp.createItemSession(item.root);
    expect(s.submit({ RESPONSE: rp.single('point', [475, 92]) }).outcomes['SCORE']).toEqual(
      rp.single('float', 2),
    );
    const t = rp.createItemSession(item.root);
    expect(t.submit({ RESPONSE: rp.single('point', [100, 350]) }).outcomes['SCORE']).toEqual(
      rp.single('float', 0),
    );
  });

  it('1 point: the rule stays as it was, without a product', () => {
    const xml = serializeItem(written(undefined), { asiVersion: 'preserve' });
    expect(xml).not.toContain('qti-product');
    expect(xml).toContain('<qti-map-response-point identifier="RESPONSE"/>');
  });

  it('opened again, the 2 points stay', () => {
    const once = written(2);
    const xml = find(once.root, 'qti-select-point-interaction');
    if (!xml) throw new Error('no interaction');
    const children = structuredClone<XmlNode[]>([...once.root.children]);
    syncScoring(children, {
      adaptive: false,
      changed: true,
      interactions: [
        { id: 'RESPONSE', xml, state: {} },
        { id: 'RESPONSE_2', xml, state: { scoring: 'none' } },
      ],
    });
    const again = serializeItem(
      { ...once, root: { ...once.root, children } },
      { asiVersion: 'preserve' },
    );
    expect(again).toBe(serializeItem(once, { asiVersion: 'preserve' }));
  });
});
