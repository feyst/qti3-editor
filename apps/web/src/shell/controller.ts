import {
  createPackageData,
  PlatformError,
  textFile,
  type OpenedPackage,
  type PackageData,
  type PackageFormat,
  type Platform,
  type RecoverySummary,
  type SaveOutcome,
  type StorageDocument,
} from '@qti3-editor/platform';
import type { CommandSearchHandle, MenuBarHandle, ShellServices } from '@qti3-editor/ui';
import type { RefObject } from 'react';
import type { ShellEnvironment } from './env';
import { controlEl, docPanel, fieldEl, focusField, focusSoon } from './focus';
import { i18n } from '../i18n';
import { flags } from './flags';
import { computeProblems, countBySeverity, type Problem } from './problems';
import {
  activeDoc,
  nextAnswerId,
  serializeDoc,
  START_ID,
  type Doc,
  type PackageItemSummary,
  type PropsTab,
  type ShellStore,
  type View,
} from './store';

export interface ControllerDeps {
  store: ShellStore;
  platform: Platform;
  env: ShellEnvironment;
  services: ShellServices;
  menubar: RefObject<MenuBarHandle | null>;
  searchBox: RefObject<CommandSearchHandle | null>;
  now?: () => number;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const formatTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
export const downloadName = (name: string, date: Date) =>
  `${name} ${String(date.getFullYear())}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}${pad(date.getMinutes())}.zip`;

/** Items of an opened package, from the paths of its files (until qti-model parses the manifest). */
export function summarisePackage(opened: OpenedPackage): PackageItemSummary[] {
  const items: PackageItemSummary[] = [];
  for (const file of opened.data.files) {
    const match = /^(?:items\/)?(?:(.*)\/)?([^/]+)\.xml$/.exec(file.path);
    if (!match || match[2] === 'imsmanifest') continue;
    const words = (match[2] ?? '').replaceAll(/[-_]+/g, ' ');
    items.push({
      id: file.path,
      title: words.charAt(0).toUpperCase() + words.slice(1),
      folder: match[1] ?? '',
      draft: false,
    });
  }
  return items;
}

const ITEM_FILE = 'qe-item.json';

export const FLAG_SKIP_DOWNLOAD_EXPLAIN = 'skipDownloadExplain';

/** Everything the shell can do. Commands, buttons and dialogs all go through here. */
export function createController(deps: ControllerDeps) {
  const { store, platform, env, services } = deps;
  const now = deps.now ?? Date.now;
  const state = () => store.getState();
  const doc = (): Doc | null => activeDoc(state());

  /** Says something through the app-wide status region (not on every key press). */
  function announce(text: string, delay = 0): void {
    const send = () => {
      state().set({ announcement: { text, n: state().announcement.n + 1 } });
    };
    if (delay > 0) window.setTimeout(send, delay);
    else send();
  }

  // ---- focus ----
  /** Cursor memory of the active document, else its first field, else the document region. */
  function focusDocument(): boolean {
    const current = doc();
    if (current) {
      if (services.cursor.restore(current.id)) return true;
      if (current.view === 'page') {
        const el = fieldEl('paragraph') ?? fieldEl('prompt');
        if (el) {
          el.focus();
          if (document.activeElement === el) return true;
        }
      }
    }
    return services.regions.enter('document');
  }

  function focusStartTile(): void {
    focusSoon(
      () => document.querySelector<HTMLElement>('[data-start-tile]'),
      () => services.regions.enter('document'),
    );
  }

  /** Focus after the view changed: where each view puts the focus (schil.md section 2). */
  function focusView(view: View, docId: string): void {
    const fallback = () => focusDocument();
    if (view === 'page') {
      focusSoon(() => {
        if (services.cursor.restore(docId)) return document.activeElement as HTMLElement;
        return fieldEl('paragraph');
      }, fallback);
    } else if (view === 'structure') {
      focusSoon(
        () =>
          docPanel()?.querySelector<HTMLElement>('[role="treeitem"][aria-selected="true"]') ??
          docPanel()?.querySelector<HTMLElement>('[role="treeitem"]') ??
          null,
        fallback,
      );
    } else if (view === 'xml') {
      focusSoon(() => docPanel()?.querySelector<HTMLElement>('[data-xml-view]') ?? null, fallback);
    } else {
      focusSoon(
        () =>
          docPanel()?.querySelector<HTMLElement>('[data-preview-choice]') ??
          docPanel()?.querySelector<HTMLElement>('[data-back-to-editing]') ??
          null,
        fallback,
      );
    }
  }

  // ---- documents ----
  const suggestedNameFor = (id: string) =>
    state()
      .docs.find((d) => d.id === id)
      ?.attrs.title.trim() || 'Untitled item';

  function newItem(opts: { withChoice?: boolean } = {}): string {
    const id = state().newItem(opts);
    attach(id, platform.storage.create(suggestedNameFor(id)));
    if (opts.withChoice) focusField('prompt', focusDocument);
    else focusField('paragraph', focusDocument);
    return id;
  }

  function insertChoice(): void {
    let current = doc();
    if (!current) {
      newItem({ withChoice: true });
      return;
    }
    const id = current.id;
    if (current.view !== 'page')
      state().update(id, (d) => {
        d.view = 'page';
      });
    current = doc();
    if (current && !current.question) {
      state().update(
        id,
        (d) => {
          d.question = {
            prompt: '',
            answers: [
              { id: 'A', text: '' },
              { id: 'B', text: '' },
              { id: 'C', text: '' },
            ],
            correctId: null,
            maxChoices: 1,
            minChoices: 0,
            shuffle: false,
          };
          d.selection = { kind: 'question' };
        },
        `insert-choice-${String(now())}`,
      );
    }
    focusField('prompt', focusDocument);
  }

  function addAnswer(): void {
    const current = doc();
    if (!current?.question) return;
    const newId = nextAnswerId(current.question);
    state().update(
      current.id,
      (d) => {
        d.question?.answers.push({ id: newId, text: '' });
        d.selection = { kind: 'answer', id: newId };
      },
      `add-answer-${newId}`,
    );
    focusField(`answer-${newId}`, focusDocument);
  }

  function markCorrect(answerId: string): void {
    const current = doc();
    if (!current?.question) return;
    state().update(
      current.id,
      (d) => {
        if (d.question) d.question.correctId = d.question.correctId === answerId ? null : answerId;
      },
      `mark-correct-${answerId}-${String(now())}`,
    );
  }

  function markCorrectAtCursor(): void {
    const current = doc();
    if (current?.selection.kind === 'answer') markCorrect(current.selection.id);
  }

  /** Non-drag way to reorder answers (schil.md section 13). */
  function moveAnswer(direction: -1 | 1): void {
    const current = doc();
    const q = current?.question;
    if (!current || !q || current.selection.kind !== 'answer') return;
    const id = current.selection.id;
    const from = q.answers.findIndex((a) => a.id === id);
    const to = from + direction;
    if (from < 0 || to < 0 || to >= q.answers.length) return;
    state().update(
      current.id,
      (d) => {
        const list = d.question?.answers;
        if (list) list.splice(to, 0, ...list.splice(from, 1));
      },
      `move-answer-${id}-${String(now())}`,
    );
    focusField(`answer-${id}`, focusDocument);
    announce(i18n.t('announce.moved', { letter: id, n: to + 1, total: q.answers.length }));
  }

  function setInterfaceScale(scale: number): void {
    const clamped = Math.min(2, Math.max(1, Math.round(scale * 100) / 100));
    state().set({ interfaceScale: clamped });
    flags.setNumber('interfaceScale', clamped);
  }

  function setView(view: View): void {
    const current = doc();
    if (!current) return;
    state().update(current.id, (d) => {
      d.view = view;
      if (view === 'preview') d.preview = { answerId: null, submitted: false };
    });
    focusView(view, current.id);
  }

  function backToEditing(): void {
    const current = doc();
    if (current?.view === 'preview') setView('page');
  }

  function activate(id: string): void {
    state().activate(id);
    if (id === START_ID) focusStartTile();
    else
      focusSoon(
        () => (services.cursor.restore(id) ? (document.activeElement as HTMLElement) : null),
        focusDocument,
      );
  }

  // ---- storage documents (one per tab, or the package's, shared by its items) ----
  const storages = new Map<string, StorageDocument>();
  const seenEdits = new Map<string, number>();
  const unsubscribers = new Map<string, () => void>();
  let pkgData: PackageData | null = null;

  const dataOf = (docId: string): PackageData => {
    const d = state().docs.find((x) => x.id === docId);
    const own = d ? [textFile(ITEM_FILE, serializeDoc(d))] : [];
    // Until qti-model serialises QTI, the item travels as a private JSON file next to the package files.
    return createPackageData([...(pkgData?.files ?? []), ...own]);
  };

  function attach(docId: string, storage: StorageDocument): void {
    storages.set(docId, storage);
    seenEdits.set(docId, state().docs.find((d) => d.id === docId)?.edits ?? 0);
    const push = () => {
      state().setStatus(docId, storage.status, storage.changesSinceSave);
    };
    unsubscribers.get(docId)?.();
    unsubscribers.set(docId, storage.subscribe(push));
    storage.setSnapshotSource(() => ({ data: dataOf(docId) }));
    push();
  }

  // Every new undo step of a document is one `recordChange` on its storage document.
  store.subscribe((s) => {
    for (const d of s.docs) {
      const seen = seenEdits.get(d.id);
      if (seen === undefined || d.edits === seen) continue;
      seenEdits.set(d.id, d.edits);
      for (let n = seen; n < d.edits; n += 1) storages.get(d.id)?.recordChange();
    }
  });

  const platformErrorMessage = (error: unknown) =>
    error instanceof PlatformError ? error.message : String(error);

  async function openPackage(mode: 'file' | 'folder'): Promise<void> {
    try {
      const opened = await (mode === 'folder'
        ? platform.storage.openFolder()
        : platform.storage.openPackage());
      if (!opened) {
        focusDocument();
        return;
      }
      showPackage(opened);
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
      focusDocument();
    }
  }

  let pkgStorage: StorageDocument | null = null;
  function showPackage(opened: OpenedPackage): void {
    pkgStorage = opened.document;
    pkgData = opened.data;
    state().setPackage({
      name: opened.document.name,
      where: opened.document.location ?? '',
      items: summarisePackage(opened),
    });
    focusSoon(
      () => document.querySelector<HTMLElement>('[data-region="package"] [role="treeitem"]'),
      focusDocument,
    );
  }

  function openItem(item: PackageItemSummary): void {
    const existed = state().docs.some((d) => d.id === item.id);
    state().openSummary(item);
    if (!existed && pkgStorage) attach(item.id, pkgStorage);
    focusField('paragraph', focusDocument);
  }

  async function openRecovered(entry: RecoverySummary): Promise<void> {
    try {
      const restored = await platform.storage.restore(entry.id);
      state().setRecovered(state().recovered.filter((e) => e.id !== entry.id));
      if (!restored) return;
      const file = restored.data.files.find((f) => f.path === ITEM_FILE);
      if (!file) {
        showPackage(restored);
        return;
      }
      const id = state().openFromSnapshot(new TextDecoder().decode(file.bytes));
      if (id) {
        attach(id, restored.document);
        focusField('paragraph', focusDocument);
      }
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
      focusStartTile();
    }
  }

  async function discardRecovered(entry: RecoverySummary): Promise<void> {
    await platform.recovery.discard(entry.id);
    state().setRecovered(state().recovered.filter((e) => e.id !== entry.id));
    focusStartTile();
  }

  // ---- saving ----
  const suggestedName = (d: Doc) =>
    storages.get(d.id)?.name ?? (d.attrs.title.trim() || 'Untitled item');

  /** Handles what `save` and `saveAs` report. `needs-save-as` opens the Save package dialog. */
  function afterSave(outcome: SaveOutcome): boolean {
    if (outcome.kind === 'needs-save-as') {
      state().setDialog({ kind: 'save' });
      return false;
    }
    return outcome.kind === 'saved' || outcome.kind === 'downloaded';
  }

  async function runSave(docId: string): Promise<boolean> {
    const storage = storages.get(docId);
    if (!storage) return false;
    try {
      return afterSave(await storage.save(dataOf(docId)));
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
      return false;
    }
  }

  async function performSaveAs(
    docId: string,
    name: string,
    format: PackageFormat,
  ): Promise<boolean> {
    const storage = storages.get(docId);
    if (!storage) return false;
    try {
      const outcome = await storage.saveAs({ name, format }, dataOf(docId));
      return outcome.kind === 'saved' || outcome.kind === 'downloaded';
    } catch (error) {
      void platform.dialogs.message({
        title: 'QTI 3 Editor',
        message: platformErrorMessage(error),
        kind: 'error',
      });
      return false;
    }
  }

  async function save(): Promise<void> {
    const current = doc();
    if (!current) return;
    const status = storages.get(current.id)?.status;
    if (
      !env.canSaveInPlace &&
      status?.kind === 'kept-never' &&
      !flags.get(FLAG_SKIP_DOWNLOAD_EXPLAIN)
    ) {
      state().setDialog({ kind: 'download' });
      return;
    }
    if (await runSave(current.id)) focusDocument();
  }

  function saveAs(): void {
    if (doc() && env.canSaveInPlace) state().setDialog({ kind: 'save' });
  }

  function requestClose(docId: string): void {
    const target = state().docs.find((d) => d.id === docId);
    if (!target) return;
    if (target.changes > 0) {
      state().activate(docId);
      state().setDialog({ kind: 'closeConfirm', docId });
    } else void closeNow(docId);
  }

  async function closeNow(docId: string, opts: { keepRecovery?: boolean } = {}): Promise<void> {
    const storage = storages.get(docId);
    storages.delete(docId);
    unsubscribers.get(docId)?.();
    unsubscribers.delete(docId);
    seenEdits.delete(docId);
    services.cursor.forget(docId);
    state().closeDoc(docId);
    // Items of a package share its storage document, which stays open with the package.
    if (storage && storage !== pkgStorage)
      await storage.close(opts.keepRecovery ? { keepRecovery: true } : {});
    const remaining = doc();
    if (remaining)
      focusSoon(
        () =>
          services.cursor.restore(remaining.id) ? (document.activeElement as HTMLElement) : null,
        focusDocument,
      );
    else focusStartTile();
  }

  // ---- problems ----
  const problemsOf = (d: Doc | null): Problem[] => (d ? computeProblems(d) : []);

  function describeTarget(problem: Problem): void {
    const message = i18n.t(problem.messageKey);
    state().set({ problemDescription: message });
    // After focus moved: the target is described by the problem it resolves.
    window.setTimeout(() => {
      const target = document.activeElement;
      if (target instanceof HTMLElement && target !== document.body) {
        target.setAttribute('aria-describedby', 'qe-problem-description');
        target.addEventListener(
          'blur',
          () => {
            target.removeAttribute('aria-describedby');
          },
          { once: true },
        );
      }
    }, 120);
  }

  function goToProblem(problem: Problem): void {
    const current = doc();
    if (!current) return;
    describeTarget(problem);
    if (current.view !== 'page')
      state().update(current.id, (d) => {
        d.view = 'page';
      });
    const t = problem.target;
    if (t.kind === 'markCorrect') {
      focusSoon(
        () => docPanel()?.querySelector<HTMLElement>(`[data-mark-correct="${t.answerId}"]`) ?? null,
        focusDocument,
      );
    } else if (t.kind === 'field') {
      focusField(t.fieldId, focusDocument);
    } else {
      state().set({ propsTab: t.tab satisfies PropsTab });
      state().setPanel('properties', true);
      state().update(current.id, (d) => {
        d.selection = { kind: 'item' };
      });
      focusSoon(() => controlEl(t.controlId), focusDocument);
    }
  }

  function check(): void {
    const list = problemsOf(doc());
    state().setPanel('problems', true);
    const first = list[0];
    const current = doc();
    const { errors, warnings } = countBySeverity(list);
    announce(
      list.length === 0
        ? i18n.t('announce.checkNone')
        : i18n.t('announce.checkDone', {
            summary: [
              errors > 0 ? i18n.t('status.errors', { count: errors }) : '',
              warnings > 0 ? i18n.t('status.warnings', { count: warnings }) : '',
            ]
              .filter(Boolean)
              .join(', '),
          }),
    );
    if (current && first) {
      state().update(current.id, (d) => {
        d.problemCursor = 0;
      });
      goToProblem(first);
    } else {
      focusSoon(
        () => document.querySelector<HTMLElement>('[data-region="problems"]'),
        focusDocument,
      );
    }
  }

  function stepProblem(direction: 1 | -1): void {
    const current = doc();
    const list = problemsOf(current);
    if (!current || list.length === 0) return;
    state().setPanel('problems', true);
    const next = (((current.problemCursor + direction) % list.length) + list.length) % list.length;
    state().update(current.id, (d) => {
      d.problemCursor = next;
    });
    const target = list[next];
    if (target) {
      goToProblem(target);
      announce(
        i18n.t('announce.problem', {
          severity: i18n.t(`problems.severity.${target.severity}`),
          n: next + 1,
          total: list.length,
          message: i18n.t(target.messageKey),
        }),
        150,
      );
    }
  }

  function goToFirstOfSeverity(severity: 'error' | 'warning'): void {
    const first = problemsOf(doc()).find((p) => p.severity === severity);
    state().setPanel('problems', true);
    if (first) goToProblem(first);
  }

  function setPanel(name: 'package' | 'properties' | 'problems', open: boolean): void {
    state().setPanel(name, open);
    if (!open) focusDocument();
  }

  return {
    focusDocument,
    focusStartTile,
    focusView,
    newItem,
    insertChoice,
    addAnswer,
    markCorrect,
    markCorrectAtCursor,
    moveAnswer,
    setInterfaceScale,
    announce,
    setView,
    backToEditing,
    activate,
    openPackage,
    openItem,
    openRecovered,
    discardRecovered,
    runSave,
    performSaveAs,
    attach,
    showPackage,
    storages,
    save,
    saveAs,
    requestClose,
    closeNow,
    suggestedName,
    problemsOf,
    goToProblem,
    check,
    stepProblem,
    goToFirstOfSeverity,
    setPanel,
  };
}

export type ShellController = ReturnType<typeof createController>;
