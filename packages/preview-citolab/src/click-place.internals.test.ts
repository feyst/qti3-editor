// @vitest-environment jsdom
// click-place.ts uses parts of Citolab's drag-and-drop interactions that are no public API. This
// goes red when an upgrade of qti-components renames or drops one.
import { beforeAll, describe, expect, it } from 'vitest';
import { PLAYER_METHODS } from './click-place';
import { loadPreviewRenderer } from './renderer';

const INTERACTIONS = [
  'qti-order-interaction',
  'qti-match-interaction',
  'qti-associate-interaction',
  'qti-gap-match-interaction',
  'qti-graphic-gap-match-interaction',
];

beforeAll(async () => {
  await loadPreviewRenderer();
}, 60_000);

describe('the player behind click-to-place', () => {
  it.each(INTERACTIONS)('%s has the methods and lists that are used', (name) => {
    const element = document.createElement(name) as unknown as Record<string, unknown>;
    for (const method of PLAYER_METHODS) expect(typeof element[method], method).toBe('function');
    for (const list of ['trackedDroppables', 'trackedDragContainers'])
      expect(Array.isArray(element[list]), list).toBe(true);
  });
});
