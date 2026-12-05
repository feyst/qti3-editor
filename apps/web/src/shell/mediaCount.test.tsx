// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PackagePanel } from './PackagePanel';
import { createTestRuntime } from './testing';

afterEach(cleanup);

const PNG = new Uint8Array([137, 80, 78, 71]);
const mediaCount = () =>
  screen
    .getAllByRole('treeitem')
    .find((row) => row.textContent.startsWith('Media'))
    ?.querySelector('.qe-treeitem-count')?.textContent;

describe('the Media group counts (user test #6, step 3)', () => {
  it('a chosen picture counts at once; the same name twice is two files', async () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem();
    render(<PackagePanel />, { wrapper });
    expect(mediaCount()).toBe('0');
    await act(async () => {
      await runtime.controller.addMedia(id, new File([PNG], 'plant.png', { type: 'image/png' }));
    });
    expect(mediaCount()).toBe('1');
    await act(async () => {
      await runtime.controller.addMedia(id, new File([PNG], 'plant.png', { type: 'image/png' }));
    });
    expect(mediaCount()).toBe('2');
    expect([...runtime.controller.mediaFiles(id).keys()]).toEqual([
      'images/plant.png',
      'images/plant-2.png',
    ]);
  });

  it('closing the document takes its chosen pictures out of the count', async () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem();
    runtime.controller.newItem();
    render(<PackagePanel />, { wrapper });
    await act(async () => {
      await runtime.controller.addMedia(id, new File([PNG], 'plant.png', { type: 'image/png' }));
    });
    expect(mediaCount()).toBe('1');
    await act(async () => {
      await runtime.controller.closeNow(id);
    });
    expect(mediaCount()).toBe('0');
  });
});
