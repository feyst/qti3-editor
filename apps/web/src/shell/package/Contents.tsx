import { inlineKey } from '@qti3-editor/ui';
import {
  IconChevronRight,
  IconError,
  IconPlus,
  IconWarning,
  PointMenu,
  type PointMenuItem,
} from '@qti3-editor/ui';
import type { cp } from '@qti3-editor/qti-model';
import { useEffect, useMemo, useRef, useState } from 'react';
import { focusSoon } from '../focus';
import { useShell, useShellState } from '../context';
import type { AttentionList } from './attention';
import type { PackageEdit } from './editApi';
import { LineCard } from './LineCard';
import { canPasteIntoList, copyFromList, pasteIntoList } from './listClipboard';
import { baseName, extOf, GROUPS, type GroupId, type Line, type PackageIndex } from './lines';
import { modelMessage, type usePackageActions } from './actions';
import { usePackageStore, type ShowFilter } from './state';
import { pk, type PackageTextKey } from './texts';
import { cp as model } from '@qti3-editor/qti-model';

type Actions = ReturnType<typeof usePackageActions>;

const PAGE = 60;
const FOLD_ABOVE = 40;

const GROUP_KEY: Readonly<Record<GroupId, PackageTextKey>> = {
  questions: 'group.questions',
  tests: 'group.tests',
  shared: 'group.shared',
  media: 'group.media',
  other: 'group.other',
};

const SHOWS: ReadonlyArray<{ id: ShowFilter; key: PackageTextKey }> = [
  { id: 'all', key: 'show.all' },
  { id: 'attention', key: 'show.attention' },
  { id: 'unused', key: 'show.unused' },
  { id: 'shared', key: 'show.shared' },
  { id: 'nogoal', key: 'show.nogoal' },
  { id: 'draft', key: 'show.draft' },
];

const nameList = (paths: readonly string[], index: PackageIndex, max: number): string => {
  const names = paths.map((p) => index.byPath.get(p)?.title ?? baseName(p));
  return names.length > max
    ? `${names.slice(0, max).join(', ')} ${pk('andMore', { count: names.length - max })}`
    : names.join(', ');
};

function useText(line: Line, index: PackageIndex): string {
  const tests = line.users.filter((u) => index.byPath.get(u)?.kind === 'test');
  if (line.kind === 'item') {
    const uses = line.uses.filter(
      (u) => index.byPath.has(u) && index.byPath.get(u)?.kind !== 'item',
    );
    return (
      (tests.length
        ? pk('use.inTests', { names: nameList(tests, index, 1) })
        : pk('use.inNoTest')) +
      (uses.length ? ` · ${pk('use.uses', { names: nameList(uses, index, 3) })}` : '')
    );
  }
  if (line.kind === 'test')
    return pk('use.questions', {
      count: line.uses.filter((u) => index.byPath.get(u)?.kind === 'item').length,
    });
  if (line.users.length) {
    const kinds = new Set(line.users.map((u) => index.byPath.get(u)?.kind));
    const one = kinds.size === 1 ? [...kinds][0] : undefined;
    return pk('use.usedBy', {
      count: line.users.length,
      kind: pk(one === 'item' ? 'doc.question' : one === 'test' ? 'doc.test' : 'doc.document', {
        count: line.users.length,
      }),
      names: nameList(line.users, index, 3),
    });
  }
  if (line.variantOf) return pk('use.variantOf', { file: baseName(line.variantOf.path) });
  if (line.kind === 'results') return pk('use.results');
  if (line.kind === 'labelfile') return pk('use.labelfile');
  return line.folder ? pk('use.folder', { folder: line.folder }) : '';
}

/** The state shown at the end of the line: a problem, a draft, "not used". Text always, never colour alone. */
function StateText({
  line,
  severity,
  added,
  id,
}: {
  line: Line;
  severity: 'error' | 'warning' | 'note' | undefined;
  added: boolean;
  id: string;
}) {
  if (severity === 'error' || severity === 'warning')
    return (
      <span className={`qe-pkg-state qe-pkg-${severity}`} id={id}>
        {severity === 'error' ? <IconError /> : <IconWarning />}
        {pk('state.attention')}
      </span>
    );
  const doc = line.kind === 'item' || line.kind === 'test' || line.kind === 'stimulus';
  const text = doc
    ? line.draft
      ? pk('state.draft')
      : line.kind === 'stimulus' && line.users.length === 0
        ? pk('state.notUsed')
        : ''
    : line.users.length
      ? ''
      : line.kind === 'results'
        ? pk('state.keptAsIs')
        : added
          ? pk('state.addedNow')
          : pk('state.notUsedYet');
  return (
    <span className="qe-pkg-state qe-pkg-idle" id={id}>
      {text}
    </span>
  );
}

