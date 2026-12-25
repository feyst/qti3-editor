// @vitest-environment jsdom
import { parseItem, serializeItem, type XmlElement } from '@qti3-editor/qti-model';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Dialogs } from './Dialogs';
import { createTestRuntime } from './testing';

/** Export item (ADR 0013, ADR 0030): errors stop it, a clean item is downloaded as valid XML. */

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});
afterEach(() => {
  cleanup();
  // The mounted pages: without isolation the next test file would find them.
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

/** Captures what the export hands to the browser as a download. */
function captureDownload() {
  const blobs: Blob[] = [];
  const names: string[] = [];
  URL.createObjectURL = (b: Blob | MediaSource) => {
    blobs.push(b as Blob);
    return 'blob:x';
  };
  URL.revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return { blobs, names };
}

function itemWithChoice() {
  const { runtime, wrapper } = createTestRuntime();
  const id = runtime.controller.newItem({ withChoice: true });
  const host = document.createElement('div');
  document.body.append(host);
  runtime.controller.page.mount(id, host);
  host.querySelectorAll<HTMLButtonElement>('button[data-ix="mark"]')[1]?.click();
  // The page stays mounted: the problems are checked on a mounted page.
  return { runtime, wrapper, id };
}

describe('export item', () => {
  it('a clean item is downloaded as XML that reads back as the same item', async () => {
    const { runtime, id } = itemWithChoice();
    const got = captureDownload();
    // Without a title the export asks for one first and writes nothing yet.
    runtime.controller.exportItem();
    expect(runtime.store.getState().dialog).toEqual({ kind: 'exportTitle' });
    expect(got.names).toHaveLength(0);
    runtime.controller.exportItemTitled('Sums');
    expect(got.names).toEqual(['Sums.xml']);
    const text = await got.blobs[0]?.text();
    expect(text).toContain('<qti-assessment-item');
    expect(text).toContain('title="Sums"');
    const current = runtime.controller.page.currentItem(id);
    expect(current && serializeItem(parseItem(text ?? ''))).toBe(current && serializeItem(current));
  });

  it('an item with an error is not downloaded; the dialog lists it as made by the author', () => {
    const { runtime, wrapper, id } = itemWithChoice();
    // A rule error: a feedback block that shows an outcome that is not declared elsewhere is
    // fine, so use a duplicate identifier of two outcomes (XSD / rule error either way).
    runtime.controller.page.editItem(
      id,
      (item) => {
        const outcome = item.root.children.find(
          (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-outcome-declaration',
        );
        return outcome
          ? { ...item, root: { ...item.root, children: [...item.root.children, outcome] } }
          : null;
      },
      'test-duplicate',
    );
    const got = captureDownload();
    runtime.controller.exportItem();
    expect(got.names).toHaveLength(0);
    expect(runtime.store.getState().dialog).toEqual({ kind: 'exportBlocked' });
    render(<Dialogs />, { wrapper });
    const list = document.querySelector('[data-export-errors]');
    expect(list?.querySelectorAll('li').length).toBeGreaterThan(0);
    expect(list?.querySelector('[data-export-group="fresh"]')).not.toBeNull();
    expect(list?.querySelector('[data-export-group="inherited"]')).toBeNull();
  });

  it('an error that was there when the item arrived is listed as inherited, not as new', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem();
    const base = parseItem(`<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="i1" title="T" time-dependent="false" xml:lang="en">
<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration>
<qti-item-body><p>x</p></qti-item-body></qti-assessment-item>`);
    const same = base.root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-outcome-declaration',
    );
    const item = same
      ? { ...base, root: { ...base.root, children: [...base.root.children, same] } }
      : base;
    runtime.controller.page.register(id, item, null, null);
    runtime.controller.page.mount(id, document.body.appendChild(document.createElement('div')));
    const got = captureDownload();
    runtime.controller.exportItem();
    expect(got.names).toHaveLength(0);
    const { fresh, inherited } = runtime.controller.exportErrors();
    expect(fresh).toHaveLength(0);
    expect(inherited.length).toBeGreaterThan(0);
    render(<Dialogs />, { wrapper });
    expect(document.querySelector('[data-export-group="inherited"]')).not.toBeNull();
    expect(document.querySelector('[data-export-group="fresh"]')).toBeNull();
  });

  it('a check that was still waiting does not empty the list of an export that is blocked', () => {
    vi.useFakeTimers();
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.append(host);
    runtime.controller.page.mount(id, host);
    // No answer is marked correct: match_correct has nothing to compare with. The check still waits.
    runtime.controller.exportItem();
    render(<Dialogs />, { wrapper });
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(document.querySelector('[data-export-errors] li')?.textContent).toMatch(
      /correct answer/,
    );
    vi.useRealTimers();
  });
  it('work not done yet stops the export and is called "To do" in the dialog (ADR 0013)', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem({ withChoice: true });
    const host = document.createElement('div');
    document.body.append(host);
    runtime.controller.page.mount(id, host);
    const got = captureDownload();
    runtime.controller.exportItem();
    expect(got.names).toHaveLength(0);
    render(<Dialogs />, { wrapper });
    expect(document.querySelector('[data-export-intro]')?.getAttribute('data-export-intro')).toBe(
      'todo',
    );
    const lines = [...document.querySelectorAll('[data-export-errors] li')];
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line.textContent).toMatch(/^To do: /);
    // The place stands apart from the message, not glued to it (walkthrough import 2026-12-23).
    expect(lines.map((line) => line.textContent)).toContain(
      'To do: Give the correct answer. — In the question',
    );
  });

  it('a to-do that QTI does not call an error stops the export of a loose item too', () => {
    const { runtime, wrapper } = createTestRuntime();
    const id = runtime.controller.newItem({ insert: 'insert.shortAnswer' });
    const host = document.createElement('div');
    document.body.append(host);
    runtime.controller.page.mount(id, host);
    const got = captureDownload();
    runtime.controller.exportItem();
    expect(got.names).toHaveLength(0);
    render(<Dialogs />, { wrapper });
    const lines = [...document.querySelectorAll('[data-export-errors] li')];
    expect(lines.map((line) => line.textContent).join(' ')).toContain('Give the correct answer.');
    expect(document.querySelector('[data-export-intro]')?.getAttribute('data-export-intro')).toBe(
      'todo',
    );
  });
});
