import { createItem, type ItemDocument } from '@qti3-editor/qti-model';
import { history, undo } from '@tiptap/pm/history';
import { EditorState } from '@tiptap/pm/state';
import { EditorView } from '@tiptap/pm/view';
import { schema } from '../../src/page/schema';
import type { CommandEnv } from '../../src/view/commands';
import { initialDoc } from '../../src/view/itemBridge';
import { createPastePlugin } from '../../src/view/pastePlugin';
import type { PageEditorCallbacks, PasteReportState } from '../../src/view/types';

export interface Harness {
  view: EditorView;
  item: ItemDocument;
  env: CommandEnv;
  announced: string[];
  statuses: string[];
  reports: (PasteReportState | null)[];
  dialogs: unknown[];
  paste: ReturnType<typeof createPastePlugin>;
  undo(): void;
}

/** A headless editor view (jsdom) with history and the paste plugin, texts are the keys. */
export function harness(
  item: ItemDocument = createItem({ identifier: 'i', title: 't', lang: 'en' }),
): Harness {
  const announced: string[] = [];
  const statuses: string[] = [];
  const reports: (PasteReportState | null)[] = [];
  const dialogs: unknown[] = [];
  const callbacks: PageEditorCallbacks = {
    announce: (t) => announced.push(t),
    status: (t) => statuses.push(t),
    onChange: () => undefined,
    onSelection: () => undefined,
    onPasteReport: (r) => reports.push(r),
    requestDialog: (d) => dialogs.push(d),
    requestBlockMenu: () => undefined,
    requestLeave: () => undefined,
  };
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? `${key} ${JSON.stringify(params)}` : key;
  const env: CommandEnv = { t, callbacks };
  const paste = createPastePlugin({ t, callbacks, itemLanguage: 'en' });
  const doc = initialDoc(item);
  const view = new EditorView(document.createElement('div'), {
    state: EditorState.create({ schema, doc, plugins: [history(), paste.plugin] }),
  });
  return {
    view,
    item,
    env,
    announced,
    statuses,
    reports,
    dialogs,
    paste,
    undo: () => {
      undo(view.state, view.dispatch);
    },
  };
}
