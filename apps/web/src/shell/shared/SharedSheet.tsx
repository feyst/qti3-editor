import { sharedText } from '@qti3-editor/editor';
import { cp } from '@qti3-editor/qti-model';
import { useMemo } from 'react';
import { i18n } from '../../i18n';
import { useShell, useShellState } from '../context';
import type { ShellController } from '../controller';
import { itemToXml, tryParseItem } from '../itemModel';
import { MaterialDialog } from './MaterialDialog';
import { MaterialsDialog } from './MaterialsDialog';
import { MissingDialog } from './MissingDialog';
import { UnsavedPackage } from './UnsavedPackage';
import { UseInDialog } from './UseInDialog';
import { SheetGrid, type SheetKey, type SheetPosition } from './SheetGrid';
import { sheetChangeKey, useSheetStore } from './state';
import { usePackageStore, type OpenDocChange } from '../package/state';
import { st, type SharedTextKey } from './texts';
import './shared.css';

type Column = sharedText.SheetColumn;

/** The header text of a column. */
/** The name of a question in the sheet: its title, else "Untitled item" (woordenlijst rule 4). */
export function rowName(row: { readonly title: string }): string {
  return row.title.trim() || i18n.t('doc.untitledItem');
}

export function columnName(c: Column): string {
  if (c.kind === 'stimulus') return c.missing ? st('col.missing', { path: c.path }) : c.title;
  return st(`col.${c.material}`);
}

/** What a material value reads as ("Scientific", "Metric"); the text itself for other material. */
export function valueName(column: sharedText.MaterialColumn, value: string): string {
  if (value === '') return st('value.none');
  return value
    .split(' + ')
    .map((v) => {
      const key = sharedText.materialLabelKey(column, v);
      return key ? st(`value.${key}` as SharedTextKey) : v;
    })
    .join(' + ');
}

/**
 * The open package with every question that is open in a tab as its page has it now (walkthrough
 * B1), and those questions by their path; null without a package, or when it cannot be read.
 */
export function packageNow(
  controller: ShellController,
): { pkg: cp.QtiPackage; open: ReadonlyMap<string, string> } | null {
  const data = controller.packageData();
  const pkg = data ? cp.openPackageData(data).opened?.package : undefined;
  if (!pkg) return null;
  const open = controller.openItemTabs();
  for (const [path, docId] of open) {
    const item = controller.page.currentItem(docId);
    if (item && pkg.files.has(path)) pkg.files.set(path, cp.textToBytes(itemToXml(item)));
  }
  return { pkg, open };
}

/** The open package as the sheet shows it: open questions as their tab has them (null without one). */
export function usePackage(): cp.QtiPackage | null {
  const { controller } = useShell();
  // Every edit of a tab (the sheet's own, a question's) and every change of the package.
  const edits = useShellState((s) => s.docs.map((d) => `${d.id}:${String(d.edits)}`).join(' '));
  const pkg = useShellState((s) => s.pkg);
  return useMemo(
    () => packageNow(controller)?.pkg ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [edits, pkg, controller],
  );
}

/**
 * Applies an edit of the sheet (see {@link applySheetEdit}). A question open in a tab takes the
 * edit too, as one step of that tab, the way Word changes a document that is open (walkthrough B1).
 */
export function useSheetEdit() {
  const { controller } = useShell();
  return (
    _items: readonly string[],
    run: (pkg: cp.QtiPackage) => sharedText.SheetEdit,
    key: string,
  ): readonly string[] | null => applySheetEdit(controller, run, key);
}

/**
 * Applies an edit to a fresh copy of the open package, with the open questions as their tab has
 * them. A question that is open in a tab gets its new version in that tab, as one undo step there;
 * the other files that changed go back into the package as one undo step of the sheet. Used by the
 * sheet and by File › New › Shared text (no React).
 */
export function applySheetEdit(
  controller: ShellController,
  run: (pkg: cp.QtiPackage) => sharedText.SheetEdit,
  key: string,
): readonly string[] | null {
  const data = controller.packageData();
  const now = packageNow(controller);
  if (!data || !now) return null;
  const { pkg, open } = now;
  const { changed } = run(pkg);
  if (!changed.length) {
    controller.announce(st('nothing'));
    return [];
  }
  // ADR 0062 §2d: the change of an open question is a step of its page, and the step of the sheet
  // knows it, so Ctrl+Z in the sheet takes it back there too.
  const docs: OpenDocChange[] = [];
  for (const path of changed) {
    const docId = open.get(path);
    const bytes = pkg.files.get(path);
    if (!docId || !bytes) continue;
    const make = controller.prepareOpenChange(docId, bytes, key);
    if (make) {
      docs.push(make());
      continue;
    }
    // A question whose page has no state yet (never shown) takes it as before (walkthrough B1),
    // outside the package step.
    const next = tryParseItem(cp.bytesToText(bytes));
    if (next) controller.page.replaceItem(docId, () => next, key);
  }
  const rest = changed.filter((path) => !open.has(path));
  if (!rest.length && !docs.length) return changed;
  const before = new Map<string, Uint8Array | null>();
  const after = new Map<string, Uint8Array | null>();
  // The manifest is not among the package's files: written as the model writes it.
  const manifest = rest.includes(sharedText.MANIFEST)
    ? cp
        .toPackageData(pkg, { finalize: false })
        .data.files.find((f) => f.path === sharedText.MANIFEST)?.bytes
    : undefined;
  for (const path of rest) {
    before.set(path, data.files.find((f) => f.path === path)?.bytes ?? null);
    after.set(
      path,
      path === sharedText.MANIFEST ? (manifest ?? null) : (pkg.files.get(path) ?? null),
    );
  }
  if (after.size > 0) controller.setPackageFiles(after, controller.sharedTabId(), key);
  const list = usePackageStore.getState();
  list.push({
    before,
    after,
    at: list.list.row,
    key,
    origin: 'sheet',
    sheetAt: useSheetStore.getState().sheet.active,
    ...(docs.length > 0 ? { docs } : {}),
  });
  return changed;
}

