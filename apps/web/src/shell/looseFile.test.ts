// @vitest-environment jsdom
// K3 of the QTI 2.x walkthrough: a loose file misses its picture "next to this file", there is no
// package it could be missing from (PKG-01, cp-3.0.1).
import { beforeAll, describe, expect, it } from 'vitest';
import { activeDoc } from './store';
import { createTestRuntime } from './testing';

beforeAll(() => {
  const rect = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
  Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect = () => rect;
  Element.prototype.scrollIntoView = () => undefined;
});

const ITEM = `<?xml version="1.0" encoding="UTF-8"?>
<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="loose" title="Loose" adaptive="false" time-dependent="false" xml:lang="en">
  <qti-item-body><p><img src="gone.png" alt="A cat"/></p></qti-item-body>
</qti-assessment-item>`;

describe('[cp-3.0.1] a loose file with a missing picture', () => {
  it('its note says the picture is not next to this file', async () => {
    const { runtime, controller } = createTestRuntime();
    controller.disk.set('/Documents/loose.xml', new TextEncoder().encode(ITEM));
    controller.nextPick('/Documents/loose.xml');
    await runtime.controller.openPackage('file');
    await expect.poll(() => runtime.store.getState().pkg?.items.length ?? 0).toBe(1);
    const [summary] = runtime.store.getState().pkg?.items ?? [];
    if (!summary) throw new Error('no item');
    runtime.controller.openItem(summary);
    const doc = () => activeDoc(runtime.store.getState());
    await expect.poll(() => doc()?.id).toBeDefined();
    const host = document.createElement('div');
    document.body.appendChild(host);
    runtime.controller.page.mount(doc()?.id ?? '', host);
    await expect
      .poll(
        () => doc()?.page.problems.find((p) => p.problem.ruleId === 'PKG-01')?.problem.messageKey,
      )
      .toBe('marginView.fileNotBeside');
  });
});
