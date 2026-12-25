import { middleEllipsis } from './StartView';
import { PackageFind } from './find/PackageFind';
import {
  IconButton,
  IconPlus,
  PanelHeader,
  TreeView,
  type TreeRow,
  type TreeViewHandle,
} from '@qti3-editor/ui';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useShell, useShellState } from './context';
import { focusSoon } from './focus';
import { PopupMenu, type PopupEntry } from './PopupMenu';
import { QUESTION_KINDS, groupOfQuestion, type QuestionKind } from './menus';
import {
  AddToTestDialog,
  DeleteDialog,
  RenameDialog,
  usePackageTreeActions,
} from './package/TreeActions';
import { canPasteIntoList, copyFromList, pasteIntoList } from './package/listClipboard';
import { isOwnFolder } from './package/treeFolders';
import { pk } from './package/texts';
import { isMediaPath, useMediaStore } from './media';
import { isPackageView, type PackageItemSummary } from './store';

/** The longest place of the package in the narrow panel, in characters (desktop walkthrough 2026-12-25, L8). */
const PANEL_PLACE_MAX = 34;

function highlight(text: string, filter: string): ReactNode {
  const f = filter.trim();
  if (!f) return text;
  const index = text.toLowerCase().indexOf(f.toLowerCase());
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + f.length)}</mark>
      {text.slice(index + f.length)}
    </>
  );
}

