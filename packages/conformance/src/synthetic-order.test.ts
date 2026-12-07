import {
  canonicalForm,
  isInOrder,
  parseDocument,
  serializeXml,
  type XmlElement,
} from '@qti3-editor/qti-model';
import { describe, expect } from 'vitest';
import { independentCanonical } from '../../qti-model/test/helpers/independent';
import { loadFactor } from '../../qti-model/test/helpers/load-factor';
import { skipWithoutSpec, specTest } from './index';
import { buildSyntheticCorpus } from './synthetic';

// Model side of the synthetic corpus (synthetic.ts): for every generated document the children
// must stand in the XSD order known to the model (child-order.ts), and the document must
// survive parse -> serialize losslessly, judged by the model's canonical form and by an
// independent parser (xmldom), so neither side can hide a bug in the other.

/** Budget scaled with how slow the machine is right now. */
const budget = Math.ceil(60_000 * loadFactor());
const documents = buildSyntheticCorpus().documents;

function walk(el: XmlElement, visit: (e: XmlElement) => void): void {
  visit(el);
  for (const c of el.children) if (c.kind === 'element') walk(c, visit);
}

const REFS = [
  'info§4.1#Root_AssessmentItem',
  'info§4.2#Root_AssessmentSection',
  'info§4.3#Root_AssessmentStimulus',
  'info§4.4#Root_AssessmentTest',
] as const;

describe.skipIf(skipWithoutSpec('xsd'))('synthetic corpus: child order and round trip', () => {
  specTest(
    REFS,
    'every element of every synthetic document has its children in XSD order',
    () => {
      const bad: string[] = [];
      for (const d of documents) {
        walk(parseDocument(d.xml).root, (e) => {
          if (!isInOrder(e)) bad.push(`${d.element}: <${e.name}>`);
        });
      }
      expect(bad).toEqual([]);
    },
    budget,
  );

  specTest(
    REFS,
    'every synthetic document round-trips losslessly (model and independent canonical form)',
    () => {
      const bad: string[] = [];
      for (const d of documents) {
        const parsed = parseDocument(d.xml);
        const again = parseDocument(serializeXml(parsed));
        const mine = canonicalForm(parsed);
        if (canonicalForm(again) !== mine) bad.push(`${d.element}: not stable after serialize`);
        else if (independentCanonical(serializeXml(parsed)) !== mine)
          bad.push(`${d.element}: differs from independent parser`);
      }
      expect(bad).toEqual([]);
    },
    budget,
  );
});
