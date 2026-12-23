// @vitest-environment jsdom
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { mountPreviewItem } from '../index';
import { loadPreviewRenderer } from '../renderer';

/**
 * Minimal items that show what the Citolab player does with a NULL operand and with the boolean
 * `false` (docs/ontwerpen/11-preview-validatie/citolab-issues.md, issues 17, 18, 20, 21), and which
 * `view` blocks its `qti-item` marks as shown (issue 22). The test pins
 * what the player does now: when it fails after an update of the player, the fault is fixed and
 * the verdicts in `known-differences*.json` and the issues can go. The right answers are in the
 * issues (and are what our engine gives); this is not a test of the specification.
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

interface ViewCase {
  readonly name: string;
  readonly kind: 'view';
  /** The `view` of the `qti-item` around the item. */
  readonly view: string;
  readonly xml: string;
  /** Per `view` attribute of a block in the item: whether the player marks it shown. */
  readonly observed: { readonly shown: Readonly<Record<string, boolean>> };
}

interface Case {
  readonly name: string;
  readonly kind?: undefined;
  readonly xml: string;
  readonly responses: Readonly<Record<string, string>>;
  readonly observed: {
    readonly threw: string | null;
    readonly SCORE?: string | null;
    readonly F?: string[] | null;
  };
}

async function run(c: Case): Promise<Case['observed']> {
  const host = document.createElement('div');
  document.body.append(host);
  try {
    const player = await mountPreviewItem(host, c.xml);
    for (const [id, response] of Object.entries(c.responses))
      host.querySelector('qti-assessment-item')?.dispatchEvent(
        new CustomEvent('qti-interaction-response', {
          bubbles: true,
          composed: true,
          detail: { responseIdentifier: id, response },
        }),
      );
    const result = player.endAttempt();
    return {
      threw: result.ok ? null : (result.error ?? '').replace(/\s+at .*/s, ''),
      SCORE: (result.outcomes['SCORE'] as string | null | undefined) ?? null,
      F: (result.outcomes['F'] as string[] | null | undefined) ?? null,
    };
  } finally {
    host.remove();
  }
}

/** The item in Citolab's own `qti-item`, as a host page would place it. */
async function runView(c: ViewCase): Promise<Record<string, boolean>> {
  await loadPreviewRenderer();
  const { qtiTransformItem } = await import('@citolab/qti-components/qti-transformers');
  const host = document.createElement('qti-item') as HTMLElement & {
    updateComplete?: Promise<unknown>;
  };
  host.setAttribute('view', c.view);
  document.body.append(host);
  try {
    host.append(qtiTransformItem().parse(c.xml).htmlDoc());
    await host.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    const shown: Record<string, boolean> = {};
    for (const el of Array.from(host.querySelectorAll('qti-rubric-block')))
      shown[el.getAttribute('view') ?? ''] = el.classList.contains('show');
    return shown;
  } finally {
    host.remove();
  }
}

const dir = resolve(process.cwd(), 'src/engine-diff/repro');
for (const file of readdirSync(dir)
  .filter((f) => f.endsWith('.json'))
  .sort()) {
  const cases = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Array<Case | ViewCase>;
  describe(`player behaviour, ${file}`, () => {
    it.each(cases.map((c) => [c.name, c] as const))('%s', async (_name, c) => {
      if (c.kind === 'view') {
        expect(await runView(c)).toEqual(c.observed.shown);
        return;
      }
      const got = await run(c);
      expect(got.threw).toBe(c.observed.threw);
      if (c.observed.SCORE !== undefined) expect(got.SCORE).toBe(c.observed.SCORE);
      if (c.observed.F !== undefined) expect(got.F).toEqual(c.observed.F);
    });
  });
}
