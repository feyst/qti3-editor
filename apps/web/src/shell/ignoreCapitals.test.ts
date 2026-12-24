// @vitest-environment jsdom
// "Ignore capitals" is on for a new short answer, whichever way it was made (walkthrough web M3).
import './editorTexts';
import { cp, parseItem, serializeItem } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from './testing';

const cleanups: (() => void)[] = [];
afterEach(() => {
  for (const c of cleanups.splice(0)) c();
  document.body.replaceChildren();
});

type Runtime = ReturnType<typeof createTestRuntime>;

/** Shows the page of the open item and says what the answer box holds. */
function ignoreCapitals({ runtime }: Runtime, id: string): unknown {
  const host = document.createElement('div');
  document.body.appendChild(host);
  runtime.controller.page.mount(id, host);
  const editor = runtime.controller.page.editor(id);
  cleanups.push(() => editor?.destroy());
  let found: unknown = 'no answer box';
  editor?.view.state.doc.descendants((node) => {
    if (node.type.name === 'interaction_inline')
      found = (node.attrs['editor'] as Record<string, unknown>)['ignoreCase'];
    return true;
  });
  return found;
}

describe('Ignore capitals of a new short answer', () => {
  it('[asi-3.0.1:qti-map-entry/@case-sensitive] is on from the Start tile', () => {
    const t = createTestRuntime();
    const id = t.runtime.controller.newItem({ insert: 'insert.shortAnswer' });
    expect(ignoreCapitals(t, id)).toBe(true);
  });

  it('[asi-3.0.1:qti-map-entry/@case-sensitive] stays on when the question, still without an answer, is read back from its file (New in this package, then the item opened again)', async () => {
    const t = createTestRuntime();
    const pkg = cp.createPackage({ identifier: 'PKG-1' });
    cp.finalizePackage(pkg);
    t.controller.disk.set(
      '/Documents/Rivers.zip',
      zipPackage(createPackageData(cp.toPackageData(pkg).data.files)),
    );
    t.controller.nextPick('/Documents/Rivers.zip');
    await t.runtime.controller.openPackage('file');
    const id = t.runtime.controller.newQuestion('shortAnswer');
    expect(ignoreCapitals(t, id)).toBe(true);
    const item = t.runtime.controller.page.currentItem(id);
    if (!item) throw new Error('no item');
    t.runtime.controller.page.register(id, parseItem(serializeItem(item)));
    expect(ignoreCapitals(t, id)).toBe(true);
  });

  it('[asi-3.0.1:qti-map-entry/@case-sensitive] an answer that must match exactly stays so', () => {
    const t = createTestRuntime();
    const id = t.runtime.controller.newItem();
    t.runtime.controller.page.register(
      id,
      parseItem(
        `<?xml version="1.0" encoding="UTF-8"?><qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="p" title="P" adaptive="false" time-dependent="false" xml:lang="en"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="string"><qti-correct-response><qti-value>Waal</qti-value></qti-correct-response></qti-response-declaration><qti-item-body><p><qti-text-entry-interaction response-identifier="RESPONSE"/></p></qti-item-body></qti-assessment-item>`,
      ),
    );
    expect(ignoreCapitals(t, id)).toBe(false);
  });
});