function RenameField({ line, pkg, actions }: { line: Line; pkg: cp.QtiPackage; actions: Actions }) {
  const patch = usePackageStore((s) => s.patch);
  const ext = extOf(line.path) ? `.${line.name.slice(line.name.lastIndexOf('.') + 1)}` : '';
  const [stem, setStem] = useState(ext ? line.name.slice(0, -ext.length) : line.name);
  const [error, setError] = useState('');
  const full = `${stem}${ext}`;
  const check = useMemo(() => model.checkFileName(pkg, line.path, full), [pkg, line.path, full]);
  const refusal = check.messages.find((m) => m.severity === 'error');
  const warning = check.messages.find((m) => m.severity === 'warning');
  const note =
    error || (refusal ? modelMessage(refusal) : '') || (warning ? modelMessage(warning) : '');
  const id = `qe-rn-${line.path.replace(/[^A-Za-z0-9_-]/g, '_')}`;
  const done = () => {
    patch({ rename: null });
    focusSoon(() =>
      document.querySelector<HTMLElement>(
        `[data-line="${CSS.escape(usePackageStore.getState().list.row ?? line.path)}"]`,
      ),
    );
  };
  const commit = () => {
    if (refusal) {
      setError(modelMessage(refusal));
      return;
    }
    const message = actions.rename(line.path, full);
    if (message) setError(message);
    else done();
  };
  return (
    <span className="qe-pkg-rename">
      <label className="qe-sr" htmlFor={id}>
        {pk('rename.label', { file: line.name })}
      </label>
      <input
        id={id}
        className="qe-input"
        value={stem}
        autoComplete="off"
        spellCheck={false}
        data-autofocus
        data-control-id="package.file.name"
        aria-invalid={refusal || error ? true : undefined}
        aria-describedby={`${id}-ext ${id}-note`}
        ref={(el) => {
          if (el && document.activeElement !== el && !el.dataset['focused']) {
            el.dataset['focused'] = '1';
            el.focus();
            el.select();
          }
        }}
        onChange={(e) => {
          setStem(e.target.value);
          setError('');
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            done();
          }
        }}
      />
      <span id={`${id}-ext`} className="qe-pkg-ext">
        {ext}
      </span>
      <button type="button" className="qe-btn" data-action="rename-ok" onClick={commit}>
        {pk('rename.ok')}
      </button>
      <button type="button" className="qe-btn" data-action="rename-cancel" onClick={done}>
        {pk('card.cancel')}
      </button>
      <span
        id={`${id}-note`}
        className={refusal || error ? 'qe-pkg-err' : warning ? 'qe-pkg-warn' : 'qe-sr'}
        role="status"
        aria-live="polite"
      >
        {note}
        {warning && !refusal && check.suggestion ? (
          <>
            {' '}
            <button
              type="button"
              className="qe-pkg-link"
              data-action="rename-hyphen"
              onClick={() => {
                setStem(check.suggestion?.replace(/\.[^.]*$/, '') ?? stem);
                document.getElementById(id)?.focus(); // the button goes away: the focus goes back to the name
              }}
            >
              {pk('rename.useHyphen')}
            </button>
          </>
        ) : null}
      </span>
    </span>
  );
}

