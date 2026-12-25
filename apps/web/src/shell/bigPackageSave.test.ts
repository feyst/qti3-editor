// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/restrict-template-expressions -- numbers in generated test XML and messages */
import { cp, parseDocument } from '@qti3-editor/qti-model';
import { zipPackage } from '@qti3-editor/platform';
import { describe, expect, it } from 'vitest';
import { deliveryBlockers } from './package/exportDelivery';
import { createTestRuntime } from './testing';

const NS = 'xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0"';
const itemXml = (n: number): string =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<qti-assessment-item ${NS} identifier="q${n}" title="Question ${n}" adaptive="false" time-dependent="false" xml:lang="nl"><qti-response-declaration identifier="RESPONSE" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration><qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"><qti-default-value><qti-value>0</qti-value></qti-default-value></qti-outcome-declaration><qti-item-body><p>Question ${n} <img src="../media/m${n % 20}.png" alt="figure"/></p><qti-choice-interaction response-identifier="RESPONSE" max-choices="1"><qti-prompt>Pick one</qti-prompt><qti-simple-choice identifier="A">One</qti-simple-choice><qti-simple-choice identifier="B">Two</qti-simple-choice></qti-choice-interaction></qti-item-body><qti-response-processing template="https://purl.imsglobal.org/spec/qti/v3p0/rptemplates/match_correct"/></qti-assessment-item>`;
function noise(n: number, seed: number): Uint8Array {
  const out = new Uint8Array(n);
  let x = seed * 2654435761 + 1;
  for (let i = 0; i < n; i++) {
    x = (x * 1664525 + 1013904223) >>> 0;
    out[i] = x >>> 24;
  }
  return out;
}
function bigZip(): Uint8Array {
  const pkg = cp.createPackage({ identifier: 'BIG' });
  for (let n = 0; n < 200; n++)
    cp.addItem(pkg, parseDocument(itemXml(n)) as never, { path: `items/q${n}.xml` });
  for (let m = 0; m < 20; m++) cp.addFile(pkg, `media/m${m}.png`, noise(200_000, m));
  cp.finalizePackage(pkg);
  return zipPackage(cp.toPackageData(pkg).data);
}
/** How much slower this machine is now than an idle one (at least 1), so a loaded machine does not fail the budgets. */
function loadFactor(): number {
  let best = Infinity;
  for (let round = 0; round < 3; round++) {
    const t = performance.now();
    let x = 0;
    for (let i = 0; i < 4e7; i++) x = (x + i * 7) % 1000003;
    if (x < 0) throw new Error('unreachable');
    best = Math.min(best, performance.now() - t);
  }
  return Math.max(1, best / 50);
}
const slow: string[] = [];
const time = async <T>(label: string, budget: number, f: () => T | Promise<T>): Promise<T> => {
  const s = performance.now();
  const r = await f();
  const ms = performance.now() - s;
  console.log(`MEASURE ${label}: ${ms.toFixed(0)} ms (budget ${budget.toFixed(0)})`);
  if (ms > budget) slow.push(`${label}: ${ms.toFixed(0)} ms > ${budget.toFixed(0)} ms`);
  return r;
};

// Layer 5 of 06-teststrategie (performance): a package of 200 questions and 20 pictures. Save, Save all (Ctrl+S with
// several tabs), the check before an export and the export answer within a second on an idle machine (measured
// in jsdom: 0.15 to 0.45 s; the app in Chromium 0.2 to 0.3 s, in WebKit 0.6 to 0.8 s);
// opening within 3 s (it was 28 s before "Open big packages fast").
describe('[impl§6.2] a package of 200 questions and 20 pictures', () => {
  it('opens, saves, checks and exports within the budgets', async () => {
    const load = loadFactor();
    const second = 1000 * load;
    const { runtime, controller } = createTestRuntime();
    controller.disk.set('/Documents/big.zip', bigZip());
    controller.nextPick('/Documents/big.zip');
    await time('open', 3 * second, () => runtime.controller.openPackage('file'));
    runtime.controller.openItem({ id: 'items/q5.xml', title: 'Q5', folder: '', draft: false });
    const host = document.createElement('div');
    document.body.appendChild(host);
    const { activeDoc } = await import('./store');
    const id = activeDoc(runtime.store.getState())?.id ?? '';
    const editor = runtime.controller.page.mount(id, host);
    if (!editor) throw new Error('no editor');
    editor.view.dispatch(editor.view.state.tr.insertText('x', editor.view.state.selection.from));
    await time('save (one edit)', second, () => runtime.controller.save());
    for (const n of [6, 7, 8, 9, 10]) {
      const item = `items/q${String(n)}.xml`;
      runtime.controller.openItem({ id: item, title: `Q${String(n)}`, folder: '', draft: false });
      const view = runtime.controller.page.mount(item, host)?.view;
      if (!view) throw new Error('no editor');
      view.dispatch(view.state.tr.insertText('x', view.state.selection.from));
    }
    const unsaved = () =>
      runtime.store.getState().docs.filter((d) => d.status.kind === 'dirty').length;
    expect(unsaved()).toBeGreaterThan(1);
    await time('save all (6 tabs)', second, () => runtime.controller.save());
    expect(unsaved()).toBe(0);
    const data = runtime.controller.deliveryData();
    if (!data) throw new Error('no package');
    await time('check before export', second, () => deliveryBlockers(data));
    await time('export', second, () => runtime.controller.exportDelivery());
    expect(slow).toEqual([]);
  }, 120_000);
});
