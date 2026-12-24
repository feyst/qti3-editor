// @vitest-environment jsdom
// A picture chosen as a file for a question goes with the step that puts it in (ADR 0062 §2c, G8),
// on a real page history: Ctrl+Z takes the picture and its file out, Ctrl+Y brings both back.
import { describe, expect, it } from 'vitest';
import { filesSince } from './undoJournal';
import { createTestRuntime } from './testing';

function setup() {
  const { runtime } = createTestRuntime();
  const { controller } = runtime;
  const id = controller.newItem();
  const host = document.createElement('div');
  document.body.appendChild(host);
  controller.page.mount(id, host);
  const shelf = () => [...controller.mediaFiles(id).keys()];
  /** What the picture dialog does: choose a file, then insert it. */
  const insert = async (name: string) => {
    const then = new Map(controller.mediaFiles(id));
    const src = await controller.addMedia(id, new File([new Uint8Array([1, 2, 3])], name));
    const patch = filesSince(then, new Map(controller.mediaFiles(id)));
    return controller.runPageWithFiles(
      id,
      'insert.image',
      { src, alt: 'A plant', decorative: false, width: '', height: '' },
      patch,
    );
  };
  return { controller, id, shelf, insert };
}

describe('a picture chosen as a file, on the history of the page', () => {
  it('Ctrl+Z takes the picture and its file out, Ctrl+Y brings both back', async () => {
    const { controller, id, shelf, insert } = setup();
    expect(await insert('plant.png')).toEqual({ ok: true });
    expect(shelf()).toEqual(['images/plant.png']);
    expect(controller.page.stepItem(id, 'undo')).toBe(true);
    expect(shelf()).toEqual([]);
    expect(controller.page.stepItem(id, 'redo')).toBe(true);
    expect(shelf()).toEqual(['images/plant.png']);
  });

  it('two pictures are two steps: Ctrl+Z takes only the last one', async () => {
    const { controller, id, shelf, insert } = setup();
    await insert('a.png');
    await insert('b.png');
    controller.page.stepItem(id, 'undo');
    expect(shelf()).toEqual(['images/a.png']);
    controller.page.stepItem(id, 'undo');
    expect(shelf()).toEqual([]);
  });

  it('a new picture after Ctrl+Z cannot be mixed up with the one that was taken back', async () => {
    const { controller, id, shelf, insert } = setup();
    await insert('plant.png');
    controller.page.stepItem(id, 'undo');
    await insert('plant.png');
    expect(shelf()).toEqual(['images/plant.png']);
    expect(controller.page.canStepItem(id, 'redo')).toBe(false);
  });
});
