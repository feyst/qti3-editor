// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { activeDoc } from '../store';
import { createTestRuntime } from '../testing';
import { NO_SUPPORTS, SittingSupports } from './SittingSupports';
import { PRESETS, type SimProfile } from './simulate';

afterEach(cleanup);

function must<E extends Element>(el: E | null): E {
  if (!el) throw new Error('missing element');
  return el;
}

function mount() {
  const { runtime, wrapper } = createTestRuntime();
  runtime.controller.newItem();
  const doc = activeDoc(runtime.store.getState());
  if (!doc) throw new Error('no doc');
  let latest: SimProfile = NO_SUPPORTS;
  function Host() {
    const [value, setValue] = useState<SimProfile>(NO_SUPPORTS);
    latest = value;
    return <SittingSupports doc={doc as never} value={value} onChange={setValue} />;
  }
  const view = render(<Host />, { wrapper: ({ children }) => wrapper({ children }) });
  return { view, value: () => latest };
}

describe('SittingSupports (ADR 0043 decision point 5, Simulate PNP; ADR 0052)', () => {
  it('starts with nothing, keeps the value as plain data and names every group', () => {
    const t = mount();
    expect(JSON.parse(JSON.stringify(t.value()))).toEqual(NO_SUPPORTS);
    const { container } = t.view;
    expect(container.querySelector('[data-sitting-none]')).not.toBeNull();
    for (const group of container.querySelectorAll('[role="radiogroup"], [role="group"]'))
      expect(group.getAttribute('aria-labelledby')).toBeTruthy();
  });

  it('a preset sets the whole profile; changing one thing leaves the presets', () => {
    const t = mount();
    const { container } = t.view;
    fireEvent.click(must(container.querySelector('[data-sitting-preset="signTts"]')));
    expect(t.value()).toEqual(PRESETS.signTts);
    expect(
      container.querySelector<HTMLInputElement>('[data-sitting-preset="signTts"]')?.checked,
    ).toBe(true);
    // The supports of a preset that the item has no card for stay visible, and can be unticked.
    fireEvent.click(must(container.querySelector('[data-sitting-support="sign-language"]')));
    expect(t.value().supports).toEqual(['spoken']);
    expect(container.querySelector('[data-sitting-preset="signTts"]')).toHaveProperty(
      'checked',
      false,
    );
    fireEvent.change(must(container.querySelector('[data-sitting-reader]')), {
      target: { value: 'screen-reader' },
    });
    expect(t.value().reader).toBe('screen-reader');
    fireEvent.change(must(container.querySelector('[data-sitting-language]')), {
      target: { value: 'es' },
    });
    expect(t.value().lang).toBe('es');
    fireEvent.click(must(container.querySelector('[data-sitting-other="magnification"]')));
    fireEvent.click(must(container.querySelector('[data-sitting-emphasis]')));
    expect(t.value().others).toEqual(['magnification']);
    expect(t.value().emphasis).toBe(true);
  });
});
