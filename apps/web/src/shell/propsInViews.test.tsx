// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PropertiesPanel } from './PropertiesPanel';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

afterEach(cleanup);

const setup = (view: 'xml' | 'structure') => {
  const { runtime, wrapper } = createTestRuntime();
  runtime.store.getState().newItem();
  const doc = activeDoc(runtime.store.getState());
  if (!doc) throw new Error('no doc');
  // The page had a paragraph selected before the view changed.
  runtime.store.getState().update(doc.id, (d) => {
    d.view = view;
  });
  runtime.store.getState().set({ propsTab: 'properties' });
  render(<PropertiesPanel />, { wrapper });
  return runtime;
};

describe('Properties outside the page (user test #16)', () => {
  it('the XML view says where the properties are, not those of the old selection', () => {
    setup('xml');
    expect(screen.getByText(/The XML view shows the whole item/)).toBeTruthy();
    expect(document.querySelector('.qe-breadcrumb')).toBeNull();
  });

  it('the Structure view shows the node of its tree, the item when nothing is chosen', () => {
    setup('structure');
    const crumb = document.querySelector('.qe-breadcrumb');
    expect(crumb?.textContent).not.toMatch(/Paragraph/);
    expect(crumb?.textContent).not.toBe('');
  });
});