/** Left panel: package name, where it is kept, filter, and the tree (schil.md section 9). */
export function PackagePanel() {
  const { t } = useTranslation();
  const { controller, env } = useShell();
  const actions = usePackageTreeActions();
  const opened = useShellState((s) => s.pkg);
  const docs = useShellState((s) => s.docs);
  const activeId = useShellState((s) => s.activeId);
  // Before a package is opened or saved, the open items form the new, unsaved package.
  const pkg = useMemo(
    () =>
      (opened
        ? {
            ...opened,
            // A question open in a tab shows the name it has there, saved or not: its title, else
            // its first line of text (documentTitle.ts).
            items: opened.items.map((i) => {
              const open = docs.find(
                (d) => controller.pathOfDoc(d.id) === i.id && controller.inOpenPackage(d.id),
              );
              if (!open) return i;
              // A test in a tab shows the title it has there, saved or not (walkthrough 11).
              if (open.view === 'test')
                return (i.kind ?? 'item') === 'test' && open.attrs.title.trim() !== ''
                  ? { ...i, title: open.attrs.title.trim() }
                  : i;
              return (i.kind ?? 'item') === 'item'
                ? { ...i, title: controller.itemNameOf(open.id) ?? open.attrs.title.trim() }
                : i;
            }),
          }
        : null) ??
      (docs.some((d) => !isPackageView(d.view))
        ? {
            name: t('package.untitled'),
            where: '',
            items: docs
              .filter((d) => !isPackageView(d.view))
              .map((d) => ({
                id: d.id,
                title:
                  (d.view === 'test' ? null : controller.itemNameOf(d.id)) ??
                  (d.attrs.title.trim() || t('doc.untitledItem')),
                folder: '',
                draft: false,
                kind: d.view === 'test' ? ('test' as const) : ('item' as const),
              })),
            unsaved: true,
          }
        : null),
    [opened, docs, t, controller],
  );
  // Media counts the files of the package and the pictures chosen since (user test #6, step 3).
  const chosen = useMediaStore((s) => s.chosen);
  const mediaCount = useMemo(
    () =>
      new Set([
        ...(opened ? controller.packageMedia() : []),
        ...docs.flatMap((d) => chosen[d.id] ?? []).filter(isMediaPath),
      ]).size,
    [opened, docs, chosen, controller],
  );
  const treeRef = useRef<TreeViewHandle>(null);
  const filterRef = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  // The menu of a file and its dialogs (ux-jury P2-5).
  const [menu, setMenu] = useState<{
    id: string;
    anchor: HTMLElement;
    at: { x: number; y: number } | null;
  } | null>(null);
  // New in this package: the kinds of question (toetsflow-walkthrough 13).
  const [newMenu, setNewMenu] = useState<HTMLElement | null>(null);
  const newRef = useRef<HTMLSpanElement>(null);
  const [dialog, setDialog] = useState<{
    kind: 'rename' | 'delete' | 'addToTest';
    id: string;
  } | null>(null);

  // The question in front, by its path in the package (a tab of another package does not count).
  const activePath =
    activeId !== '' && controller.inOpenPackage(activeId) ? controller.pathOfDoc(activeId) : null;
  const { rows, matches, total } = useMemo(() => {
    // A fixed order: by title, numbers by value and without regard for case; ties keep the file order.
    const byTitle = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const label = (i: PackageItemSummary) => i.title || t('doc.untitledItem');
    const all = [...(pkg?.items ?? [])].sort((a, b) => byTitle.compare(label(a), label(b)));
    const f = filter.trim().toLowerCase();
    const shown = f
      ? all.filter((i) => i.title.toLowerCase().includes(f) || i.folder.toLowerCase().includes(f))
      : all;
    const out: TreeRow[] = [];
    const groupCount = 5;
    // A folder that is plainly the home of one item is no grouping: a CAT package keeps every item in
    // a folder named after it. It folds into the item, which shows by its title. A folder the teacher
    // made stays, also with one document, as in a file explorer.
    const perFolder = new Map<string, number>();
    for (const i of all) perFolder.set(i.folder, (perFolder.get(i.folder) ?? 0) + 1);
    const ownFolder = (i: PackageItemSummary): boolean =>
      isOwnFolder(i, perFolder.get(i.folder) ?? 0);
    const folderOfRow = (i: PackageItemSummary): string => (ownFolder(i) ? '' : i.folder);
    const itemRow = (
      item: PackageItemSummary,
      level: number,
      parentId: string,
      of: number,
      at: number,
    ) => {
      out.push({
        id: `item:${item.id}`,
        ...(item.id === activePath ? { current: true } : {}),
        level,
        parentId,
        setSize: of,
        posInSet: at,
        content: (
          <>
            <span {...(ownFolder(item) ? { title: item.folder } : {})}>
              {highlight(item.title || t('doc.untitledItem'), f)}
            </span>
            {item.draft ? <span className="qe-treeitem-tag">{t('package.draft')}</span> : null}
          </>
        ),
      });
    };
    // Items, shared texts and tests each in their own group, by what the file is (ux P1-2); in a
    // group, documents without a folder first, then a folder per folder.
    const kinds = [
      ['items', 'item'],
      ['stimuli', 'stimulus'],
      ['tests', 'test'],
    ] as const;
    kinds.forEach(([g, kind], gi) => {
      const groupId = `group:${g}`;
      const inGroup = shown.filter((i) => (i.kind ?? 'item') === kind);
      const groupOpen = f !== '' || !collapsed.has(groupId);
      out.push({
        id: groupId,
        level: 1,
        expandable: inGroup.length > 0,
        expanded: groupOpen,
        setSize: groupCount,
        posInSet: gi + 1,
        content: (
          <>
            <span>{t(`package.${g}`)}</span>
            <span className="qe-treeitem-count">{inGroup.length}</span>
          </>
        ),
      });
      if (!groupOpen) return;
      const folders = [...new Set(inGroup.map(folderOfRow))].sort(byTitle.compare);
      folders.forEach((folder, fi) => {
        const inFolder = inGroup.filter((i) => folderOfRow(i) === folder);
        if (folder === '') {
          inFolder.forEach((item, ii) => {
            itemRow(item, 2, groupId, inFolder.length, ii + 1);
          });
          return;
        }
        const folderId = `folder:${g}:${folder}`;
        const open = f !== '' || !collapsed.has(folderId);
        out.push({
          id: folderId,
          level: 2,
          expandable: true,
          expanded: open,
          parentId: groupId,
          setSize: folders.length,
          posInSet: fi + 1,
          content: (
            <>
              <span>{highlight(folder, f)}</span>
              <span className="qe-treeitem-count">{inFolder.length}</span>
            </>
          ),
        });
        if (open)
          inFolder.forEach((item, ii) => {
            itemRow(item, 3, folderId, inFolder.length, ii + 1);
          });
      });
    });
    out.push({
      id: 'group:media',
      level: 1,
      setSize: groupCount,
      posInSet: 4,
      content: (
        <>
          <span>{t('package.media')}</span>
          <span className="qe-treeitem-count">{mediaCount}</span>
        </>
      ),
    });
    out.push({
      id: 'group:properties',
      level: 1,
      setSize: groupCount,
      posInSet: 5,
      content: <span>{t('package.properties')}</span>,
    });
    return { rows: out, matches: shown, total: all.length };
  }, [pkg, filter, collapsed, t, mediaCount, activePath]);

  const byId = useMemo(
    () => new Map<string, PackageItemSummary>((pkg?.items ?? []).map((i) => [`item:${i.id}`, i])),
    [pkg],
  );

  const saved = opened !== null;
  const itemOf = (rowId: string): PackageItemSummary | undefined => byId.get(rowId);
  const row = (id: string) => `item:${id}`;
  /** The row to put the focus on when `rowId` goes: the next file of its group, else the one before. */
  const neighbourOf = (rowId: string): string | null => {
    const at = rows.findIndex((r) => r.id === rowId);
    const level = rows[at]?.level;
    const near = [rows[at + 1], rows[at - 1]].find(
      (r) => r?.id.startsWith('item:') && r.level === level,
    );
    return near?.id ?? rows[at]?.parentId ?? null;
  };
  const focusRowSoon = (rowId: string | null): void => {
    if (rowId === null) return;
    focusSoon(
      () => document.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(rowId)}"]`),
      () => {
        treeRef.current?.focusFirst();
        return true;
      },
    );
  };
  const openMenu = (id: string, anchor: HTMLElement, at: { x: number; y: number } | null) => {
    if (byId.has(id)) setMenu({ id, anchor, at });
  };
  const tests = (pkg?.items ?? []).filter((i) => i.kind === 'test');
  const entriesFor = (item: PackageItemSummary): PopupEntry[] => {
    const canDuplicate = saved && (item.kind ?? 'item') === 'item';
    return [
      { id: 'open', label: pk('tree.open') },
      { id: 'rename', label: pk('tree.rename'), controlId: 'package.tree.rename' },
      {
        id: 'duplicate',
        label: pk('tree.duplicate'),
        controlId: 'package.tree.duplicate',
        ...(canDuplicate
          ? {}
          : { disabled: true, reason: pk(saved ? 'tree.onlyQuestions' : 'tree.saveFirst') }),
      },
      {
        id: 'copy',
        label: pk('menu.copy'),
        controlId: 'package.tree.copy',
        ...(canDuplicate
          ? {}
          : { disabled: true, reason: pk(saved ? 'tree.onlyQuestions' : 'tree.saveFirst') }),
      },
      {
        id: 'paste',
        label: pk('menu.paste'),
        controlId: 'package.tree.paste',
        ...(saved && canPasteIntoList()
          ? {}
          : { disabled: true, reason: pk(saved ? 'menu.nothingCopied' : 'tree.saveFirst') }),
      },
      ...(saved && (item.kind ?? 'item') === 'item' && tests.length > 0
        ? [
            {
              id: 'addToTest',
              label: pk('tree.addToTest'),
              controlId: 'package.tree.addToTest.menu',
            },
          ]
        : []),
      { id: 'delete', label: pk('tree.delete'), controlId: 'package.tree.delete' },
    ];
  };
  const closeMenu = (restore: boolean) => {
    const anchor = menu?.anchor;
    setMenu(null);
    if (restore) window.setTimeout(() => anchor?.focus(), 0);
  };
  const choose = (action: string) => {
    const item = menu ? itemOf(menu.id) : undefined;
    setMenu(null);
    if (!item) return;
    if (action === 'open') controller.openItem(item);
    else if (action === 'rename') setDialog({ kind: 'rename', id: menu?.id ?? '' });
    else if (action === 'addToTest') setDialog({ kind: 'addToTest', id: menu?.id ?? '' });
    else if (action === 'delete') setDialog({ kind: 'delete', id: menu?.id ?? '' });
    else if (action === 'copy') copyFromList(controller, [item.id]);
    else if (action === 'paste') {
      const made = pasteIntoList(controller, docs);
      if (made[0]) focusRowSoon(row(made[0]));
    } else if (action === 'duplicate') {
      const to = actions.duplicate(item.id, item.title || t('doc.untitledItem'));
      if (to) focusRowSoon(row(to));
    }
  };
  const dialogItem = dialog ? itemOf(dialog.id) : undefined;
  /** The file as the dialogs say it: by its title, or "Untitled item". */
  const named = dialogItem
    ? { ...dialogItem, title: dialogItem.title || t('doc.untitledItem') }
    : undefined;

  return (
    <>
      <PanelHeader
        title={pkg?.name ?? t('package.title')}
        actions={
          <span ref={newRef} className="qe-pkg-new">
            <IconButton
              label={t('package.newInPackage')}
              onPress={() => {
                // The same choice as Insert › Question (toetsflow-walkthrough 13).
                setNewMenu(newRef.current);
              }}
            >
              <IconPlus />
            </IconButton>
          </span>
        }
      />
      {pkg ? (
        <>
          <p
            className="qe-pkg-where"
            {...(env.canSaveInPlace && pkg.where !== '' ? { title: pkg.where } : {})}
          >
            {'unsaved' in pkg || (env.canSaveInPlace && pkg.where === '') ? (
              t('package.notSavedYet') // a new package (File › New package) has no place yet
            ) : env.canSaveInPlace ? (
              // Two packages with the same name differ by their folder: cut in the middle, name and drive stay.
              <>
                {/* A path reads from left to right in every language. */}
                <bdi dir="ltr" aria-hidden="true">
                  {middleEllipsis(pkg.where, PANEL_PLACE_MAX)}
                </bdi>
                <span className="qe-sr">{pkg.where}</span>
              </>
            ) : (
              t('package.where.browser')
            )}
          </p>
          <div className="qe-filter">
            <input
              ref={filterRef}
              type="search"
              className="qe-input"
              aria-label={t('package.filter')}
              placeholder={t('package.filterPlaceholder')}
              value={filter}
              data-control-id="shell.packageFilter"
              onChange={(e) => {
                setFilter(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && filter !== '') {
                  e.preventDefault();
                  setFilter('');
                } else if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const first = rows.find((r) => r.id.startsWith('item:')) ?? rows[0];
                  if (first) treeRef.current?.focusRow(first.id);
                }
              }}
            />
            <span className="qe-filter-count" aria-live="polite">
              <bdi>{t('package.count', { shown: matches.length, total })}</bdi>
            </span>
          </div>
          <div className="qe-side-body">
            {matches.length === 0 && filter !== '' ? (
              <p className="qe-empty">{t('package.noMatches')}</p>
            ) : null}
            <TreeView
              ref={treeRef}
              label={t('package.title')}
              rows={rows}
              onToggle={(id, expanded) => {
                setCollapsed((prev) => {
                  const next = new Set(prev);
                  if (expanded) next.delete(id);
                  else next.add(id);
                  return next;
                });
              }}
              onActivate={(id) => {
                const item = byId.get(id);
                if (item) controller.openItem(item);
              }}
              onMenu={openMenu}
              onDelete={(id) => {
                if (byId.has(id)) setDialog({ kind: 'delete', id });
              }}
              onType={(char) => {
                setFilter((f) => f + char);
                filterRef.current?.focus();
              }}
            />
          </div>
        </>
      ) : (
        <p className="qe-empty">{t('package.empty')}</p>
      )}
      <PackageFind />
      {newMenu ? (
        <PopupMenu
          label={t('package.newInPackage')}
          entries={QUESTION_KINDS.map((kind) => ({
            id: kind,
            label: t(`menu.insert.question.${kind}`),
            group: t(`menu.insert.question.group.${groupOfQuestion(kind)}`),
            hint: t(`menu.insert.question.hint.${kind}`),
            controlId: `package.new.${kind}`,
          }))}
          anchor={newMenu}
          at={null}
          onChoose={(kind) => {
            setNewMenu(null);
            controller.newQuestion(kind as QuestionKind);
          }}
          onClose={(restore) => {
            setNewMenu(null);
            if (restore) newMenu.querySelector<HTMLElement>('button')?.focus();
          }}
        />
      ) : null}
      {menu && itemOf(menu.id) ? (
        <PopupMenu
          label={pk('tree.menu', { name: itemOf(menu.id)?.title || t('doc.untitledItem') })}
          entries={entriesFor(itemOf(menu.id) as PackageItemSummary)}
          anchor={menu.anchor}
          at={menu.at}
          onChoose={choose}
          onClose={closeMenu}
        />
      ) : null}
      {dialog?.kind === 'rename' && dialogItem && named ? (
        <RenameDialog
          item={named}
          initial={dialogItem.title}
          onRename={(name) => {
            const open = docs.some(
              (d) =>
                controller.pathOfDoc(d.id) === dialogItem.id &&
                controller.inOpenPackage(d.id) &&
                d.view !== 'test',
            );
            const refusal = actions.rename(
              dialogItem.id,
              name,
              open || !saved
                ? (title) => {
                    controller.setAttrs(
                      docs.find(
                        (x) =>
                          controller.pathOfDoc(x.id) === dialogItem.id &&
                          controller.inOpenPackage(x.id),
                      )?.id ?? dialogItem.id,
                      { title },
                      'attr-title',
                    );
                  }
                : undefined,
            );
            if (!refusal) focusRowSoon(row(dialogItem.id));
            return refusal;
          }}
          onClose={() => {
            setDialog(null);
          }}
        />
      ) : null}
      {dialog?.kind === 'addToTest' && dialogItem && named ? (
        <AddToTestDialog
          item={named}
          tests={tests.map((x) => ({ ...x, title: x.title || t('doc.untitledItem') }))}
          sectionsOf={actions.sectionsOf}
          onAdd={(test, section) => {
            actions.addToTest(dialogItem.id, named.title, test.id, test.title, section);
          }}
          onClose={() => {
            setDialog(null);
            focusRowSoon(row(dialogItem.id));
          }}
        />
      ) : null}
      {dialog?.kind === 'delete' && dialogItem && named ? (
        <DeleteDialog
          item={named}
          users={saved ? actions.usersOf(dialogItem.id) : 0}
          onDelete={() => {
            const next = neighbourOf(row(dialogItem.id));
            if (saved) {
              if (actions.remove(dialogItem.id, named.title)) focusRowSoon(next);
            } else {
              // The author just confirmed the delete: no second "Save changes?" for what goes.
              void controller.closeNow(dialogItem.id);
              focusRowSoon(next);
            }
          }}
          onClose={(done) => {
            setDialog(null);
            if (!done) focusRowSoon(row(dialogItem.id));
          }}
        />
      ) : null}
    </>
  );
}
