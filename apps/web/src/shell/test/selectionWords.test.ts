// The column Selection and order of the outline says how a part works in a teacher's words, not as
// the QTI values "linear" and "individual" (Dutch walkthrough 2026-12-26, L7).
import { describe, expect, it } from 'vitest';
import { testOutline } from '@qti3-editor/editor';
import '../editorTexts';
import { selectionText } from './format';
import { createNewTest } from './testDocs';

describe('[asi-3.0.1:qti-test-part] the words of a part in the outline', () => {
  it('[asi-3.0.1:qti-test-part/@navigation-mode] a new part has no going back and is submitted per item', () => {
    const doc = createNewTest(1);
    const part = testOutline
      .outlineRows(doc, { show: 'all', collapsed: new Set() })
      .find((r) => r.kind === 'part');
    if (!part) throw new Error('no part');
    const text = selectionText(part, 0);
    expect(text).toBe('no going back, submitted per item');
    expect(text).not.toMatch(/linear/);
  });
});
