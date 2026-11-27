import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseItem, rp } from '@qti3-editor/qti-model';
import { SPEC_DIR } from '../paths';
import { RPTEMPLATE_BASE, buildItemXml } from './build';
import { loadRpCaseFiles } from './load';

/**
 * The trace callback of the RP engine (ADR 0034 nr. 2) must not change what the engine computes:
 * every RP case runs twice, with and without a callback, and the outcomes and messages must be
 * identical. This is a property of one engine, not a spec-bound test, so it has no spec refs.
 */
function resolveTemplate(uri: string): string {
  if (!uri.startsWith(RPTEMPLATE_BASE)) throw new Error(`unknown template URI ${uri}`);
  return readFileSync(
    join(SPEC_DIR, 'rptemplates', `${uri.slice(RPTEMPLATE_BASE.length)}.xml`),
    'utf8',
  );
}

describe('RP cases: the outcome is the same with and without a trace', () => {
  const cases = loadRpCaseFiles().flatMap((f) => f.cases.filter((c) => !c.skip));
  let traced = 0;

  it('has the RP cases', () => {
    expect(cases.length).toBeGreaterThan(1000);
  });

  it.each(cases.map((c) => [c.id, c] as const))('%s', (_id, c) => {
    const options = (): rp.ProcessingOptions => ({
      responses: Object.fromEntries(
        Object.entries(c.responses ?? {}).map(([k, v]) => [k, rp.decodeValue(v as rp.JsonValue)]),
      ),
      templateValues: Object.fromEntries(
        Object.entries(c.templateValues ?? {}).map(([k, v]) => [
          k,
          rp.decodeValue(v as rp.JsonValue),
        ]),
      ),
      resolveTemplate,
      random: rp.seededRandom(1),
    });
    const xml = buildItemXml(c);
    const plain = rp.runResponseProcessing(parseItem(xml).root, options());
    let events = 0;
    const withTrace = rp.runResponseProcessing(parseItem(xml).root, {
      ...options(),
      trace: () => {
        events++;
      },
    });
    traced += events;
    const enc = (r: rp.ProcessingResult): unknown => ({
      outcomes: Object.fromEntries(
        Object.entries(r.outcomes).map(([k, v]) => [k, rp.encodeValue(v)]),
      ),
      messages: r.messages,
      exited: r.exited,
    });
    expect(enc(withTrace)).toEqual(enc(plain));
  });

  it('the traces were not empty', () => {
    expect(traced).toBeGreaterThan(1000);
  });
});
