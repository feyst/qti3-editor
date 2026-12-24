// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { StatusBarView } from './StatusBarView';
import { createTestRuntime } from './testing';

afterEach(cleanup);

describe('the place in the status bar before the first save (K3)', () => {
  it('counts a new test as a test, not as one more item', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.controller.newItem();
    runtime.controller.newItem();
    runtime.controller.newTest();
    render(<StatusBarView />, { wrapper });
    expect(screen.getByText('Test 1 of 1')).toBeTruthy();
    expect(screen.queryByText(/^Item /)).toBeNull();
  });

  it('leaves tests out of the count of the items', () => {
    const { runtime, wrapper } = createTestRuntime();
    runtime.controller.newTest();
    runtime.controller.newItem();
    render(<StatusBarView />, { wrapper });
    expect(screen.getByText('Item 1 of 1')).toBeTruthy();
  });
});
