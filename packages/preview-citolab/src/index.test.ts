import { describe, expect, it } from 'vitest';
import { loadPreviewRenderer, PREVIEW_ITEM_ELEMENT } from './index';

describe('loadPreviewRenderer', () => {
  it('registers the QTI item custom element', async () => {
    await loadPreviewRenderer();
    expect(customElements.get(PREVIEW_ITEM_ELEMENT)).toBeDefined();
  });
});
