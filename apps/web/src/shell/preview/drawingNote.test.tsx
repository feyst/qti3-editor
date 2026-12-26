// @vitest-environment jsdom
import { parseItem, QTI_ASI_NAMESPACE } from '@qti3-editor/qti-model';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { DrawingNote } from './DrawingNote';

afterEach(cleanup);

const item = (body: string) =>
  parseItem(
    `<qti-assessment-item xmlns="${QTI_ASI_NAMESPACE}" identifier="i" title="T" time-dependent="false"><qti-item-body>${body}</qti-item-body></qti-assessment-item>`,
  );

describe('the note about drawing above the preview (info§5.44 qti-drawing-interaction)', () => {
  const note = (body: string) => {
    const { wrapper } = createTestRuntime();
    const { container } = render(<DrawingNote item={item(body)} />, { wrapper });
    return container.querySelector('[data-preview-drawing]');
  };

  it('is not there for a question without a drawing (info§5.44)', () => {
    expect(note('<p>Text</p>')).toBeNull();
  });

  it('says that the preview player cannot draw, also for a nested interaction (info§5.44)', () => {
    const found = note(
      '<div><qti-drawing-interaction response-identifier="RESPONSE"><object data="a.png" type="image/png" width="10" height="10"/></qti-drawing-interaction></div>',
    );
    expect(found?.getAttribute('role')).toBe('note');
    expect(found?.textContent).toBe(
      'This preview player cannot draw: you see only the picture, and the answer stays empty.',
    );
  });
});