/**
 * The package sheet (ADR 0050, from variant D "The sharing sheet"): the questions of the package
 * as rows, the shared texts and the companion materials as columns, like a spreadsheet. Enter sets
 * a material for the selected questions, Delete clears it, Ctrl+D makes it the same as above.
 */
export function SharedSheet() {
  const { controller } = useShell();
  const pkg = usePackage();
  const sheetState = useSheetStore((s) => s.sheet);
  const edit = useSheetEdit();
  const sheet = useMemo(() => (pkg ? sharedText.readSheet(pkg) : null), [pkg]);
  const hasPkg = useShellState((s) => s.pkg !== null);

  if (!sheet) {
    if (!hasPkg)
      return (
        <UnsavedPackage
          heading={`${st('heading')} · ${st('unsaved.title')}`}
          intro={st('unsaved.intro')}
          data-shared-sheet
        />
      );
    return (
      <div className="qe-pkgsheet" data-shared-sheet>
        <p className="qe-to-note">{st('unreadable')}</p>
      </div>
    );
  }
  const { rows, columns } = sheet;
  const total = rows.length;

  const material = (col: number): sharedText.MaterialColumn | null => {
    const c = columns[col];
    return c?.kind === 'material' ? c.material : null;
  };
  const itemsOf = (rowIdx: readonly number[]) =>
    rowIdx.flatMap((i) => (rows[i] ? [rows[i].path] : []));

  const openUseIn = (column: Column, items: string[]) => {
    if (column.kind !== 'stimulus') return;
    if ((sheet.feet[column.key]?.filled ?? 0) >= total) {
      controller.announce(st('useIn.all', { title: column.title }));
      return;
    }
    useSheetStore.getState().patch({ dialog: { kind: 'useIn', path: column.path, items } });
  };
  const selectedRows = (): string[] => {
    const { active, anchor } = sheetState;
    const from = Math.min(anchor ?? active.row, active.row);
    const to = Math.max(anchor ?? active.row, active.row);
    return rows.slice(from, to + 1).map((r) => r.path);
  };
  const activeColumn = columns[sheetState.active.col];

  const onKey = (key: SheetKey, at: SheetPosition, selected: readonly number[]) => {
    const column = columns[at.col];
    if (!column) return;
    const m = material(at.col);
    const name = columnName(column);
    if (column.kind === 'stimulus') {
      if (key !== 'space' && key !== 'enter' && key !== 'delete') return;
      const items = itemsOf(selected);
      // Enter: the dialog of the column (repair a missing text, or use it in other questions).
      if (column.missing && key !== 'delete') {
        useSheetStore.getState().patch({ dialog: { kind: 'missing', path: column.path } });
        return;
      }
      if (key === 'enter') {
        openUseIn(column, items);
        return;
      }
      // The first selected row decides: linked → all off, else all on (Delete: all off).
      const top = rows[selected[0] ?? at.row];
      const on = key !== 'delete' && (top?.cells[column.key] ?? '') === '';
      let messages: readonly cp.PackageMessage[] = [];
      const changed = edit(
        items,
        (p) => {
          const result = sharedText.linkStimulus(p, items, column.path, on);
          messages = result.messages;
          return result;
        },
        sheetChangeKey(on ? 'link' : 'unlink'),
      );
      const done = changed?.filter((c) => c !== sharedText.MANIFEST).length ?? 0;
      if (done)
        controller.announce(st(on ? 'linked' : 'unlinked', { title: column.title, count: done }));
      else if (messages.length) controller.announce(st('linkRefused', { title: column.title }));
      return;
    }
    if (!m) return;
    const items = itemsOf(selected);
    if (key === 'enter' || key === 'space') {
      useSheetStore.getState().patch({ dialog: { kind: 'material', column: m, items } });
      return;
    }
    if (key === 'delete') {
      const changed = edit(
        items,
        (p) => sharedText.setMaterial(p, items, m, ''),
        sheetChangeKey('clear'),
      );
      if (changed?.length)
        controller.announce(st('cleared', { column: name, count: changed.length }));
      return;
    }
    // Ctrl+D: one row takes the row above; a selection takes its top row.
    const fromRow = selected.length > 1 ? selected[0] : at.row - 1;
    const from = fromRow === undefined ? undefined : rows[fromRow];
    if (!from) {
      controller.announce(st('noneAbove'));
      return;
    }
    const targets = selected.length > 1 ? items.slice(1) : items;
    const changed = edit(
      targets,
      (p) => sharedText.copyMaterial(p, from.path, targets, m),
      sheetChangeKey('same'),
    );
    if (changed?.length) controller.announce(st('same', { column: name, count: changed.length }));
  };

  return (
    <div className="qe-pkgsheet" data-shared-sheet>
      <h2 className="qe-to-h">{st('heading')}</h2>
      <p className="qe-to-note">{st('intro')}</p>
      {rows.length ? (
        <div className="qe-sheet-tools" role="group" aria-label={st('tools')}>
          <button
            type="button"
            className="qe-btn"
            data-sheet-tool="materials"
            onClick={() => {
              useSheetStore
                .getState()
                .patch({ dialog: { kind: 'materials', items: selectedRows() } });
            }}
          >
            {st('materials.open', { count: selectedRows().length })}
          </button>
          {activeColumn?.kind === 'stimulus' ? (
            <button
              type="button"
              className="qe-btn"
              data-sheet-tool={activeColumn.missing ? 'missing' : 'use-in'}
              onClick={() => {
                if (activeColumn.missing)
                  useSheetStore
                    .getState()
                    .patch({ dialog: { kind: 'missing', path: activeColumn.path } });
                else openUseIn(activeColumn, selectedRows());
              }}
            >
              {activeColumn.missing
                ? st('missing.open')
                : st('useIn.open', { title: activeColumn.title })}
            </button>
          ) : null}
        </div>
      ) : null}
      {rows.length === 0 ? (
        <p className="qe-to-note">{st('noItems')}</p>
      ) : (
        <div className="qe-sheet-scroll">
          <SheetGrid
            label={st('grid')}
            describedBy="qe-sheet-keys"
            rowHeaderTitle={st('question')}
            data="shared"
            columns={columns.map((c) => ({
              key: c.key,
              header: (
                <>
                  <span className="qe-sheet-colname">{columnName(c)}</span>
                  {c.kind === 'stimulus' && !c.missing ? (
                    <span className="qe-sheet-colkind">{st('col.stimulus')}</span>
                  ) : null}
                </>
              ),
              ...(c.kind === 'stimulus' && c.missing ? { className: 'qe-sheet-missing' } : {}),
            }))}
            rows={rows.map((r) => ({
              key: r.path,
              header: (
                <>
                  <span>{rowName(r)}</span> <code className="qe-to-id">{r.identifier}</code>
                </>
              ),
            }))}
            cell={(ri, ci) => {
              const r = rows[ri];
              const c = columns[ci];
              if (!r || !c) return { content: null };
              const value = r.cells[c.key] ?? '';
              const odd = sharedText.differs(sheet, r, c.key);
              const text =
                c.kind === 'stimulus'
                  ? st(value ? 'uses' : 'usesNot')
                  : valueName(c.material, value);
              return {
                content: (
                  <>
                    {c.kind === 'stimulus' ? (
                      <>
                        <span aria-hidden="true">{value ? '✓' : ''}</span>
                        <span className="qe-sr">{text}</span>
                      </>
                    ) : value ? (
                      <span>{text}</span>
                    ) : (
                      <>
                        <span className="qe-sheet-empty" aria-hidden="true">
                          —
                        </span>
                        <span className="qe-sr">{text}</span>
                      </>
                    )}
                    {odd ? <span className="qe-sheet-differs">{st('differs')}</span> : null}
                  </>
                ),
                ...(odd ? { className: 'qe-sheet-odd' } : {}),
              };
            }}
            foot={(ci) => {
              const c = columns[ci];
              const f = c ? sheet.feet[c.key] : undefined;
              if (!c || !f) return null;
              if (c.kind === 'stimulus') return st('foot.uses', { count: f.filled, total });
              if (!f.counts.length) return st('foot.none');
              return f.counts
                .map((x) =>
                  st('foot.count', { count: x.count, value: valueName(c.material, x.value) }),
                )
                .join(', ');
            }}
            active={sheetState.active}
            anchor={sheetState.anchor}
            onMove={(to, anchor) => {
              useSheetStore.getState().patch({ active: to, anchor });
            }}
            onKey={onKey}
          />
        </div>
      )}
      <p className="qe-to-keys" id="qe-sheet-keys">
        {st('keys')}
      </p>
      {sheetState.dialog?.kind === 'material' ? <MaterialDialog sheet={sheet} /> : null}
      {sheetState.dialog?.kind === 'materials' ? <MaterialsDialog sheet={sheet} /> : null}
      {sheetState.dialog?.kind === 'useIn' ? <UseInDialog sheet={sheet} /> : null}
      {sheetState.dialog?.kind === 'missing' && pkg ? (
        <MissingDialog sheet={sheet} pkg={pkg} />
      ) : null}
    </div>
  );
}
