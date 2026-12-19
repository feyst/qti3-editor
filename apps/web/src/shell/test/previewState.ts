import { focusSoon } from '../focus';
import { defaultTestPreview, useTestStore, type TestPreviewState } from './state';

/**
 * Preview of a test (ADR 0052 aanvulling 2026-12-19): the same gesture as for an item (Ctrl+F2,
 * F5 in the outline), Shift+F5 starts it again, the same key or Back to editing goes back. The
 * test tab keeps its view; the preview is a state of the test, so the outline, its selection and
 * the history stay as they were.
 */
export function isTestPreview(id: string): boolean {
  return (useTestStore.getState().docs[id]?.preview ?? null) !== null;
}

export function openTestPreview(id: string): void {
  const current = useTestStore.getState().docs[id];
  if (!current) return;
  // The settings stay as the author left them for this test; the preview starts again.
  const keep = current.preview ?? lastSettings.get(id) ?? defaultTestPreview();
  useTestStore.getState().patch(id, { preview: { ...keep, run: keep.run + 1, ran: 0 } });
  focusSoon(() =>
    document.querySelector<HTMLElement>('[data-test-preview] [data-back-to-editing]'),
  );
}

export function closeTestPreview(id: string): void {
  const current = useTestStore.getState().docs[id];
  if (!current?.preview) return;
  lastSettings.set(id, current.preview);
  useTestStore.getState().patch(id, { preview: null });
  const key = current.selected;
  focusSoon(() => document.querySelector<HTMLElement>(`[data-test-row="${CSS.escape(key)}"]`));
}

/** Start again (Shift+F5): the same settings, a new run. */
export function startTestPreviewAgain(id: string): void {
  const current = useTestStore.getState().docs[id]?.preview;
  if (!current) return;
  patchTestPreview(id, { run: current.run + 1, ran: 0 });
}

export function patchTestPreview(id: string, change: Partial<TestPreviewState>): void {
  const current = useTestStore.getState().docs[id]?.preview;
  if (!current) return;
  useTestStore.getState().patch(id, { preview: { ...current, ...change } });
}

const lastSettings = new Map<string, TestPreviewState>();

/**
 * *Show the rule* in the margin of the preview: back to editing, on the row of the rule in the
 * outline (its parents opened), as Print Preview goes back to the page.
 */
export function showRuleFromPreview(id: string, rowKey: string): void {
  const current = useTestStore.getState().docs[id];
  if (!current) return;
  useTestStore.getState().patch(id, {
    selected: rowKey,
    sheet: 'outline',
    show: 'all',
    collapsed: current.collapsed.filter((k) => !(rowKey === k || rowKey.startsWith(`${k}.`))),
  });
  closeTestPreview(id);
}
