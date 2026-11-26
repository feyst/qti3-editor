import { describe, expect, it } from 'vitest';
import { PlatformNotImplementedError } from './index';

describe('PlatformNotImplementedError', () => {
  it('names the missing operation', () => {
    const error = new PlatformNotImplementedError('storage.openFile');
    expect(error.operation).toBe('storage.openFile');
    expect(error).toBeInstanceOf(Error);
  });
});