function LineRow({
  line,
  index,
  pkg,
  edit,
  actions,
  severity,
  current,
  tabCol,
}: {
  line: Line;
  index: PackageIndex;
  pkg: cp.QtiPackage;
  edit: PackageEdit;
  actions: Actions;
  severity: 'error' | 'warning' | 'note' | undefined;
  current: boolean;
  tabCol: 'name' | 'tick';
}) {
  const open = usePackageStore((s) => s.list.open[line.path] === true);
  const ticked = usePackageStore((s) => s.list.ticks[line.path] === true);
  const renaming = usePackageStore((s) => s.list.rename === line.path);
  const added = usePackageStore((s) => s.list.added[line.path] === true);
  const patch = usePackageStore((s) => s.patch);
  const id = line.path.replace(/[^A-Za-z0-9_-]/g, '_');
  const isQuestion = line.kind === 'item';
  const toggle = () => {
    const s = usePackageStore.getState().list;
    patch({ open: { ...s.open, [line.path]: !open }, row: line.path, col: 'name', picked: true });
  };
  return (
    <li
      className={`qe-pkg-line${current ? ' qe-pkg-cur' : ''}`}
      data-line-item={line.path}
      id={`qe-li-${id}`}
    >
      <div className="qe-pkg-lrow">
        {isQuestion ? (
          <input
            type="checkbox"
            className="qe-pkg-tick"
            data-tick={line.path}
            tabIndex={current && tabCol === 'tick' ? 0 : -1}
            aria-label={pk('line.tick', { title: line.title })}
            checked={ticked}
            onChange={(e) => {
              const s = usePackageStore.getState().list;
              const ticks = { ...s.ticks };
              if (e.target.checked) ticks[line.path] = true;
              else Reflect.deleteProperty(ticks, line.path);
              patch({ ticks, row: line.path, col: 'tick', anchor: null, picked: true });
            }}
          />
        ) : (
          <span />
        )}
        {renaming ? (
          <RenameField line={line} pkg={pkg} actions={actions} />
        ) : (
          <button
            type="button"
            className="qe-pkg-lname"
            id={`qe-ln-${id}`}
            data-line={line.path}
            aria-expanded={open}
            aria-controls={open ? `qe-card-${id}` : undefined}
            aria-describedby={`qe-lu-${id} qe-ls-${id}`}
            tabIndex={current && tabCol === 'name' ? 0 : -1}
            onClick={toggle}
            onFocus={() => {
              const s = usePackageStore.getState().list;
              if (s.row !== line.path)
                patch({ row: line.path, col: 'name', picked: s.picked || s.row !== null });
            }}
          >
            <IconChevronRight />
            <span>{line.title}</span>
          </button>
        )}
        <span className="qe-pkg-luse" id={`qe-lu-${id}`}>
          {useText(line, index)}
        </span>
        <StateText line={line} severity={severity} added={added} id={`qe-ls-${id}`} />
      </div>
      {open ? <LineCard line={line} pkg={pkg} index={index} edit={edit} actions={actions} /> : null}
    </li>
  );
}

function matches(
  line: Line,
  filter: string,
  show: ShowFilter,
  attn: ReadonlyMap<string, 'error' | 'warning' | 'note'>,
): boolean {
  const t = filter.trim().toLowerCase();
  if (t && !`${line.title} ${line.path}`.toLowerCase().includes(t)) return false;
  switch (show) {
    case 'attention': {
      const s = attn.get(line.path);
      return s === 'error' || s === 'warning';
    }
    case 'unused':
      return line.kind !== 'item' && line.kind !== 'test' && line.users.length === 0;
    case 'shared':
      return line.users.length > 1;
    case 'nogoal':
      return line.kind === 'item' && line.goals === 0;
    case 'draft':
      return line.draft;
    default:
      return true;
  }
}

/**
 * Contents (ADR 0051): one line per file in five groups, with who uses it and its state. A line opens
 * (Enter, →) to its actions and its label. Groups fold above 40 lines; *Find* and *Show…* narrow the
 * list; 60 lines at a time; ticks and Shift+arrows choose questions for *Label for these n…*.
 */
