// @vitest-environment jsdom
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import known from './known-differences.json';
import { compareItem, type Difference, type ItemRun } from './run';

/**
 * Our response processing against the Citolab player (`@citolab/qti-components`, the preview): the
 * same answers (right, wrong, none and edge cases) to every scoring item of the official examples,
 * and the outcomes compared. Every difference has a verdict in `known-differences.json`: who is
 * right according to the specification (a "Players can differ" case when it is the player).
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

// Vitest runs with the package as working directory.
const EXAMPLES = resolve(process.cwd(), '../../spec/examples');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.xml') ? [p] : [];
  });
}

// jsdom has no layout: the player's hotspot and drawing code throws while it places things. That
// has no bearing on response processing, so these errors are kept out of the report.
window.addEventListener('error', (e) => {
  e.preventDefault();
});

const runs: ItemRun[] = [];

describe('our engine against the Citolab player', () => {
  beforeAll(async () => {
    for (const f of files(EXAMPLES).sort()) {
      const xml = readFileSync(f, 'utf8');
      if (!xml.includes('<qti-assessment-item') || !xml.includes('qti-response-processing'))
        continue;
      runs.push(await compareItem(relative(EXAMPLES, f), xml));
    }
    const out = process.env['ENGINE_DIFF_REPORT'];
    if (out) writeFileSync(out, JSON.stringify(runs, null, 1));
  }, 900_000);

  it('compares the examples', () => {
    const compared = runs.filter((r) => r.skipped === undefined);
    expect(compared.length).toBeGreaterThan(200);
  });

  it('gives every difference a verdict, and every verdict a difference', () => {
    const all: Difference[] = runs.flatMap((r) => [...r.differences]);
    const matches = (k: Known, d: Difference): boolean =>
      (k.item === undefined || new RegExp(k.item).test(d.item)) &&
      (k.outcome === undefined || new RegExp(k.outcome).test(d.outcome)) &&
      (k.ours === undefined || new RegExp(k.ours).test(d.ours)) &&
      (k.theirs === undefined || new RegExp(k.theirs).test(d.theirs));
    const entries = known as Known[];
    const unexplained = all.filter((d) => !entries.some((k) => matches(k, d)));
    expect(
      unexplained.map((d) => `${d.item} ${d.scenario} ${d.outcome}: ${d.ours} / ${d.theirs}`),
    ).toEqual([]);
    const stale = entries.filter((k) => !all.some((d) => matches(k, d)));
    expect(stale.map((k) => k.id)).toEqual([]);
  });
});

interface Known {
  readonly id: string;
  readonly item?: string;
  readonly outcome?: string;
  readonly ours?: string;
  readonly theirs?: string;
  readonly verdict: 'ours-right' | 'player-differs' | 'invalid-item' | 'spec-silent';
  readonly specRef: string;
  readonly note: string;
}
