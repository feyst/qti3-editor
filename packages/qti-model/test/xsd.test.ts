import { beforeAll, describe, expect, it } from 'vitest';
import {
  parseDocument,
  parseItem,
  parseStimulus,
  serializeItem,
  serializeStimulus,
  serializeXml,
} from '../src';
import { loadExamples, type Example } from './helpers/examples';
import { validateXsd, type ValidationResult } from './helpers/validate';

/**
 * Official examples that are themselves not valid against the schema named in their own
 * `xsi:schemaLocation` (docs/spec-inventaris.md, "Validatie werkt"). The round-trip output must
 * stay invalid in exactly the same way: the model neither repairs nor worsens them.
 */
const INVALID_IN_SOURCE: Readonly<Record<string, string>> = {
  'qtiv3-examples/packaging/items/data-attributes.xml':
    'qti-rubric-block without the required `use` attribute (ASI 3.0.0 XSD)',
  'qtiv3-examples/packaging/pci/src/fractions_deps_2.xml':
    '`fallback-configuration` on qti-interaction-modules exists in no ASI XSD (spec-inventaris twijfelpunt 9)',
};

const examples = loadExamples();

function roundTrip(e: Example, asiVersion: 'preserve' | '3.0.1'): string {
  switch (e.root) {
    case 'qti-assessment-item':
      return serializeItem(parseItem(e.xml), { asiVersion });
    case 'qti-assessment-stimulus':
      return serializeStimulus(parseStimulus(e.xml), { asiVersion });
    default:
      return serializeXml(parseDocument(e.xml));
  }
}

/** Error lines differ between source and output (the serializer reflows the text). */
const maskLines = (errors: string[]): string[] =>
  errors.map((e) => e.replace(/doc\.xml:\d+/g, 'doc.xml:N'));

describe('XSD validity of round-trip output', () => {
  let output: Record<string, ValidationResult> = {};
  let source: Record<string, ValidationResult> = {};

  beforeAll(async () => {
    // Output in the document's own schema version (xsi:schemaLocation), as lossless as read.
    output = await validateXsd(
      Object.fromEntries(examples.map((e) => [e.name, roundTrip(e, 'preserve')])),
    );
    // Only the documents that fail need their source checked: the output must fail identically.
    const failing = examples.filter((e) => output[e.name]?.valid !== true);
    source = await validateXsd(Object.fromEntries(failing.map((e) => [e.name, e.xml])));
  });

  it('validates every output (no skipped documents)', () => {
    expect(Object.keys(output)).toHaveLength(examples.length);
    expect(Object.values(output).filter((r) => (r.errors.length === 0) !== r.valid)).toEqual([]);
  });

  it('fails only for the official examples that are invalid themselves', () => {
    const failing = Object.entries(output)
      .filter(([, r]) => !r.valid)
      .map(([n]) => n);
    expect(failing.sort()).toEqual(Object.keys(INVALID_IN_SOURCE).sort());
  });

  it.each(Object.entries(INVALID_IN_SOURCE))('%s is invalid in the source too (%s)', (name) => {
    expect(source[name]?.valid).toBe(false);
    expect(maskLines(output[name]?.errors ?? [])).toEqual(maskLines(source[name]?.errors ?? []));
  });
});

describe('writing ASI 3.0.1', () => {
  it('output of the default serializer validates against the 3.0.1 schema', async () => {
    const items = examples.filter(
      (e) => e.root !== 'qti-assessment-test' && e.root !== 'qti-assessment-section',
    );
    const result = await validateXsd(
      Object.fromEntries(items.map((e) => [e.name, roundTrip(e, '3.0.1')])),
    );
    const failing = Object.entries(result)
      .filter(([, r]) => !r.valid)
      .map(([n]) => n);
    expect(failing.sort()).toEqual(Object.keys(INVALID_IN_SOURCE).sort());
    expect(new Set(Object.values(result).map((r) => r.schema))).toEqual(new Set(['asi-3.0.1']));
  });
});

describe('pretty-printed output', () => {
  it('stays valid (every fifth official example)', async () => {
    const sample = examples.filter((e, i) => i % 5 === 0 && !(e.name in INVALID_IN_SOURCE));
    const result = await validateXsd(
      Object.fromEntries(
        sample.map((e) => [e.name, serializeXml(parseDocument(e.xml), { pretty: true })]),
      ),
    );
    expect(Object.values(result)).toHaveLength(sample.length);
    expect(Object.entries(result).filter(([, r]) => !r.valid)).toEqual([]);
  });
});
