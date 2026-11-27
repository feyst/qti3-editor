// @vitest-environment jsdom
import { createItem, serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { it } from 'vitest';
import { createPageEditor } from '../../src/view/createPageEditor';
import { hintAdaptive } from '../../src/view/interactions/endAttempt';
it('dbg', () => {
  const mount = document.createElement('div');
  document.body.append(mount);
  const noop = () => undefined;
  const page = createPageEditor(mount, {
    item: createItem({ identifier: 'i1', title: 'T', lang: 'en' }),
    t: (k) => k, itemLanguage: 'en',
    callbacks: { announce: noop, status: noop, onChange: noop, onSelection: noop, onPasteReport: noop, requestDialog: noop, requestBlockMenu: noop, requestLeave: noop },
    label: 'x', describedBy: 'h',
  });
  page.view.dispatch(page.view.state.tr.insertText('Stuck on the floor plan?', 1));
  page.view.dispatch(page.view.state.tr.setSelection(TextSelection.create(page.view.state.doc, 25)));
  console.log(page.run('insert.interaction', { kind: 'end-attempt' }));
  console.log(hintAdaptive(page.view.state.doc), JSON.stringify(createItem({ identifier: 'i1', title: 'T', lang: 'en' }).root.attributes));
  console.log(serializeItem(page.currentItem()));
});
