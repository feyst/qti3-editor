import { describe, expect, it } from 'vitest';
import { QTI_ASI_NAMESPACE } from './index';

describe('qti-model', () => {
  it('[asi-3.0.1] exposes the QTI 3.0 ASI namespace', () => {
    expect(QTI_ASI_NAMESPACE).toBe('http://www.imsglobal.org/xsd/imsqtiasi_v3p0');
  });
});
