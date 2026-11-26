import { describe, expect, it } from 'vitest';
import {
  canonicalForm,
  parseDocument,
  parseItem,
  parseStimulus,
  serializeItem,
  serializeStimulus,
  serializeXml,
} from '../src';
import { loadExamples, type Example } from './helpers/examples';
import { independentCanonical } from './helpers/independent';

const examples = loadExamples();
const itemsAndStimuli = examples.filter(
  (e) => e.root === 'qti-assessment-item' || e.root === 'qti-assessment-stimulus',
);

function roundTrip(e: Example): string {
  switch (e.root) {
    case 'qti-assessment-item':
      return serializeItem(parseItem(e.xml), { asiVersion: 'preserve' });
    case 'qti-assessment-stimulus':
      return serializeStimulus(parseStimulus(e.xml), { asiVersion: 'preserve' });
    default:
      // Tests and sections are outside phase 1 (no typed entry point yet) but the generic tree
      // must keep them too.
      return serializeXml(parseDocument(e.xml));
  }
}

describe('corpus', () => {
  it('finds the official ASI items and stimuli', () => {
    expect(examples.length).toBeGreaterThan(0);
    expect(
      itemsAndStimuli.filter((e) => e.root === 'qti-assessment-item').length,
    ).toBeGreaterThanOrEqual(300);
    expect(
      itemsAndStimuli.filter((e) => e.root === 'qti-assessment-stimulus').length,
    ).toBeGreaterThanOrEqual(2);
  });
});

describe('lossless round-trip of the official examples (all ASI items, stimuli, tests, sections)', () => {
  it.each(examples.map((e) => [e.name, e] as const))('%s', (_name, e) => {
    const out = roundTrip(e);
    // Semantically equal to the source as seen by an independent XML parser.
    expect(independentCanonical(out)).toBe(independentCanonical(e.xml));
    // And as seen by the model's own parser.
    expect(canonicalForm(parseDocument(out))).toBe(canonicalForm(parseDocument(e.xml)));
    // The canonical form is a fixed point.
    expect(serializeXml(parseDocument(out))).toBe(out);
  });
});

describe('pretty printing keeps the meaning of the official examples', () => {
  it.each(examples.map((e) => [e.name, e] as const))('%s', (_name, e) => {
    const pretty = serializeXml(parseDocument(e.xml), { pretty: true });
    const options = { ignoreInsignificantWhitespace: true };
    expect(canonicalForm(parseDocument(pretty), options)).toBe(
      canonicalForm(parseDocument(e.xml), options),
    );
    // Idempotent.
    expect(serializeXml(parseDocument(pretty), { pretty: true })).toBe(pretty);
  });
});
