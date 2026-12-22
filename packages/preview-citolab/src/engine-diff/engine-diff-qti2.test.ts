// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { convertQti2 } from '@qti3-editor/qti-import';
import known from './known-differences.json';
import knownQti2 from './known-differences-qti2.json';
import { compareItem, type Difference, type ItemRun } from './run';

/**
 * The QTI 2.1 and 2.2 example items, converted by `qti-import` (ADR 0063), against the Citolab
 * player: the same answers to our engine and to the player, the outcomes compared (the engine
 * comparison of `engine-diff.test.ts` applied to converted items). A difference needs a verdict in
 * `known-differences.json` (the 3.0 examples) or `known-differences-qti2.json` (only seen in converted 2.x items). Behaviour against the 2.x specification itself
 * (what the 2.x response processing would give) is tested in `packages/qti-import/test/behaviour.test.ts`.
 */

const original: unknown = Reflect.get(HTMLElement.prototype, 'attachInternals');
HTMLElement.prototype.attachInternals = function (this: HTMLElement) {
  const made =
    typeof original === 'function' ? (Reflect.apply(original, this, []) as unknown) : undefined;
  const internals = (made ?? {}) as Record<string, unknown>;
  for (const k of ['setFormValue', 'setValidity', 'reportValidity', 'checkValidity'])
    internals[k] ??= () => true;
  internals['validity'] ??= { valid: true };
  return internals as unknown as ElementInternals;
};

window.addEventListener('error', (e) => {
  e.preventDefault();
});

// Vitest runs with the package as working directory. The 2.x examples are fetched by node spec/tools/fetch-qti2.mjs.
const SPEC = resolve(process.cwd(), '../../spec');
const SETS = [join(SPEC, 'examples-qti2'), join(SPEC, 'examples-qti21')];

function files(dir: string): string[] {
  try {
    return readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? files(p) : p.endsWith('.xml') ? [p] : [];
    });
  } catch {
    return [];
  }
}

interface Known {
  readonly id: string;
  readonly item?: string;
  readonly outcome?: string;
  readonly ours?: string;
  readonly theirs?: string;
}

const runs: ItemRun[] = [];

describe('converted QTI 2.x items: our engine against the Citolab player', () => {
  beforeAll(async () => {
    // In CI (CI set) a missing corpus is an error, not an empty run; fetch with `node spec/tools/fetch-qti2.mjs`.
    if (process.env['CI'] && SETS.some((s) => files(s).length === 0))
      throw new Error(
        'spec/examples-qti2 or spec/examples-qti21 is missing: run node spec/tools/fetch-qti2.mjs',
      );
    for (const set of SETS) {
      for (const f of files(set).sort()) {
        const xml = readFileSync(f, 'utf8');
        if (!/<assessmentItem[\s>]/.test(xml) || !xml.includes('responseProcessing')) continue;
        const converted = convertQti2(xml);
        if (converted.output === null || converted.report.counts.error > 0) continue;
        runs.push(await compareItem(`2.x/${relative(SPEC, f)}`, converted.output));
      }
    }
  }, 900_000);

  it('compares the converted examples', () => {
    expect(runs.filter((r) => r.skipped === undefined).length).toBeGreaterThan(60);
  });

  it('gives every difference a verdict', () => {
    const matches = (k: Known, d: Difference): boolean =>
      (k.item === undefined || new RegExp(k.item).test(d.item)) &&
      (k.outcome === undefined || new RegExp(k.outcome).test(d.outcome)) &&
      (k.ours === undefined || new RegExp(k.ours).test(d.ours)) &&
      (k.theirs === undefined || new RegExp(k.theirs).test(d.theirs));
    const entries = [...(known as Known[]), ...(knownQti2 as Known[])];
    const all = runs.flatMap((r) => [...r.differences]);
    expect(
      all
        .filter((d) => !entries.some((k) => matches(k, d)))
        .map((d) => `${d.item} ${d.scenario} ${d.outcome}: ${d.ours} / ${d.theirs}`),
    ).toEqual([]);
  });
});
