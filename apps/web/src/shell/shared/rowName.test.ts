import { describe, expect, it } from 'vitest';
import { i18n } from '../../i18n';
import { rowName } from './SharedSheet';

describe('the name of a question in the sheet of shared texts (walkthrough K3)', () => {
  it('is its title', () => {
    expect(rowName({ title: 'Whales' })).toBe('Whales');
  });

  it('is "Untitled item" when it has none, never an empty name (", New shared text: ...")', () => {
    const untitled = i18n.t('doc.untitledItem');
    expect(untitled).not.toBe('');
    expect(rowName({ title: '' })).toBe(untitled);
    expect(rowName({ title: '   ' })).toBe(untitled);
  });
});
