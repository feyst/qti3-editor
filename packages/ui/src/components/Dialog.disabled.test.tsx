import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShellDialog } from './Dialog';

afterEach(cleanup);

describe('ShellDialog: a disabled button', () => {
  it('is shown, cannot be pressed and stops Enter when it is the default button', () => {
    const onPress = vi.fn();
    render(
      <ShellDialog
        isOpen
        title="T"
        os="win"
        onClose={() => undefined}
        buttons={[
          { id: 'go', label: 'Go', role: 'default', onPress, disabled: true },
          { id: 'cancel', label: 'Cancel', role: 'cancel' },
        ]}
      >
        <input type="text" aria-label="field" />
      </ShellDialog>,
    );
    const go = screen.getByRole<HTMLButtonElement>('button', { name: 'Go' });
    expect(go.disabled).toBe(true);
    fireEvent.click(go);
    fireEvent.submit(go.closest('form') as HTMLFormElement);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('an enabled default button runs on submit', () => {
    const onPress = vi.fn();
    render(
      <ShellDialog
        isOpen
        title="T"
        os="win"
        onClose={() => undefined}
        buttons={[{ id: 'go', label: 'Go', role: 'default', onPress }]}
      >
        <span />
      </ShellDialog>,
    );
    fireEvent.submit(screen.getByRole('button', { name: 'Go' }).closest('form') as HTMLFormElement);
    expect(onPress).toHaveBeenCalledOnce();
  });
});
