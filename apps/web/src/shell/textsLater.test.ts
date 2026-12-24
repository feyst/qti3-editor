// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createTestRuntime } from './testing';
import { i18n } from '../i18n';

/**
 * "No later" (docs/specs/01, docs/team/inventaris-later-2026-12-23.md): no UI text promises something for a
 * later build or design step. OPEN holds what is still being built; it only gets shorter.
 */
const PROMISE =
  /\bstep \d+\b|\bcomes? (with|later)\b|\barrives? with\b|\bnot (yet )?built\b|\bnot yet\b/i;

const OPEN: readonly string[] = [
  'common.common.notBuilt', // E1: goes with the planned mechanism
  'common.props.notBuilt', // C1
];

function texts(node: unknown, prefix: string): [string, string][] {
  if (typeof node === 'string') return [[prefix, node]];
  return Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
    texts(value, prefix ? `${prefix}.${key}` : key),
  );
}

describe('UI texts promise nothing for later', () => {
  it('[docs/specs/01] every English text, apart from the open list', () => {
    createTestRuntime();
    const all = texts(i18n.getDataByLanguage('en'), '');
    // The editor and shell texts are registered, so this test can fail on them.
    expect(all.some(([key]) => key.endsWith('editor.ix.scoring.reason.media'))).toBe(true);
    expect(all.some(([key]) => key.endsWith('page.props.media.gives'))).toBe(true);
    const found = all.filter(([, text]) => PROMISE.test(text)).map(([key]) => key);
    expect(found.filter((key) => !OPEN.includes(key))).toEqual([]);
    expect(OPEN.filter((key) => !found.includes(key))).toEqual([]);
  });
});
