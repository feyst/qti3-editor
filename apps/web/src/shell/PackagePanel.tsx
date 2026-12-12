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
import { useMediaStore } from './media';
import type { PackageItemSummary } from './store';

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
  const opened = useShellState((s) => s.pkg);
  const docs = useShellState((s) => s.docs);
  // Before a package is opened or saved, the open items form the new, unsaved package.
  const pkg = useMemo(
    () =>
      opened ??
      (docs.length > 0
        ? {
            name: t('package.untitled'),
            where: '',
            items: docs.map((d) => ({
              id: d.id,
              title: d.attrs.title.trim() || t('doc.untitledItem'),
              folder: '',
              draft: false,
              kind: d.view === 'test' ? ('test' as const) : ('item' as const),
            })),
            unsaved: true,
          }
        : null),
    [opened, docs, t],
  );
  // Media counts the files of the package and the pictures chosen since (user test #6, step 3).
  const chosen = useMediaStore((s) => s.chosen);
  const mediaCount = useMemo(
    () =>
      new Set([
        ...(opened ? controller.packageMedia() : []),
        ...docs.flatMap((d) => chosen[d.id] ?? []),
      ]).size,
    [opened, docs, chosen, controller],
  );
  const treeRef = useRef<TreeViewHandle>(null);
  const filterRef = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  const { rows, matches, total } = useMemo(() => {
    const all = pkg?.items ?? [];
    const f = filter.trim().toLowerCase();
    const shown = f
      ? all.filter((i) => i.title.toLowerCase().includes(f) || i.folder.toLowerCase().includes(f))
      : all;
    const out: TreeRow[] = [];
    const groupCount = 5;
    const itemRow = (
      item: PackageItemSummary,
      level: number,
      parentId: string,
      of: number,
      at: number,
    ) => {
      out.push({
        id: `item:${item.id}`,
        level,
        parentId,
        setSize: of,
        posInSet: at,
        content: (
          <>
            <span>{highlight(item.title || t('doc.untitledItem'), f)}</span>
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
      const folders = [...new Set(inGroup.map((i) => i.folder))];
      folders.forEach((folder, fi) => {
        const inFolder = inGroup.filter((i) => i.folder === folder);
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
  }, [pkg, filter, collapsed, t, mediaCount]);

  const byId = useMemo(
    () => new Map<string, PackageItemSummary>((pkg?.items ?? []).map((i) => [`item:${i.id}`, i])),
    [pkg],
  );

  return (
    <>
      <PanelHeader
        title={pkg?.name ?? t('package.title')}
        actions={
          <IconButton
            label={t('package.newInPackage')}
            onPress={() => {
              controller.newItem();
            }}
          >
            <IconPlus />
          </IconButton>
        }
      />
      {pkg ? (
        <>
          <p className="qe-pkg-where">
            {'unsaved' in pkg
              ? t('package.notSavedYet')
              : env.canSaveInPlace
                ? pkg.where
                : t('package.where.browser')}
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
              {t('package.count', { shown: matches.length, total })}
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
    </>
  );
}
