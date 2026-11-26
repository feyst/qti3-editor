import { describe, expect, it } from 'vitest';
import { createSkeletonSchema } from './index';

describe('createSkeletonSchema', () => {
  it('rejects a document without paragraphs', () => {
    const schema = createSkeletonSchema();
    expect(() => schema.topNodeType.createChecked(null, [])).toThrow(RangeError);
  });

  it('accepts a document with one paragraph', () => {
    const schema = createSkeletonSchema();
    const doc = schema.node('doc', null, [schema.node('paragraph', null, [schema.text('Hi')])]);
    expect(() => {
      doc.check();
    }).not.toThrow();
  });
});
