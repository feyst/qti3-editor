import { parseItem, serializeItem, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { initialDoc, writeItem } from '../../src/view/itemBridge';
import { keptLocation } from '../../src/view/scoring';
import { validateXsd } from '../helpers';

// ADR 0049 point 4; info§4.6.2 qti-response-processing/@template-location.
const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const BASE = 'https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/';

const rpOf = (template: string, location?: string): XmlNode[] => [
  {
    kind: 'element',
    name: 'qti-response-processing',
    prefix: null,
    ns: NS,
    namespaces: {},
    attributes: { template, 'template-location': location },
    children: [],
  },
];

const item = (location: string) => `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" adaptive="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>
<qti-item-body><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body>
<qti-response-processing template="${BASE}match_correct.xml" template-location="${location}"/>
</qti-assessment-item>`;

describe('template file location when the editor writes the template again (ADR 0049 point 4)', () => {
  it('[asi-3.0.1:qti-response-processing/@template-location] the same template keeps it; the local copy follows a new name; another address is dropped', () => {
    const local = rpOf(`${BASE}match_correct.xml`, 'rptemplates/match_correct.xml');
    expect(keptLocation(local, 'match_correct')).toBe('rptemplates/match_correct.xml');
    expect(keptLocation(local, 'map_response')).toBe('rptemplates/map_response.xml');
    expect(
      keptLocation(
        rpOf(`${BASE}match_correct.xml`, '../rptemplates/match_correct.xml'),
        'map_response',
      ),
    ).toBe('../rptemplates/map_response.xml');
    const other = rpOf(`${BASE}match_correct.xml`, 'https://example.org/t/mc.xml');
    expect(keptLocation(other, 'match_correct')).toBe('https://example.org/t/mc.xml');
    expect(keptLocation(other, 'map_response')).toBeUndefined();
    expect(keptLocation(rpOf(`${BASE}match_correct.xml`), 'match_correct')).toBeUndefined();
    expect(keptLocation([], 'match_correct')).toBeUndefined();
  });

  it('[asi-3.0.1:qti-response-processing/@template-location] an opened item written again keeps it, XSD-valid', async () => {
    const base = parseItem(item('rptemplates/match_correct.xml'));
    const out = writeItem(base, initialDoc(base));
    const rp = out.root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-processing',
    );
    expect(rp?.attributes['template-location']).toBe('rptemplates/match_correct.xml');
    const result = await validateXsd({ item: serializeItem(out) });
    expect(result['item']?.valid, result['item']?.errors.join('\n')).toBe(true);
  }, 60_000);
});
