// @vitest-environment jsdom
import { parseItem, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import { afterEach, describe, expect, it } from 'vitest';
import { hotspotKind } from '../../src/view/interactions/graphic/hotspot';
import { resolveMediaSrc, setMediaResolver } from '../../src/view/mediaSrc';

const t = (key: string) => key;

function hotspot(): XmlElement {
  const doc = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i" title="t" time-dependent="false" xml:lang="en">
<qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"/>
<qti-item-body><qti-hotspot-interaction response-identifier="RESPONSE" max-choices="1">
<img src="images/plant.png" alt="A plant" width="600" height="400"/>
<qti-hotspot-choice identifier="A1" shape="rect" coords="10,10,50,50" hotspot-label="Roots"/>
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

afterEach(() => {
  setMediaResolver(null);
});

describe('one resolver for what the screen loads (user test #6)', () => {
  it('without a resolver the address is shown as it is', () => {
    expect(resolveMediaSrc('images/plant.png')).toBe('images/plant.png');
  });

  it('Try it loads the picture through the resolver; the item keeps its path', () => {
    setMediaResolver((src) => (src === 'images/plant.png' ? 'blob:plant' : src));
    const host = document.createElement('div');
    const xml = hotspot();
    hotspotKind.tryIt?.build(host, { t, xml, key: [], state: {}, uid: 'u1' });
    expect(host.querySelector('img')?.getAttribute('src')).toBe('blob:plant');
    expect(JSON.stringify(xml)).toContain('images/plant.png');
    expect(JSON.stringify(xml)).not.toContain('blob:');
  });
});
