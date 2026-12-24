// @vitest-environment jsdom
// A fix of the margin changes the page as ProblemMargin does it: one step, one undo (ADR 0055 point 5).
import { parseItem, serializeItem, validate, applyFix } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="d1" title="Details" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p>Before</p><details><summary>Hint</summary><p>Look again.</p></details></qti-item-body>
</qti-assessment-item>`;

describe('a fix of the margin', () => {
  it('[info§5.42] "Put it in a section" is one undo step', () => {
    const { runtime } = createTestRuntime();
    const { controller } = runtime;
    const id = controller.newItem();
    const host = document.createElement('div');
    document.body.appendChild(host);
    controller.page.mount(id, host);
    controller.page.replaceItem(id, () => parseItem(ITEM), 'load');
    const xml = () => {
      const item = controller.page.currentItem(id);
      if (!item) throw new Error('no item');
      return serializeItem(item);
    };
    const fixed = controller.page.replaceItem(
      id,
      (now) => {
        const problem = validate(now).find((p) => p.ruleId === 'DETAILS-01');
        if (!problem) throw new Error('no DETAILS-01');
        return applyFix(now, problem, 'wrap-in-div').document as typeof now;
      },
      'fix',
    );
    expect(fixed).toBe(true);
    expect(xml()).toMatch(/<div>\s*<details>/);
    expect(controller.page.stepItem(id, 'undo')).toBe(true);
    expect(xml()).toContain('<details>');
    expect(xml()).not.toContain('<div>');
  });
});
