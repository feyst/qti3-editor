// @vitest-environment jsdom
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { upsertCard } from '../../src/a11y/catalog';
import { emptyMaterials, writeMaterials } from '../../src/a11y/companion';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { harness } from '../view-commands/harness';

const NS = 'http://www.imsglobal.org/xsd/imsqtiasi_v3p0';
const ITEM = `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" adaptive="false" time-dependent="false" xml:lang="en"><qti-item-body><p data-catalog-idref="g">word</p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-simple-choice identifier="A">a</qti-simple-choice><qti-simple-choice identifier="B">b</qti-simple-choice></qti-choice-interaction></qti-item-body></qti-assessment-item>`;

const childNames = (xml: string): string[] =>
  [...xml.matchAll(/<(qti-[a-z-]+)[ >/]/g)]
    .map((m) => m[1] ?? '')
    .filter((n) =>
      [
        'qti-response-declaration',
        'qti-outcome-declaration',
        'qti-companion-materials-info',
        'qti-item-body',
        'qti-catalog-info',
        'qti-response-processing',
      ].includes(n),
    );

// The ASI XSD wants qti-catalog-info after the item body and before the response processing
// (AssessmentItemDType). Saving an item that has a catalog and gets its response processing from
// the editor must give XSD-valid XML.
describe('the item as saved: catalog, response processing and companion materials', () => {
  it('[XSD AssessmentItemDType | info§5.26] catalog-info after the body, before response processing; XSD-valid', async () => {
    const h = harness(parseItem(ITEM));
    const withCatalog = upsertCard(h.item, 'g', { support: 'glossary-on-screen', text: 'a word' });
    expect(withCatalog).not.toBeNull();
    const h2 = harness(withCatalog ?? h.item);
    const xml = serializeItem(writeItem(h2.item, h2.view.state.doc));
    expect(
      childNames(xml).filter(
        (n) => n !== 'qti-response-declaration' && n !== 'qti-outcome-declaration',
      ),
    ).toEqual(['qti-item-body', 'qti-catalog-info', 'qti-response-processing']);
    const r = (await validateXsd({ x: xml }))['x'];
    expect(r?.errors ?? []).toEqual([]);
    expect(r?.valid).toBe(true);
  });

  it('[XSD AssessmentItemDType | info§5.33] companion materials go before the body, with a catalog present', async () => {
    const h = harness(parseItem(ITEM));
    const withCatalog = upsertCard(h.item, 'g', { support: 'glossary-on-screen', text: 'a word' });
    const materials = emptyMaterials();
    materials.calculators.push({ kind: 'basic', description: 'basic', info: null });
    const item = writeMaterials(withCatalog ?? h.item, materials);
    const xml = serializeItem(item);
    expect(childNames(xml)).toEqual([
      'qti-companion-materials-info',
      'qti-item-body',
      'qti-catalog-info',
    ]);
    const r = (await validateXsd({ x: xml }))['x'];
    expect(r?.errors ?? []).toEqual([]);
  });
});