export function Contents({
  pkg,
  index,
  attention,
  edit,
  actions,
}: {
  pkg: cp.QtiPackage;
  index: PackageIndex;
  attention: AttentionList;
  edit: PackageEdit;
  actions: Actions;
}) {
  const { controller } = useShell();
  const filter = usePackageStore((s) => s.list.filter);
  const show = usePackageStore((s) => s.list.show);
  const fold = usePackageStore((s) => s.list.fold);
  const limit = usePackageStore((s) => s.list.limit);
  const row = usePackageStore((s) => s.list.row);
  const col = usePackageStore((s) => s.list.col);
  const ticks = usePackageStore((s) => s.list.ticks);
  const patch = usePackageStore((s) => s.patch);
  const root = useRef<HTMLDivElement>(null);

  const severityOf = useMemo(() => {
    const m = new Map<string, 'error' | 'warning' | 'note'>();
    const rank = { error: 0, warning: 1, note: 2 } as const;
    for (const g of attention.groups)
      for (const e of g.entries) {
        const path = e.path ?? g.path;
        if (path === null) continue;
        const had = m.get(path);
        if (!had || rank[e.severity] < rank[had]) m.set(path, e.severity);
      }
    return m;
  }, [attention]);

  const filtering = filter.trim() !== '' || show !== 'all';
  const byGroup = useMemo(
    () =>
      GROUPS.map((g) => {
        const all = index.lines.filter((l) => l.group === g);
        const shown = all.filter((l) => matches(l, filter, show, severityOf));
        return { g, all, shown };
      }),
    [index, filter, show, severityOf],
  );
  const isFolded = (g: GroupId, total: number): boolean =>
    fold[g] ?? (!filtering && total > FOLD_ABOVE);
  const visibleOf = (g: GroupId, shown: readonly Line[]): readonly Line[] =>
    filtering ? shown : shown.slice(0, limit[g] ?? PAGE);
  const visible = byGroup.flatMap(({ g, all, shown }) =>
    isFolded(g, all.length) ? [] : visibleOf(g, shown),
  );
  const active = row && visible.some((l) => l.path === row) ? row : (visible[0]?.path ?? null);
  const shownTotal = byGroup.reduce((n, x) => n + x.shown.length, 0);

  const focusLine = (path: string, c: 'name' | 'tick' = 'name') => {
    patch({ row: path, col: c, picked: true });
    focusSoon(() => {
      const li = root.current?.querySelector(`[data-line-item="${CSS.escape(path)}"]`);
      return li?.querySelector<HTMLElement>(c === 'tick' ? '[data-tick]' : '[data-line]') ?? null;
    });
  };

  const tickRange = (from: string, to: string) => {
    const a = visible.findIndex((l) => l.path === from);
    const b = visible.findIndex((l) => l.path === to);
    if (a < 0 || b < 0) return;
    const [lo, hi] = a < b ? [a, b] : [b, a];
    const next: Record<string, true> = {};
    for (const l of visible.slice(lo, hi + 1)) if (l.kind === 'item') next[l.path] = true;
    patch({ ticks: next });
    controller.announce(pk('ticked', { count: Object.keys(next).length }));
  };

  // After the list changed under the focus (a rename, a filter), the roving line must exist.
  useEffect(() => {
    if (row !== active && active !== null) patch({ row: active });
  }, [row, active, patch]);

  const docs = useShellState((st) => st.docs);
  const [menu, setMenu] = useState<{ path: string; x: number; y: number } | null>(null);
  const openMenuAt = (path: string, anchor: HTMLElement | null, at?: { x: number; y: number }) => {
    const box = anchor?.getBoundingClientRect();
    patch({ row: path, picked: true });
    setMenu({ path, x: at?.x ?? (box?.left ?? 0) + 24, y: at?.y ?? (box?.top ?? 0) + 16 });
  };
  const menuItems = (path: string): PointMenuItem[] => {
    const isItem = index.byPath.get(path)?.kind === 'item';
    const picked = ticks[path] === true ? Object.keys(ticks) : [path];
    return [
      {
        id: 'copy',
        label: pk('menu.copy'),
        shortcut: 'Ctrl+C',
        controlId: 'package.list.copy',
        ...(isItem ? {} : { disabled: true, reason: pk('menu.onlyQuestions') }),
        onAction: () => {
          copyFromList(controller, picked);
          // the line is looked up when the item is chosen, not while rendering
          // eslint-disable-next-line react-hooks/refs
          focusLine(path);
        },
      },
      {
        id: 'paste',
        label: pk('menu.paste'),
        shortcut: 'Ctrl+V',
        controlId: 'package.list.paste',
        ...(canPasteIntoList() ? {} : { disabled: true, reason: pk('menu.nothingCopied') }),
        onAction: () => {
          const made = pasteIntoList(controller, docs);
          focusLine(made[0] ?? path);
        },
      },
    ];
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const inRow = target.closest('[data-line-item]');
    if (!inRow) return;
    const onName = target.matches('[data-line]');
    const onTick = target.matches('[data-tick]');
    if (!onName && !onTick) return;
    const path = inRow.getAttribute('data-line-item') ?? '';
    const at = visible.findIndex((l) => l.path === path);
    const line = index.byPath.get(path);
    if (!line) return;
    const list = usePackageStore.getState().list;
    const move = (to: number) => {
      const next = visible[Math.max(0, Math.min(visible.length - 1, to))];
      if (!next) return;
      if (e.shiftKey) {
        const anchor = list.anchor ?? path;
        patch({ anchor });
        tickRange(anchor, next.path);
      } else patch({ anchor: null });
      focusLine(next.path, onTick && next.kind === 'item' ? 'tick' : 'name');
    };
    switch (inlineKey(e)) {
      case 'ArrowDown':
        e.preventDefault();
        move(at + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        move(at - 1);
        break;
      case 'Home':
        e.preventDefault();
        move(0);
        break;
      case 'End':
        e.preventDefault();
        move(visible.length - 1);
        break;
      case 'ArrowRight':
        if (onTick) {
          e.preventDefault();
          focusLine(path, 'name');
        } else if (list.open[path] !== true) {
          e.preventDefault();
          patch({ open: { ...list.open, [path]: true } });
        }
        break;
      case 'ArrowLeft':
        if (onName && list.open[path] === true) {
          e.preventDefault();
          patch({ open: { ...list.open, [path]: false } });
        } else if (onName && line.kind === 'item') {
          e.preventDefault();
          focusLine(path, 'tick');
        }
        break;
      case 'Enter':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          actions.openDoc(path);
        }
        break;
      case 'F2':
        e.preventDefault();
        patch({ rename: path });
        break;
      case 'Delete':
        if (!target.matches('input[type="text"]')) {
          e.preventDefault();
          if (line.users.some((u) => index.byPath.get(u)?.uses.includes(path))) {
            patch({ open: { ...list.open, [path]: true }, confirm: path });
            focusSoon(
              () =>
                root.current?.querySelector<HTMLElement>('[data-confirm] [data-autofocus]') ?? null,
            );
          } else {
            actions.remove(line);
            focusLine(visible[at + 1]?.path ?? visible[at - 1]?.path ?? path);
          }
        }
        break;
      case 'a':
      case 'A':
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          const next: Record<string, true> = {};
          for (const l of visible) if (l.kind === 'item') next[l.path] = true;
          patch({ ticks: next, anchor: null });
          controller.announce(pk('ticked', { count: Object.keys(next).length }));
        }
        break;
      case 'c':
      case 'C':
        if ((e.ctrlKey || e.metaKey) && !target.matches('input[type="text"]')) {
          e.preventDefault();
          copyFromList(controller);
        }
        break;
      case 'v':
      case 'V':
        if ((e.ctrlKey || e.metaKey) && !target.matches('input[type="text"]')) {
          e.preventDefault();
          const made = pasteIntoList(controller, docs);
          if (made[0]) focusLine(made[0]);
        }
        break;
      case 'ContextMenu':
        e.preventDefault();
        openMenuAt(path, inRow as HTMLElement);
        break;
      case 'F10':
        if (e.shiftKey) {
          e.preventDefault();
          openMenuAt(path, inRow as HTMLElement);
        }
        break;
      case ' ':
        if (onName && line.kind === 'item' && e.shiftKey) {
          e.preventDefault();
          const next = { ...list.ticks };
          if (next[path]) Reflect.deleteProperty(next, path);
          else next[path] = true;
          patch({ ticks: next });
        }
        break;
      default:
        break;
    }
  };

  const tickedCount = Object.keys(ticks).length;
  const counts = byGroup.filter((x) => x.all.length > 0);

  return (
    <section data-contents aria-labelledby="qe-contents-h">
      {/* The button is not part of the heading: a heading name read as "Contents (1 line) Add files…". */}
      <div className="qe-pkg-contents-h">
        <h3 className="qe-to-h" id="qe-contents-h">
          {pk('contents.title')}{' '}
          <span className="qe-pkg-n">({pk('contents.lines', { count: index.lines.length })})</span>
        </h3>
        <span className="qe-pkg-grow" />
        <button
          type="button"
          className="qe-btn"
          data-add-files
          data-control-id="package.file.add"
          onClick={() => {
            void actions.add().then((added) => {
              if (added[0]) focusLine(added[0]);
            });
          }}
        >
          <IconPlus />
          {pk('contents.add')}
        </button>
      </div>
      <div className="qe-pkg-find">
        <label className="qe-sr" htmlFor="qe-pkg-filter">
          {pk('contents.find.label')}
        </label>
        <input
          id="qe-pkg-filter"
          className="qe-input"
          type="search"
          value={filter}
          placeholder={pk('contents.find.placeholder')}
          autoComplete="off"
          onChange={(e) => {
            patch({ filter: e.target.value });
          }}
        />
        <label className="qe-sr" htmlFor="qe-pkg-show">
          {pk('contents.show.label')}
        </label>
        <select
          id="qe-pkg-show"
          className="qe-select"
          value={show}
          onChange={(e) => {
            patch({ show: e.target.value as ShowFilter });
          }}
        >
          {SHOWS.map((s) => (
            <option key={s.id} value={s.id}>
              {pk(s.key)}
            </option>
          ))}
        </select>
        <span className="qe-pkg-count" id="qe-pkg-count" role="status">
          {filtering ? pk('contents.found', { shown: shownTotal, count: index.lines.length }) : ''}
        </span>
      </div>
      {tickedCount > 0 ? (
        <div className="qe-pkg-bulk" data-bulk>
          <strong>{pk('bulk.ticked', { count: tickedCount })}</strong>
          <button
            type="button"
            className="qe-btn"
            data-bulk-label
            onClick={() => {
              patch({ bulk: true });
            }}
          >
            {pk('bulk.label', { count: tickedCount })}
          </button>
          <button
            type="button"
            className="qe-btn"
            data-bulk-clear
            onClick={() => {
              patch({ ticks: {}, anchor: null });
            }}
          >
            {pk('bulk.untick')}
          </button>
        </div>
      ) : null}
      <div
        ref={root}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => {
          const li = (e.target as HTMLElement).closest('[data-line-item]');
          if (!li) return;
          e.preventDefault();
          openMenuAt(li.getAttribute('data-line-item') ?? '', null, { x: e.clientX, y: e.clientY });
        }}
        data-lines-root
      >
        {counts.map(({ g, all, shown }) => {
          if (filtering && shown.length === 0) return null;
          const folded = isFolded(g, all.length);
          const lim = visibleOf(g, shown);
          const bad = (filtering ? shown : all).filter((l) => {
            const s = severityOf.get(l.path);
            return s === 'error' || s === 'warning';
          }).length;
          return (
            <div key={g} data-group={g}>
              <h4 className="qe-pkg-grp">
                <button
                  type="button"
                  className="qe-pkg-foldbtn"
                  data-fold={g}
                  aria-expanded={!folded}
                  onClick={() => {
                    patch({ fold: { ...fold, [g]: !folded } });
                  }}
                >
                  <IconChevronRight />
                  {pk(GROUP_KEY[g])}{' '}
                  <span className="qe-pkg-n">
                    (
                    {filtering
                      ? pk('contents.groupFound', { shown: shown.length, total: all.length })
                      : all.length}
                    {bad ? ` · ${pk('contents.groupBad', { count: bad })}` : ''})
                  </span>
                </button>
              </h4>
              {folded ? null : (
                <>
                  <ul className="qe-pkg-lines" id={`qe-group-${g}`}>
                    {lim.map((l) => (
                      <LineRow
                        key={l.path}
                        line={l}
                        index={index}
                        pkg={pkg}
                        edit={edit}
                        actions={actions}
                        severity={severityOf.get(l.path)}
                        current={l.path === active}
                        tabCol={col}
                      />
                    ))}
                  </ul>
                  {lim.length < shown.length ? (
                    <p className="qe-pkg-more">
                      <button
                        type="button"
                        className="qe-btn"
                        data-more={g}
                        onClick={() => {
                          patch({ limit: { ...limit, [g]: (limit[g] ?? PAGE) + PAGE } });
                        }}
                      >
                        {pk('contents.more', { count: Math.min(PAGE, shown.length - lim.length) })}
                      </button>{' '}
                      <span className="qe-to-note">
                        {pk('contents.moreLeft', { left: shown.length - lim.length })}
                      </span>
                    </p>
                  ) : null}
                </>
              )}
            </div>
          );
        })}
        {index.lines.length === 0 && !filtering ? (
          <p className="qe-to-note" data-empty>
            {pk('contents.empty')}
          </p>
        ) : null}
        {filtering && shownTotal === 0 ? (
          <p className="qe-to-note" data-none>
            {pk('contents.none')}{' '}
            <button
              type="button"
              className="qe-btn"
              onClick={() => {
                patch({ filter: '', show: 'all' });
              }}
            >
              {pk('contents.clear')}
            </button>
          </p>
        ) : null}
      </div>
      {menu ? (
        <PointMenu
          label={pk('menu.label')}
          x={menu.x}
          y={menu.y}
          items={menuItems(menu.path)}
          onClose={(chosen) => {
            setMenu(null);
            if (!chosen) focusLine(menu.path);
          }}
        />
      ) : null}
    </section>
  );
}
