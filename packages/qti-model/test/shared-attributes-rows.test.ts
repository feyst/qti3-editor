import { describe, expect, it } from 'vitest';
import { parseDocument, QTI_ASI_NAMESPACE, serializeXml } from '../src';
import { validateXsd } from './helpers/validate';

/**
 * Shared attributes (id, class, label, lang, xml:lang, dir, data-catalog-idref,
 * data-qti-suppress-tts), data-* and presentation attributes of interactions and content elements
 * are written back as they were read and stay XSD-valid. One test per element; the XSD run is
 * batched at the end.
 */
const NS = QTI_ASI_NAMESPACE;
const item = (body: string): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`;

const written: Record<string, string> = {};
function keeps(body: string, name: string): void {
  const xml = item(body);
  const out = serializeXml(parseDocument(xml));
  expect(serializeXml(parseDocument(out))).toBe(out);
  for (const m of xml.matchAll(/\s([\w:-]+)="([^"]*)"/g)) {
    const a = m[1] ?? '';
    if (a === 'xmlns') continue;
    expect(out, `${a} kept`).toContain(`${a}="${m[2] ?? ''}"`);
  }
  written[name] = out;
}

describe('shared and presentation attributes are kept as they are', () => {
  it('[asi-3.0.1:br/@xml:lang] br keeps these attributes', () => {
    keeps('<p>a<br xml:lang="nl"/>b</p>', 'br.xml');
  });

  it('[asi-3.0.1:hr/@xml:lang] hr keeps these attributes', () => {
    keeps('<hr xml:lang="nl"/>', 'hr.xml');
  });

  it('[asi-3.0.1:img/@xml:lang] img keeps these attributes', () => {
    keeps('<p><img src="a.png" alt="a" xml:lang="nl"/></p>', 'img.xml');
  });

  it('[asi-3.0.1:col/@xml:lang] col keeps these attributes', () => {
    keeps(
      '<table><colgroup><col xml:lang="nl"/></colgroup><tbody><tr><td>a</td></tr></tbody></table>',
      'col.xml',
    );
  });

  it('[asi-3.0.1:source/@class | asi-3.0.1:source/@data-catalog-idref | asi-3.0.1:source/@data-qti-suppress-tts | asi-3.0.1:source/@dir | asi-3.0.1:source/@id | asi-3.0.1:source/@label | asi-3.0.1:source/@lang | asi-3.0.1:source/@xml:lang] source keeps these attributes', () => {
    keeps(
      '<video><source src="a.mp4" type="video/mp4" id="X4" class="k1 k2" label="lbl" lang="nl" xml:lang="nl" dir="rtl" data-catalog-idref="c1" data-qti-suppress-tts="screen-reader"/></video>',
      'source.xml',
    );
  });

  it('[asi-3.0.1:track/@class | asi-3.0.1:track/@data-catalog-idref | asi-3.0.1:track/@data-qti-suppress-tts | asi-3.0.1:track/@dir | asi-3.0.1:track/@id | asi-3.0.1:track/@label | asi-3.0.1:track/@lang | asi-3.0.1:track/@xml:lang] track keeps these attributes', () => {
    keeps(
      '<video><source src="a.mp4" type="video/mp4"/><track src="a.vtt" kind="captions" id="X5" class="k1 k2" label="lbl" lang="nl" xml:lang="nl" dir="rtl" data-catalog-idref="c1" data-qti-suppress-tts="screen-reader"/></video>',
      'track.xml',
    );
  });

  it('[asi-3.0.1:qti-printed-variable/@xml:lang] qti-printed-variable keeps these attributes', () => {
    keeps(
      '<p><qti-printed-variable identifier="O" xml:lang="nl"/></p>',
      'qti-printed-variable.xml',
    );
  });

  it('[asi-3.0.1:qti-choice-interaction/@orientation | asi-3.0.1:qti-choice-interaction/@xml:lang] qti-choice-interaction keeps these attributes', () => {
    keeps(
      '<qti-choice-interaction response-identifier="R" xml:lang="nl" orientation="horizontal"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-choice-interaction>',
      'qti-choice-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-order-interaction/@data-* | asi-3.0.1:qti-order-interaction/@orientation | asi-3.0.1:qti-order-interaction/@xml:lang] qti-order-interaction keeps these attributes', () => {
    keeps(
      '<qti-order-interaction response-identifier="R" xml:lang="nl" orientation="vertical" data-choices-container-width="120"><qti-simple-choice identifier="A">a</qti-simple-choice></qti-order-interaction>',
      'qti-order-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-associate-interaction/@xml:lang] qti-associate-interaction keeps these attributes', () => {
    keeps(
      '<qti-associate-interaction response-identifier="R" max-associations="1" xml:lang="nl"><qti-simple-associable-choice identifier="A" match-max="1">a</qti-simple-associable-choice></qti-associate-interaction>',
      'qti-associate-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-match-interaction/@xml:lang] qti-match-interaction keeps these attributes', () => {
    keeps(
      '<qti-match-interaction response-identifier="R" max-associations="1" xml:lang="nl"><qti-simple-match-set><qti-simple-associable-choice identifier="A" match-max="1">a</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="B" match-max="1">b</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>',
      'qti-match-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-simple-match-set/@data-* | asi-3.0.1:qti-simple-match-set/@id] qti-simple-match-set keeps these attributes', () => {
    keeps(
      '<qti-match-interaction response-identifier="R" max-associations="1"><qti-simple-match-set id="ms1" data-a="1"><qti-simple-associable-choice identifier="A" match-max="1">a</qti-simple-associable-choice></qti-simple-match-set><qti-simple-match-set><qti-simple-associable-choice identifier="B" match-max="1">b</qti-simple-associable-choice></qti-simple-match-set></qti-match-interaction>',
      'qti-simple-match-set.xml',
    );
  });

  it('[asi-3.0.1:qti-gap-match-interaction/@xml:lang] qti-gap-match-interaction keeps these attributes', () => {
    keeps(
      '<qti-gap-match-interaction response-identifier="R" xml:lang="nl"><qti-gap-text identifier="T" match-max="1">t</qti-gap-text><p><qti-gap identifier="G"/></p></qti-gap-match-interaction>',
      'qti-gap-match-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-gap/@match-group | asi-3.0.1:qti-gap/@xml:lang] qti-gap keeps these attributes', () => {
    keeps(
      '<qti-gap-match-interaction response-identifier="R"><qti-gap-text identifier="T" match-max="1">t</qti-gap-text><p><qti-gap identifier="G" xml:lang="nl" match-group="T"/></p></qti-gap-match-interaction>',
      'qti-gap.xml',
    );
  });

  it('[asi-3.0.1:qti-gap-text/@match-group | asi-3.0.1:qti-gap-text/@xml:lang] qti-gap-text keeps these attributes', () => {
    keeps(
      '<qti-gap-match-interaction response-identifier="R"><qti-gap-text identifier="T" match-max="1" xml:lang="nl" match-group="G">t</qti-gap-text><p><qti-gap identifier="G"/></p></qti-gap-match-interaction>',
      'qti-gap-text.xml',
    );
  });

  it('[asi-3.0.1:qti-inline-choice-interaction/@xml:lang] qti-inline-choice-interaction keeps these attributes', () => {
    keeps(
      '<p><qti-inline-choice-interaction response-identifier="R" xml:lang="nl"><qti-inline-choice identifier="A">a</qti-inline-choice></qti-inline-choice-interaction></p>',
      'qti-inline-choice-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-text-entry-interaction/@xml:lang] qti-text-entry-interaction keeps these attributes', () => {
    keeps(
      '<p><qti-text-entry-interaction response-identifier="R" xml:lang="nl"/></p>',
      'qti-text-entry-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-extended-text-interaction/@base | asi-3.0.1:qti-extended-text-interaction/@xml:lang] qti-extended-text-interaction keeps these attributes', () => {
    keeps(
      '<qti-extended-text-interaction response-identifier="R" xml:lang="nl" base="16"/>',
      'qti-extended-text-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-hottext-interaction/@xml:lang] qti-hottext-interaction keeps these attributes', () => {
    keeps(
      '<qti-hottext-interaction response-identifier="R" xml:lang="nl"><p><qti-hottext identifier="H">h</qti-hottext></p></qti-hottext-interaction>',
      'qti-hottext-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-slider-interaction/@xml:lang] qti-slider-interaction keeps these attributes', () => {
    keeps(
      '<qti-slider-interaction response-identifier="R" lower-bound="0" upper-bound="10" xml:lang="nl"/>',
      'qti-slider-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-media-interaction/@xml:lang] qti-media-interaction keeps these attributes', () => {
    keeps(
      '<qti-media-interaction response-identifier="R" autostart="false" xml:lang="nl"><video><source src="a.mp4" type="video/mp4"/></video></qti-media-interaction>',
      'qti-media-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-upload-interaction/@xml:lang] qti-upload-interaction keeps these attributes', () => {
    keeps(
      '<qti-upload-interaction response-identifier="R" xml:lang="nl"/>',
      'qti-upload-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-drawing-interaction/@xml:lang] qti-drawing-interaction keeps these attributes', () => {
    keeps(
      '<qti-drawing-interaction response-identifier="R" xml:lang="nl"><object type="image/png" data="a.png" width="10" height="10"/></qti-drawing-interaction>',
      'qti-drawing-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-end-attempt-interaction/@xml:lang] qti-end-attempt-interaction keeps these attributes', () => {
    keeps(
      '<p><qti-end-attempt-interaction response-identifier="R" title="Done" xml:lang="nl"/></p>',
      'qti-end-attempt-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-custom-interaction/@xml:lang] qti-custom-interaction keeps these attributes', () => {
    keeps(
      '<qti-custom-interaction response-identifier="R" xml:lang="nl"/>',
      'qti-custom-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-portable-custom-interaction/@xml:lang] qti-portable-custom-interaction keeps these attributes', () => {
    keeps(
      '<qti-portable-custom-interaction response-identifier="R" custom-interaction-type-identifier="x" module="m" xml:lang="nl"><qti-interaction-modules><qti-interaction-module id="m" primary-path="a.js"/></qti-interaction-modules><qti-interaction-markup><div/></qti-interaction-markup></qti-portable-custom-interaction>',
      'qti-portable-custom-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-hotspot-interaction/@xml:lang] qti-hotspot-interaction keeps these attributes', () => {
    keeps(
      '<qti-hotspot-interaction response-identifier="R" xml:lang="nl"><object type="image/png" data="a.png" width="10" height="10"/><qti-hotspot-choice identifier="H" shape="rect" coords="0,0,5,5"/></qti-hotspot-interaction>',
      'qti-hotspot-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-hotspot-choice/@xml:lang] qti-hotspot-choice keeps these attributes', () => {
    keeps(
      '<qti-hotspot-interaction response-identifier="R"><object type="image/png" data="a.png" width="10" height="10"/><qti-hotspot-choice identifier="H" shape="rect" coords="0,0,5,5" xml:lang="nl"/></qti-hotspot-interaction>',
      'qti-hotspot-choice.xml',
    );
  });

  it('[asi-3.0.1:qti-select-point-interaction/@xml:lang] qti-select-point-interaction keeps these attributes', () => {
    keeps(
      '<qti-select-point-interaction response-identifier="R" max-choices="1" xml:lang="nl"><object type="image/png" data="a.png" width="10" height="10"/></qti-select-point-interaction>',
      'qti-select-point-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-graphic-order-interaction/@xml:lang] qti-graphic-order-interaction keeps these attributes', () => {
    keeps(
      '<qti-graphic-order-interaction response-identifier="R" xml:lang="nl"><object type="image/png" data="a.png" width="10" height="10"/><qti-hotspot-choice identifier="H" shape="rect" coords="0,0,5,5"/></qti-graphic-order-interaction>',
      'qti-graphic-order-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-graphic-associate-interaction/@xml:lang] qti-graphic-associate-interaction keeps these attributes', () => {
    keeps(
      '<qti-graphic-associate-interaction response-identifier="R" max-associations="1" xml:lang="nl"><object type="image/png" data="a.png" width="10" height="10"/><qti-associable-hotspot identifier="H" match-max="1" shape="rect" coords="0,0,5,5"/></qti-graphic-associate-interaction>',
      'qti-graphic-associate-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-associable-hotspot/@xml:lang] qti-associable-hotspot keeps these attributes', () => {
    keeps(
      '<qti-graphic-associate-interaction response-identifier="R" max-associations="1"><object type="image/png" data="a.png" width="10" height="10"/><qti-associable-hotspot identifier="H" match-max="1" shape="rect" coords="0,0,5,5" xml:lang="nl"/></qti-graphic-associate-interaction>',
      'qti-associable-hotspot.xml',
    );
  });

  it('[asi-3.0.1:qti-graphic-gap-match-interaction/@xml:lang] qti-graphic-gap-match-interaction keeps these attributes', () => {
    keeps(
      '<qti-graphic-gap-match-interaction response-identifier="R" xml:lang="nl"><object type="image/png" data="a.png" width="10" height="10"/><qti-gap-img identifier="I" match-max="1"><img src="a.png" alt="a" width="1" height="1"/></qti-gap-img><qti-associable-hotspot identifier="H" match-max="1" shape="rect" coords="0,0,5,5"/></qti-graphic-gap-match-interaction>',
      'qti-graphic-gap-match-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-position-object-interaction/@center-point | asi-3.0.1:qti-position-object-interaction/@class | asi-3.0.1:qti-position-object-interaction/@data-catalog-idref | asi-3.0.1:qti-position-object-interaction/@data-qti-suppress-tts | asi-3.0.1:qti-position-object-interaction/@dir | asi-3.0.1:qti-position-object-interaction/@id | asi-3.0.1:qti-position-object-interaction/@label | asi-3.0.1:qti-position-object-interaction/@lang | asi-3.0.1:qti-position-object-interaction/@xml:lang] qti-position-object-interaction keeps these attributes', () => {
    keeps(
      '<qti-position-object-stage><object type="image/png" data="a.png" width="10" height="10"/><qti-position-object-interaction response-identifier="R" id="X33" class="k1 k2" label="lbl" lang="nl" xml:lang="nl" dir="rtl" data-catalog-idref="c1" data-qti-suppress-tts="screen-reader" center-point="10 20"><object type="image/png" data="a.png" width="10" height="10"/></qti-position-object-interaction></qti-position-object-stage>',
      'qti-position-object-interaction.xml',
    );
  });

  it('[asi-3.0.1:qti-position-object-stage/@data-* | asi-3.0.1:qti-position-object-stage/@id] qti-position-object-stage keeps these attributes', () => {
    keeps(
      '<qti-position-object-stage id="stage1" data-a="1" data-b-c="x y"><object type="image/png" data="a.png" width="10" height="10"/><qti-position-object-interaction response-identifier="R"><object type="image/png" data="a.png" width="10" height="10"/></qti-position-object-interaction></qti-position-object-stage>',
      'qti-position-object-stage.xml',
    );
  });

  it('[asi-3.0.1] what was written is valid against the XSD (one run for all of the above)', async () => {
    const r = await validateXsd(written);
    expect(Object.keys(r).sort()).toEqual(Object.keys(written).sort());
    const bad = Object.entries(r).filter(([, v]) => v.errors.length > 0);
    expect(bad.map(([k, v]) => [k, v.errors[0]])).toEqual([]);
  });
});
