// QTI 3.0.1 deprecates `object` for the picture of a graphic interaction and of a gap picture
// (info§5.68.5, §5.60.7, §5.61.4, §5.128.3, §5.108.3, §5.107.4, §5.56.10, impl§3.2); the converter
// writes `img` (XSD ImgDType: src and alt required).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseXml, type XmlElement } from '@qti3-editor/qti-model';
import { convertQti2 } from '../src';
import { examples2Dir, requireCorpus, validateXsd } from './helpers';

const item = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>
<assessmentItem xmlns="http://www.imsglobal.org/xsd/imsqti_v2p2" identifier="i" title="t" adaptive="false" timeDependent="false">
<responseDeclaration identifier="RESPONSE" cardinality="single" baseType="identifier"/>
<itemBody>
${body}
</itemBody>
</assessmentItem>`;
const hotspot = (object: string) =>
  item(
    `<hotspotInteraction responseIdentifier="RESPONSE" maxChoices="1">${object}<hotspotChoice identifier="A" shape="circle" coords="10,10,5"/></hotspotInteraction>`,
  );

const all = (el: XmlElement, name: string): XmlElement[] => [
  ...(el.name === name ? [el] : []),
  ...el.children.flatMap((c) => (c.kind === 'element' ? all(c, name) : [])),
];
const convert = (xml: string) => {
  const r = convertQti2(xml);
  expect(r.output).not.toBeNull();
  return {
    root: parseXml(r.output ?? '').root,
    output: r.output ?? '',
    messages: r.report.messages.filter((m) => m.code === 'import.picture-object'),
    report: r.report,
  };
};

describe('[info§5.68.5] the picture of a graphic interaction', () => {
  it('[import:picture-object] is written as img with the same file and size, the fallback text as alt', async () => {
    const r = convert(
      hotspot(
        '<object data="map.png" type="image/png" width="200" height="100">A map of\n  the town</object>',
      ),
    );
    expect(all(r.root, 'object')).toEqual([]);
    expect(all(r.root, 'img')[0]?.attributes).toEqual({
      src: 'map.png',
      alt: 'A map of the town',
      width: '200',
      height: '100',
    });
    expect(r.messages.map((m) => [m.level, m.variant])).toEqual([['info', undefined]]);
    expect(r.messages[0]?.plain).not.toMatch(/object|img/);
    expect((await validateXsd({ doc: r.output })).doc?.errors).toEqual([]);
  });

  it('without fallback text gets an empty alt and asks for a description', async () => {
    const r = convert(hotspot('<object data="map.png" type="image/png"/>'));
    expect(all(r.root, 'img')[0]?.attributes['alt']).toBe('');
    expect(r.messages.map((m) => [m.level, m.variant])).toEqual([['warning', 'no-description']]);
    expect((await validateXsd({ doc: r.output })).doc?.errors).toEqual([]);
  });

  it.each([
    ['another type', '<object data="map.swf" type="application/x-shockwave-flash">Map</object>'],
    [
      'elements as fallback',
      '<object data="map.png" type="image/png"><p>The town hall is in the middle.</p></object>',
    ],
  ])('with %s stays an object and says so', async (_, object) => {
    const r = convert(hotspot(object));
    expect(all(r.root, 'img')).toEqual([]);
    expect(all(r.root, 'object')).toHaveLength(1);
    expect(r.messages.map((m) => [m.level, m.variant])).toEqual([['warning', 'kept']]);
    expect((await validateXsd({ doc: r.output })).doc?.errors).toEqual([]);
  });

  it('[info§5.70] leaves an object elsewhere in the text alone', () => {
    const r = convert(item('<p><object data="map.png" type="image/png">Map</object></p>'));
    expect(all(r.root, 'object')).toHaveLength(1);
    expect(r.messages).toEqual([]);
  });
});

describe('[impl§3.2] the official 2.2 examples', () => {
  const dir = join(examples2Dir, 'items');
  it.each(['position_object.xml', 'graphic_associate.xml'])('%s', async (name) => {
    if (!requireCorpus(dir)) return;
    const r = convert(readFileSync(join(dir, name), 'utf8'));
    expect(all(r.root, 'object')).toEqual([]);
    expect(all(r.root, 'img').length).toBeGreaterThan(0);
    expect((await validateXsd({ doc: r.output })).doc?.errors).toEqual([]);
  });
});
