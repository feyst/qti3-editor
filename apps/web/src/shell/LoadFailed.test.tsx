// @vitest-environment jsdom
// A screen that loads on demand (lazyViews.tsx) and does not load: React.lazy keeps a failed load
// for good, so `later` tries once more itself and offers Try again with a new load after that.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { later } from './lazyViews';
import { createTestRuntime } from './testing';

afterEach(cleanup);

describe('a lazy screen that does not load', () => {
  it('is tried once more, then says so; Try again loads it', async () => {
    let calls = 0;
    const Screen = later<{ name: string }>(() => {
      calls += 1;
      return calls <= 2
        ? Promise.reject(new Error('chunk gone'))
        : Promise.resolve(({ name }: { name: string }) => <p>Hello {name}</p>);
    }, []);
    const { wrapper } = createTestRuntime();
    render(<Screen name="Ada" />, { wrapper });
    await screen.findByRole('dialog', { name: 'Could not load' });
    expect(calls).toBe(2);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      await Promise.resolve();
    });
    await screen.findByText('Hello Ada');
    expect(calls).toBe(3);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Close leaves the place empty', async () => {
    const Screen = later<object>(() => Promise.reject(new Error('chunk gone')), []);
    const { wrapper } = createTestRuntime();
    render(<Screen />, { wrapper });
    await screen.findByRole('dialog', { name: 'Could not load' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
