import { parseItem, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { altInSentence } from '../../src/view/interactions/graphic/areas';
import { hotspotKind } from '../../src/view/interactions/graphic/hotspot';

const t = (key: string, p?: Record<string, string | number>) =>
  key === 'editor.graphic.pictureOf'
    ? `Picture: ${String(p?.['alt'])}.`
    : `[${key}] ${String(p?.['picture'] ?? '')}`;

function hotspot(alt: string): XmlElement {
  const doc = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
<qti-item-body><qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">
<img src="images/nl.png" alt="${alt}" width="600" height="400"/>
<qti-hotspot-choice identifier="A1" shape="rect" coords="10,10,50,50" hotspot-label="Utrecht"/>
</qti-hotspot-interaction></qti-item-body>
</qti-assessment-item>`);
  const find = (nodes: readonly XmlNode[]): XmlElement | undefined => {
    for (const n of nodes) {
      if (n.kind !== 'element') continue;
      if (n.name === 'qti-hotspot-interaction') return n;
      const deeper = find(n.children);
      if (deeper) return deeper;
    }
    return undefined;
  };
  const found = find(doc.root.children);
  if (!found) throw new Error('no interaction');
  return found;
}

describe('one full stop after the description of a picture (user test #15)', () => {
  it('a description that ends a sentence keeps one stop', () => {
    expect(altInSentence('A map with Amsterdam and Utrecht.')).toBe(
      'A map with Amsterdam and Utrecht',
    );
    expect(altInSentence(' Where is it?  ')).toBe('Where is it');
    expect(altInSentence('A map')).toBe('A map');
  });

  it('the summary of a hotspot says "Utrecht." once', () => {
    const summary = hotspotKind.summary(t, hotspot('A map with Utrecht.'), []);
    expect(summary).toContain('Picture: A map with Utrecht.');
    expect(summary).not.toContain('..');
  });
});
