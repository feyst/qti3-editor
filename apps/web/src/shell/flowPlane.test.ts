// @vitest-environment jsdom
// The Insert and Format commands go to the open flow plane (ADR 0046 supplement 2026-12-05).
// The refusals are the page's own (info§4.12, §4.9, §4.3: no questions in flow content).
import { createPageEditor, flowItem, type DialogRequest } from '@qti3-editor/editor';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { editorT } from './editorTexts';
import { flowPlane } from './flowPlane';
import { galleryCheck, galleryReason } from './gallery';
import type { ShellController } from './controller';

const controller = {} as ShellController;

function plane() {
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  const dialogs: DialogRequest[] = [];
  const editor = createPageEditor(mount, {
    item: flowItem([]),
    t: editorT,
    itemLanguage: 'en',
    callbacks: {
      announce: () => undefined,
      status: () => undefined,
      onChange: () => undefined,
      onSelection: () => undefined,
      onPasteReport: () => undefined,
      requestDialog: (r) => dialogs.push(r),
      requestBlockMenu: () => undefined,
      requestLeave: () => undefined,
    },
    label: 'Text',
    describedBy: 'help',
    use: 'testFeedback',
  });
  const openDialog = vi.fn();
  return { editor, openDialog, mount };
}

let off: (() => void) | null = null;
afterEach(() => {
  off?.();
  off = null;
  document.body.innerHTML = '';
});

describe('the open flow plane', () => {
  it('answers questions, feedback and instructions with the page sentence', () => {
    const p = plane();
    off = flowPlane.register(p);
    for (const id of [
      'insert.multipleChoice',
      'insert.feedback.block',
      'insert.rubric',
      'insert.order',
      'format.makeGap',
    ]) {
      const check = galleryCheck(controller, null, id);
      expect(check?.ok, id).toBe(false);
      expect(galleryReason(controller, null, id), id).toBe(
        editorT('editor.page.insert.reason.flowTestFeedback'),
      );
    }
  });

  it('stops answering when it is closed', () => {
    const p = plane();
    flowPlane.register(p)();
    expect(flowPlane.current()).toBeNull();
    expect(galleryCheck(controller, null, 'insert.rubric')).toBeNull();
  });

  it('keeps a newer plane when an older one unregisters late', () => {
    const a = plane();
    const b = plane();
    const offA = flowPlane.register(a);
    off = flowPlane.register(b);
    offA();
    expect(flowPlane.current()).toBe(b);
  });
});
