// @vitest-environment jsdom
// Show hidden (ADR 0052): what a situation hides stays on the page, marked like hidden text in a
// word processor, and nothing in the item changes.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { STUDENT_BEFORE } from '../../src/page/show';
import { editor, itemXml } from '../interactions/textKinds.helpers';

const ITEM = itemXml(
  '<p>Leaves</p><qti-feedback-block outcome-identifier="FEEDBACK" identifier="wrong" show-hide="show"><qti-content-body><p>Look again.</p></qti-content-body></qti-feedback-block>',
  '<qti-outcome-declaration identifier="FEEDBACK" cardinality="single" base-type="identifier"/>',
);

describe('Show hidden on the page (ADR 0052)', () => {
  it('a hidden feedback block is kept and marked, then hidden again; the XML stays the same', () => {
    const { page, mount } = editor(parseItem(ITEM));
    const before = serializeItem(page.currentItem());
    const block = () => mount.querySelector<HTMLElement>('[data-qe-object="feedback_block"]');
    const marked = () => mount.querySelector('[data-shown-hidden="true"]');
    const hidden = () => mount.querySelector('.qe-cond-hidden');

    page.setSituation(STUDENT_BEFORE);
    expect(block()).not.toBeNull();
    expect(hidden()).not.toBeNull();
    expect(mount.querySelectorAll('.qe-notshown')).toHaveLength(1);

    page.setShowHidden(true);
    expect(hidden()).toBeNull();
    expect(marked()).not.toBeNull();
    expect(mount.querySelector('.qe-show-hidden')).not.toBeNull();
    expect(mount.querySelectorAll('.qe-notshown')).toHaveLength(1);

    page.setShowHidden(false);
    expect(marked()).toBeNull();
    expect(hidden()).not.toBeNull();
    expect(serializeItem(page.currentItem())).toBe(before);
  });
});
