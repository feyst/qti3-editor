// Alt+Q (ux-design: search finds commands and settings): a setting of the scoring view opens the
// scoring view on its sheet.
import { describe, expect, it } from 'vitest';
import { i18n } from '../i18n';
import { useScoringStore } from './scoring/state';
import { createSearchSources } from './searchSources';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

describe('search: a setting of the scoring view', () => {
  it('finds Points per answer under Scoring and lands on the Points sheet', () => {
    const { runtime } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const sources = createSearchSources(
      i18n.t,
      runtime.services,
      runtime.store,
      runtime.controller,
    );
    const hit = sources
      .find((s) => s.id === 'properties')
      ?.hits()
      .find((h) => h.label.startsWith('Points per answer') && h.detail === 'Scoring');
    expect(hit?.disabled).toBeFalsy();
    hit?.perform();
    expect(activeDoc(runtime.store.getState())?.view).toBe('scoring');
    expect(useScoringStore.getState().docs[id]?.tab).toBe('points');
  });
});
