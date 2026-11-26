import { describe, expect, it } from 'vitest';
import { orderDialogButtons, type DialogButtonRole } from './Dialog';

const buttons: { id: string; role: DialogButtonRole }[] = [
  { id: 'cancel', role: 'cancel' },
  { id: 'save', role: 'default' },
  { id: 'dont', role: 'destructive' },
];

describe('orderDialogButtons (schil.md section 7)', () => {
  it('Windows: default first, then the other choices, Cancel last', () => {
    expect(orderDialogButtons(buttons, 'win').map((b) => b.id)).toEqual(['save', 'dont', 'cancel']);
  });
  it('macOS and Linux: destructive left, Cancel, default last', () => {
    expect(orderDialogButtons(buttons, 'mac').map((b) => b.id)).toEqual(['dont', 'cancel', 'save']);
    expect(orderDialogButtons(buttons, 'linux').map((b) => b.id)).toEqual([
      'dont',
      'cancel',
      'save',
    ]);
  });
});
