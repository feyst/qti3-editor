// @vitest-environment jsdom
import { serializeItem } from '@qti3-editor/qti-model';
import { TextSelection } from '@tiptap/pm/state';
import { afterEach, describe, expect, it } from 'vitest';
import { nodeType } from '../../src/page/schemaAccess';
import { headingShift } from '../../src/page/schema';
import { runCommand } from '../../src/view/commands';
import { writeItem } from '../../src/view/itemBridge';
import { validateXsd } from '../helpers';
import { harness } from '../view-commands/harness';

/** [asi-3.0.1:h1 | ADR 0019 point 6] the top heading level of an item decides what Heading 1 to 3 are written as. */
afterEach(() => {
  headingShift.value = 1;
});

describe('Top heading level (asi-3.0.1)', () => {
  for (const [top, written] of [
    [2, ['h2', 'h3', 'h4']],
    [1, ['h1', 'h2', 'h3']],
  ] as const) {
    it(`[asi-3.0.1:h1 | asi-3.0.1:h2 | asi-3.0.1:h3 | asi-3.0.1:h4] with h${String(top)} as the top, Heading 1 to 3 are written as ${written.join(', ')}; XSD-valid`, async () => {
      headingShift.value = top - 1;
      const h = harness();
      for (const ui of [1, 2, 3] as const) {
        const typed = h.view.state.tr.insertText(`T${String(ui)}`);
        h.view.dispatch(typed.setSelection(TextSelection.atEnd(typed.doc)));
        runCommand(h.view, `heading.${String(ui)}` as 'heading.1', h.env);
        const next = h.view.state.tr.insert(
          h.view.state.doc.content.size,
          nodeType('paragraph').create(),
        );
        h.view.dispatch(next.setSelection(TextSelection.atEnd(next.doc)));
      }
      const xml = serializeItem(writeItem(h.item, h.view.state.doc));
      written.forEach((tag, i) => {
        expect(xml).toContain(`<${tag}>T${String(i + 1)}</${tag}>`);
      });
      const r = (await validateXsd({ x: xml }))['x'];
      expect(r?.errors ?? []).toEqual([]);
    });
  }
});
