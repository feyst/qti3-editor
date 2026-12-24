import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * `watch/watch.mjs` runs one case per Citolab issue on a version of the player and compares it with
 * `watch/status.json`. This only checks that the pieces fit: every case has its item, every case has
 * a status, and every item belongs to a case. The run itself needs browsers (`pnpm citolab:watch`).
 */
const dir = resolve(__dirname, '../watch');

describe('citolab watch', () => {
  it('has an item and a status for every case, and a case for every item', async () => {
    const { cases } = (await import(join(dir, 'cases.mjs'))) as {
      cases: Array<{ id: string; file: string; fixed: unknown }>;
    };
    const status = JSON.parse(readFileSync(join(dir, 'status.json'), 'utf8')) as {
      version: string;
      issues: Record<string, string>;
    };
    expect(cases.map((c) => c.id).sort()).toEqual(Object.keys(status.issues).sort());
    for (const c of cases) {
      expect(existsSync(join(dir, 'items', c.file)), c.file).toBe(true);
      expect(typeof c.fixed).toBe('function');
    }
    const used = new Set(cases.map((c) => c.file));
    for (const f of readdirSync(join(dir, 'items')))
      expect(used.has(f) || /^(C1-control|i12-item|item-|stimulus)/.test(f), f).toBe(true);
    for (const v of Object.values(status.issues)) expect(['open', 'fixed']).toContain(v);
  });
});
