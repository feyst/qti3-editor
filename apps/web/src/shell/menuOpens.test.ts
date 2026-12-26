import type { PageEditor } from '@qti3-editor/editor';
import { describe, expect, it } from 'vitest';
import type { ShellController } from './controller';
import { pageEntryFor, sharingPageEntries } from './menuOpens';
import type { Doc } from './store';

function page() {
  let asked = 0;
  const editor = {
    view: { state: { selection: { from: 1 } } },
    menuFor: () => {
      asked += 1;
      return [{ id: 'speech.sounds' }, { id: 'speech.emphasise' }];
    },
  } as unknown as PageEditor;
  const controller = { page: { editor: () => editor } } as unknown as ShellController;
  const ask = (command: string) => pageEntryFor(controller, { id: 'd' } as Doc, command);
  return { ask, asked: () => asked };
}

// Building the menus asks for many commands; the menu of the page is made from the whole document.
describe('[WCAG 2.4.5] the page menu behind the menu bar commands', () => {
  it('[WCAG 2.4.5] is made once while the menus are built, and each time outside', () => {
    const { ask, asked } = page();
    sharingPageEntries(() => {
      expect(ask('format.speech.pause')?.id).toBe('speech.sounds');
      expect(ask('format.speech.emphasis')?.id).toBe('speech.emphasise');
    });
    expect(asked()).toBe(1);
    ask('format.speech.pause');
    ask('format.speech.pause');
    expect(asked()).toBe(3);
  });
});
