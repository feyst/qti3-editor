import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect } from 'vitest';
import {
  parseDocument,
  parseItem,
  QTI_ASI_NAMESPACE,
  readAs,
  type ReadAsResult,
} from '@qti3-editor/qti-model';
import { EXAMPLES_DIR, SPEC_DIR } from './paths';
import { skipWithoutSpec } from './index';
import { specTest } from './spec-test';

/**
 * `readAs` (ADR 0043) on the official examples with a catalog, and on the data-ssml examples of
 * the data-ssml 1.0 specification (spec/docs/data-ssml.html).
 */

const BPIG = join(EXAMPLES_DIR, 'qti-examples/QTI3_BPIG_Examples/items');
const item = (name: string): ReturnType<typeof parseItem>['root'] =>
  parseItem(readFileSync(join(BPIG, name), 'utf8')).root;
const cardsOf = (r: ReadAsResult): string[] =>
  r.blocks.flatMap((b) => b.cards.map((c) => `${c.support}|${c.word}|${c.text || c.file}`));
const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();

describe.skipIf(skipWithoutSpec('examples'))('readAs on the official catalog examples', () => {
  specTest(
    [
      'info§5.28#Data_Catalog',
      'info§5.20.8#DataCharacteristic_BaseSequenceXBase.Attr_data-catalog-idref',
    ],
    'ReferencingCatalogContent: a card without entries (content directly in the card) is the alternative of the word',
    () => {
      const r = readAs(item('ReferencingCatalogContent.xml'), {
        supports: ['linguistic-guidance'],
      });
      expect(cardsOf(r)).toEqual(['linguistic-guidance|accurate.|Accurate means correct.']);
      expect(cardsOf(readAs(item('ReferencingCatalogContent.xml'), { supports: [] }))).toEqual([]);
      expect(
        cardsOf(readAs(item('ReferencingCatalogContent.xml'), { supports: ['braille'] })),
      ).toEqual([]);
    },
  );

  specTest(
    ['info§5.26#Data_Card', 'info§5.27#Data_CardEntry'],
    'CatalogWithMultipleSupports: one word, two supports; the entry follows the language, else the first',
    () => {
      const x = item('CatalogWithMultipleSupports.xml');
      const both = readAs(x, { supports: ['keyword-translation', 'linguistic-guidance'] });
      expect(cardsOf(both)).toEqual([
        'keyword-translation|accurate.|preciso',
        'linguistic-guidance|accurate.|Accurate means correct.',
      ]);
      expect(cardsOf(readAs(x, { supports: ['keyword-translation'], lang: 'de' }))).toEqual([
        'keyword-translation|accurate.|genau',
      ]);
      expect(cardsOf(readAs(x, { supports: ['keyword-translation'], lang: 'fr' }))).toEqual([
        'keyword-translation|accurate.|preciso',
      ]);
    },
  );

  specTest(
    [
      'info§5.28#Data_Catalog',
      'info§5.20.8#DataCharacteristic_BaseSequenceXBase.Attr_data-catalog-idref',
    ],
    'MultipleCatalogs: a catalog on a block and one on an interaction are separate blocks, each with its own card',
    () => {
      const r = readAs(item('MultipleCatalogs.xml'), { supports: ['sign-language'] });
      const perBlock = r.blocks.map((b) => b.cards.map((c) => c.support));
      expect(perBlock.filter((c) => c.length > 0)).toEqual([['sign-language'], ['sign-language']]);
      expect(cardsOf(r).every((c) => c.startsWith('sign-language||'))).toBe(true);
    },
  );

  specTest(
    ['info§5.28#Data_Catalog', 'info§5.27#Data_CardEntry'],
    'CatalogsAcrossContentNodes: catalogs on a paragraph and on a word in a prompt, in the language of the student',
    () => {
      const r = readAs(item('CatalogsAcrossContentNodes.xml'), {
        supports: ['keyword-translation'],
        lang: 'es',
      });
      expect(cardsOf(r).map((c) => flat(c))).toEqual([
        'keyword-translation|Choose the option that best answers the question.|Elija la opción que mejor responda la pregunta.',
        'keyword-translation|accurate.|preciso',
      ]);
    },
  );

  specTest(
    ['info§5.28#Data_Catalog', 'impl§5.1.1'],
    'qti3-choice-aria-mathml-catalog: the computer-read-aloud voice reads the spoken card instead of the description; a screen reader and a student without the support do not',
    () => {
      const x = item('qti3-choice-aria-mathml-catalog.xml');
      const voice = readAs(x, { reader: 'computer-read-aloud', supports: ['spoken'] });
      const heard = flat(voice.blocks.map((b) => b.spoken).join(' '));
      expect(heard).toContain('designated Ah and Pea');
      expect(heard).not.toContain('Two surveyors, A and P');
      const noSupport = readAs(x, { reader: 'computer-read-aloud', supports: [] });
      expect(flat(noSupport.blocks.map((b) => b.spoken).join(' '))).toContain(
        'Two surveyors, A and P',
      );
      const sr = readAs(x, { reader: 'screen-reader', supports: ['spoken'] });
      expect(flat(sr.blocks.map((b) => b.spoken).join(' '))).toContain('Two surveyors, A, and P');
      // The formula is read from its alttext.
      expect(heard).toContain('Angle T, A, P,');
      // The glossary and the translation are cards on the word "Examine".
      const cards = cardsOf(
        readAs(x, { supports: ['glossary-on-screen', 'keyword-translation'], lang: 'es' }),
      );
      expect(cards.map((c) => c.split('|').slice(0, 2).join('|'))).toEqual([
        'glossary-on-screen|Examine',
        'keyword-translation|Examine',
      ]);
    },
  );
});

describe.skipIf(skipWithoutSpec('xsd'))(
  'readAs on the data-ssml examples of the specification',
  () => {
    // The serialisation examples of data-ssml 1.0 (spec/docs/data-ssml.html): <p>… <span data-ssml=…>.
    const raw = readFileSync(join(SPEC_DIR, 'docs/data-ssml.html'), 'utf8');
    const examples = [
      ...raw.matchAll(/&lt;p&gt;This is some text with &lt;span data-ssml=.*?substitution!/g),
    ].map((m) => `${m[0].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')}</p>`);

    specTest(
      ['info§5.20.10#DataCharacteristic_BaseSequenceXBase.Attr_data-ssml'],
      'the spec shows four ways to write data-ssml; each one that is well formed is read as the same substitution',
      () => {
        expect(examples.length).toBe(4);
        const said = examples.map((p) => {
          const doc = parseDocument(
            `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="t" time-dependent="false"><qti-item-body>${p}</qti-item-body></qti-assessment-item>`,
          );
          return readAs(doc.root, { reader: 'computer-read-aloud' }).blocks[0]?.spoken;
        });
        const want = 'This is some text with Speech Synthesis Markup Language substitution!';
        // Single quotes, XML entity, hex. The fourth example of the specification (decimal) has
        // `sub&#x34;` where `&#34;` is meant: &#x34; is the digit 4, so its JSON is invalid and the
        // word is read as written.
        expect(said.slice(0, 3)).toEqual([want, want, want]);
        expect(said[3]).toBe('This is some text with SSML substitution!');
      },
    );
  },
);
