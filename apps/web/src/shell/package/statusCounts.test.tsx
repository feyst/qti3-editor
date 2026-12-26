// @vitest-environment jsdom
// The status bar of the packing list counts what "Not right yet" lists (ADR 0051; doorloop L2).
import { cp, parseItem } from '@qti3-editor/qti-model';
import { createPackageData, zipPackage } from '@qti3-editor/platform';
import { cleanup, render, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestRuntime } from '../testing';
import { StatusBarView } from '../StatusBarView';
import { activeDoc } from '../store';
import { attentionOf } from './attention';
import { indexPackage } from './lines';
import { usePackageProblemCounts } from './problemCounts';

afterEach(cleanup);

/** A package whose questions have something to report, opened on its packing list. */
async function openWithReports() {
  const t = createTestRuntime();
  const item = (id: string) =>
    `<qti-assessment-item xmlns="http://www.imsglobal.org/xsd/imsqtiasi_v3p0" identifier="${id}" title="${id}" adaptive="false" time-dependent="false"><qti-item-body><p><img src="gone.png" alt="x"/></p></qti-item-body></qti-assessment-item>`;
  const pkg = cp.createPackage({ identifier: 'p' });
  for (const id of ['q1', 'q2']) cp.addItem(pkg, parseItem(item(id)), { path: `${id}.xml` });
  const data = createPackageData(cp.toPackageData(pkg).data.files);
  t.controller.disk.set('/Documents/p.zip', zipPackage(data));
  t.controller.nextPick('/Documents/p.zip');
  await t.runtime.controller.openPackage('file');
  const doc = activeDoc(t.runtime.store.getState());
  if (doc?.view !== 'package') throw new Error('no packing list');
  const opened = cp.openPackageData(data).opened?.package;
  if (!opened) throw new Error('not a package');
  return { ...t, doc, list: attentionOf(opened, indexPackage(opened)) };
}

describe('[cp-3.0.1] the status bar of the packing list', () => {
  it('[ADR 0051] says it has not counted yet instead of "no problems", then counts the list', async () => {
    const { doc, list, wrapper } = await openWithReports();
    expect(list.flat.length).toBeGreaterThan(0);
    const { result } = renderHook(() => usePackageProblemCounts(doc), { wrapper });
    expect(result.current?.pending).toBe(true);
    await waitFor(
      () => {
        expect(result.current).toMatchObject({
          pending: false,
          errors: list.errors,
          warnings: list.warnings,
          notes: list.notes,
        });
      },
      { timeout: 20_000 },
    );
  }, 30_000);

  it('[ADR 0051] never shows "No problems" above a list with reports', async () => {
    const { wrapper } = await openWithReports();
    render(<StatusBarView />, { wrapper });
    expect(document.body.textContent).not.toContain('No problems');
    await waitFor(
      () => {
        expect(document.body.textContent).toMatch(/\d (error|warning)/);
      },
      { timeout: 20_000 },
    );
  }, 30_000);

  it('[ADR 0051] the panel opened next takes over the count of the status bar', async () => {
    const { doc, list, wrapper } = await openWithReports();
    const bar = renderHook(() => usePackageProblemCounts(doc), { wrapper });
    await waitFor(
      () => {
        expect(bar.result.current?.pending).toBe(false);
      },
      { timeout: 20_000 },
    );
    const panel = renderHook(() => usePackageProblemCounts(doc), { wrapper });
    expect(panel.result.current).toMatchObject({ pending: false, warnings: list.warnings });
  }, 30_000);

  it('[ADR 0051] Check on the packing list announces the numbers of the list', async () => {
    const { runtime, list } = await openWithReports();
    expect(list.errors + list.warnings + list.notes).toBeGreaterThan(0);
    runtime.controller.check();
    const said = runtime.store.getState().announcement.text;
    expect(said).not.toContain('no problems');
    if (list.errors > 0) expect(said).toContain(`${String(list.errors)} error`);
    if (list.warnings > 0) expect(said).toContain(`${String(list.warnings)} warning`);
  }, 30_000);
});
