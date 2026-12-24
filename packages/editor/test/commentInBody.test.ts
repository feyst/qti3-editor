// @vitest-environment jsdom
// XML comments and processing instructions may stand anywhere in the body (XML 1.0 §2.5, §2.6). The page
// keeps them as opaque nodes whose `xml` is not an element: nothing that walks the page may trip on them,
// and they are written back as they were.
import { parseItem, serializeItem } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import { catalogRefCount, catalogUses, unlinkCatalog } from '../src/a11y/catalogBody';
import { feedbackQuestions } from '../src/page/feedbackQuestions';
import { createPageEditor } from '../src/view/createPageEditor';
import { takenIdentifiers } from '../src/view/interactions/textShared';
import { questionFaults } from '../src/view/questionGuard';
import type { PageCommandId, PageEditorCallbacks } from '../src/view/types';
import { validateXsd } from './helpers';

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="k" title="K" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body>
    <!-- between blocks -->
    <p>Text <!-- a note --> more.</p>
    <p>Run <?keep this?> on.</p>
    <p>End</p>
  </qti-item-body>
</qti-assessment-item>`;

function editor() {
  const noop = () => undefined;
  const callbacks: PageEditorCallbacks = {
    announce: noop,
    status: noop,
    onChange: noop,
    onSelection: noop,
    onPasteReport: noop,
    requestDialog: noop,
    requestBlockMenu: noop,
    requestLeave: noop,
  };
  const mount = document.createElement('div');
  document.body.appendChild(mount);
  return createPageEditor(mount, {
    item: parseItem(ITEM),
    t: (key: string) => key,
    itemLanguage: 'en',
    callbacks,
    label: 'Item text',
    describedBy: 'help',
  });
}

const kept = async (page: ReturnType<typeof editor>) => {
  const xml = serializeItem(page.currentItem());
  for (const part of ['<!-- between blocks -->', '<!-- a note -->', '<?keep this?>'])
    expect(xml).toContain(part);
  const result = await validateXsd({ item: xml });
  expect(result['item']?.valid, `${result['item']?.errors.join('\n') ?? ''}\n${xml}`).toBe(true);
};

describe('comments and processing instructions in the body', () => {
  it('a comment between blocks is a block of the page, not a paragraph of white space', () => {
    const { doc } = editor().view.state;
    expect([doc.child(0).type.name, doc.child(1).textContent]).toEqual([
      'opaque_block',
      'Text  more.',
    ]);
  });

  it('nothing that walks the page trips on them', async () => {
    const page = editor();
    const { doc } = page.view.state;
    expect(feedbackQuestions(doc)).toEqual([]);
    expect(takenIdentifiers(doc).responses.size).toBe(0);
    expect(questionFaults(doc)).toBe(0);
    expect(catalogRefCount(doc, 'c1')).toBe(0);
    expect(catalogUses(doc, 'c1')).toEqual([]);
    expect(unlinkCatalog(page.view, 'c1')).toBe(0);
    page.find('note');
    page.problems();
    await kept(page);
  });

  it.each<[PageCommandId, Record<string, unknown>?]>([
    ['insert.choice'],
    ['insert.interaction', { kind: 'text-entry' }],
    ['insert.interaction', { kind: 'hottext' }],
    ['insert.feedbackBlock'],
    ['insert.interaction', { kind: 'end-attempt' }],
  ])('%s %o works next to them', async (command, args) => {
    const page = editor();
    page.run(command, args);
    page.problems();
    await kept(page);
  });
});
