// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { scoreItem } from '../../src/view/scoreItem';
import '../../src/view/interactions';
import type { PageEditor, PageEditorCallbacks } from '../../src/view/types';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key} ${JSON.stringify(params)}` : key;
const callbacks: PageEditorCallbacks = {
  announce: () => undefined,
  status: () => undefined,
  onChange: () => undefined,
  onSelection: () => undefined,
  onPasteReport: () => undefined,
  requestDialog: () => undefined,
  requestBlockMenu: () => undefined,
  requestLeave: () => undefined,
};

const IMG = '<img src="images/plant.png" alt="A plant" width="600" height="380"/>';
const MATCH = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct.xml';
const POINT = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/map_response_point.xml';

const wrap = (
  declaration: string,
  body: string,
  template: string,
) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
${declaration}
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body>${body}</qti-item-body>
<qti-response-processing template="${template}"/>
</qti-assessment-item>`;

const hs = (tag: string, extra = '') => `
  <${tag} identifier="A1" shape="rect" coords="20,40,120,120"${extra}/>
  <${tag} identifier="A2" shape="circle" coords="300,100,40"${extra}/>
  <${tag} identifier="A3" shape="rect" coords="236,266,366,356"${extra}/>`;

interface Case {
  name: string;
  xml: string;
  right: string[];
  wrong: string[];
}

const cases: Case[] = [
  {
    name: 'hotspot',
    xml: wrap(
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A2</qti-value></qti-correct-response></qti-response-declaration>',
      `<qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">${IMG}${hs('qti-hotspot-choice')}</qti-hotspot-interaction>`,
      MATCH,
    ),
    right: ['A2'],
    wrong: ['A1'],
  },
  {
    name: 'graphic order',
    xml: wrap(
      '<qti-response-declaration identifier="RESPONSE" cardinality="ordered" base-type="identifier"><qti-correct-response><qti-value>A2</qti-value><qti-value>A1</qti-value><qti-value>A3</qti-value></qti-correct-response></qti-response-declaration>',
      `<qti-graphic-order-interaction response-identifier="RESPONSE">${IMG}${hs('qti-hotspot-choice')}</qti-graphic-order-interaction>`,
      MATCH,
    ),
    right: ['A2', 'A1', 'A3'],
    wrong: ['A1', 'A2', 'A3'],
  },
  {
    name: 'graphic associate',
    xml: wrap(
      '<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="pair"><qti-correct-response><qti-value>A1 A2</qti-value></qti-correct-response></qti-response-declaration>',
      `<qti-graphic-associate-interaction response-identifier="RESPONSE" max-associations="1">${IMG}${hs('qti-associable-hotspot', ' match-max="1"')}</qti-graphic-associate-interaction>`,
      MATCH,
    ),
    right: ['A2 A1'],
    wrong: ['A1 A3'],
  },
  {
    name: 'graphic gap match',
    xml: wrap(
      '<qti-response-declaration identifier="RESPONSE" cardinality="multiple" base-type="directedPair"><qti-correct-response><qti-value>P1 A1</qti-value></qti-correct-response></qti-response-declaration>',
      `<qti-graphic-gap-match-interaction response-identifier="RESPONSE" max-associations="3">${IMG}<qti-gap-text identifier="P1" match-max="1">Sun</qti-gap-text>${hs('qti-associable-hotspot', ' match-max="1"')}</qti-graphic-gap-match-interaction>`,
      MATCH,
    ),
    right: ['P1 A1'],
    wrong: ['P1 A2'],
  },
  {
    name: 'select point',
    xml: wrap(
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="point"><qti-correct-response><qti-value>300 100</qti-value></qti-correct-response><qti-area-mapping default-value="0" upper-bound="1"><qti-area-map-entry shape="circle" coords="300,100,40" mapped-value="1"/></qti-area-mapping></qti-response-declaration>',
      `<qti-select-point-interaction response-identifier="RESPONSE" max-choices="1">${IMG}</qti-select-point-interaction>`,
      POINT,
    ),
    right: ['310 105'],
    wrong: ['500 300'],
  },
  {
    name: 'position object',
    xml: wrap(
      '<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="point"><qti-correct-response><qti-value>146 152</qti-value></qti-correct-response><qti-area-mapping default-value="0" upper-bound="1"><qti-area-map-entry shape="circle" coords="146,152,60" mapped-value="1"/></qti-area-mapping></qti-response-declaration>',
      `<qti-position-object-stage>${IMG}<qti-position-object-interaction response-identifier="RESPONSE" max-choices="1"><img src="images/pot.svg" alt="Pot" width="60" height="80"/></qti-position-object-interaction></qti-position-object-stage>`,
      POINT,
    ),
    right: ['150 160'],
    wrong: ['10 10'],
  },
];

function open(xml: string): PageEditor {
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: parseItem(xml),
    t,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}

describe('every graphic kind scores through the one score function', () => {
  for (const c of cases) {
    it(`${c.name}: the correct answer gets the maximum, a wrong one gets nothing; opening changes nothing`, () => {
      const page = open(c.xml);
      const item = page.currentItem();
      // Try it and the preview call `scoreItem` on exactly this item.
      expect(serializeItem(item)).toBe(serializeItem(parseItem(c.xml)));
      const right = scoreItem(item, { RESPONSE: c.right });
      const wrong = scoreItem(item, { RESPONSE: c.wrong });
      expect(right.messages).toEqual([]);
      expect(right.score).toBe(1);
      expect(right.max).toBe(1);
      expect(wrong.score).toBe(0);
    });
  }
});

describe('a correct point outside its area is a problem from the validation layer (AUTH-13)', () => {
  it('select point', () => {
    const xml = cases[4]?.xml.replace(
      '<qti-value>300 100</qti-value>',
      '<qti-value>500 300</qti-value>',
    );
    if (!xml) throw new Error('no case');
    const rules = open(xml)
      .problems()
      .map((p) => p.problem.ruleId);
    expect(rules).toContain('AUTH-13');
  });
});
