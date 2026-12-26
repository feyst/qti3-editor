import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Button,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
  Tooltip,
  TooltipTrigger,
} from 'react-aria-components';
import { fitEntries, mustWrap, type FitEntry } from './overflow';
import { ToolBar, ToolButton, ToolSeparator, type ToolButtonProps } from './Toolbar';

export interface OverflowButtonEntry {
  readonly type: 'button';
  readonly id: string;
  /** Entries of one group sit together; a separator goes between groups. */
  readonly group: string;
  /** 0: never goes into the overflow menu; a higher rank goes first (see `fitEntries`). */
  readonly rank: number;
  /** The button; its `text` is shown, its `label` is the name. */
  readonly button: ToolButtonProps;
}

/** A button that opens a menu of choices, one of which is on (radio): Show › Everything / … */
export interface OverflowChoiceEntry {
  readonly type: 'choice';
  readonly id: string;
  readonly group: string;
  readonly rank: number;
  readonly label: string;
  readonly text: string;
  readonly controlId?: string;
  readonly testAction?: string;
  readonly shortcut?: string;
  readonly choices: readonly {
    readonly id: string;
    readonly label: string;
    readonly shortcut?: string;
    readonly checked: boolean;
  }[];
  readonly onChoose: (choiceId: string) => void;
}

export type OverflowEntry = OverflowButtonEntry | OverflowChoiceEntry;

interface MenuRow {
  readonly key: string;
  readonly label: string;
  readonly shortcut?: string | undefined;
  readonly checked?: boolean | undefined;
  readonly disabled: boolean;
  readonly reason?: string | undefined;
  readonly group: string;
  act(): void;
}

function rowsOf(entry: OverflowEntry): MenuRow[] {
  if (entry.type === 'choice')
    return entry.choices.map((c) => ({
      key: `${entry.id}:${c.id}`,
      label: `${entry.label}: ${c.label}`,
      shortcut: c.shortcut,
      checked: c.checked,
      disabled: false,
      group: entry.group,
      act: () => {
        entry.onChoose(c.id);
      },
    }));
  const b = entry.button;
  return [
    {
      key: entry.id,
      label: b.label,
      shortcut: b.shortcut,
      checked: b.pressed === true ? true : undefined,
      disabled: b.disabled === true || b.disabledReason !== undefined,
      reason: b.disabledReason,
      group: entry.group,
      act: () => {
        b.onPress?.();
      },
    },
  ];
}

/**
 * A toolbar of text buttons in groups, one tab stop with the arrow keys along it (React Aria
 * Toolbar). When it is too narrow, whole buttons go, in the order of their rank, into a last
 * button *More actions*, in their own order and with the same disabled state and shortcut. Buttons
 * with rank 0 stay. The widths are measured on a hidden copy of the labels, so a button in the
 * overflow menu can come back when the bar grows.
 */
export function OverflowToolbar({
  label,
  moreLabel,
  moreControlId,
  entries,
}: {
  label: string;
  moreLabel: string;
  moreControlId?: string;
  entries: readonly OverflowEntry[];
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState<ReadonlySet<string>>(new Set());
  const [wrap, setWrap] = useState(false);
  const signature = entries
    .map((e) => (e.type === 'choice' ? e.text : (e.button.text ?? e.button.label)))
    .join('|');

  useLayoutEffect(() => {
    const bar = barRef.current;
    const measure = measureRef.current;
    if (!bar || !measure) return;
    const compute = () => {
      const widths = new Map<string, number>();
      for (const span of measure.querySelectorAll<HTMLElement>('[data-measure]'))
        widths.set(span.dataset['measure'] ?? '', span.getBoundingClientRect().width);
      const style = getComputedStyle(bar);
      const gap = parseFloat(style.columnGap) || 0;
      const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const sep = measure.querySelector<HTMLElement>('[data-measure-sep]');
      // A separator takes its margins too: without them the sum is short and More actions sticks out.
      const sepStyle = sep ? getComputedStyle(sep) : null;
      const sepMargins = sepStyle
        ? (parseFloat(sepStyle.marginLeft) || 0) + (parseFloat(sepStyle.marginRight) || 0)
        : 0;
      const fit: FitEntry[] = entries.map((e) => ({
        id: e.id,
        group: e.group,
        rank: e.rank,
        width: widths.get(e.id) ?? 0,
      }));
      const sizes = {
        gap,
        separator: (sep?.getBoundingClientRect().width ?? 0) + sepMargins,
        more: widths.get('more') ?? 0,
        available: bar.clientWidth - padding,
      };
      const next = fitEntries(fit, sizes);
      setHidden((old) =>
        old.size === next.size && [...next].every((id) => old.has(id)) ? old : next,
      );
      setWrap(mustWrap(fit, next, sizes));
    };
    compute();
    const observer = new ResizeObserver(compute);
    observer.observe(bar);
    // The labels change width without the bar changing: another font, letter spacing (WCAG 1.4.12).
    for (const span of measure.querySelectorAll<HTMLElement>('[data-measure]'))
      observer.observe(span);
    return () => {
      observer.disconnect();
    };
    // `entries` change on every render; what the widths depend on is the visible text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, entries.map((e) => e.id).join('|')]);

  // Home and End: the first and the last button. React Aria's Toolbar takes the arrows only, and
  // its own key handler replaces one passed as a prop, so this listens on the bar itself.
  useEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Home' && e.key !== 'End') return;
      if (!(e.target instanceof Node) || !bar.contains(e.target)) return;
      const all = [...bar.querySelectorAll<HTMLElement>('button:not([disabled])')].filter(
        (b) => !b.closest('.qe-ovf-measure'),
      );
      const target = e.key === 'Home' ? all[0] : all[all.length - 1];
      if (!target) return;
      e.preventDefault();
      e.stopPropagation();
      target.focus();
    };
    bar.addEventListener('keydown', onKey);
    return () => {
      bar.removeEventListener('keydown', onKey);
    };
  }, []);

  const shown = entries.filter((e) => !hidden.has(e.id));
  const wandered = entries.filter((e) => hidden.has(e.id));
  const rows = wandered.flatMap(rowsOf);

  const body: ReactNode[] = [];
  shown.forEach((e, i) => {
    const prev = shown[i - 1];
    if (prev && prev.group !== e.group) body.push(<ToolSeparator key={`sep-${e.id}`} />);
    body.push(
      e.type === 'button' ? (
        <ToolButton key={e.id} {...e.button} text={e.button.text ?? e.button.label} />
      ) : (
        <ChoiceButton key={e.id} entry={e} />
      ),
    );
  });

  return (
    <ToolBar
      label={label}
      className={`qe-toolbar-overflow${wrap ? ' qe-toolbar-wrap' : ''}`}
      toolbarRef={barRef}
    >
      {body}
      {rows.length > 0 ? (
        <>
          <MenuTrigger>
            <TooltipTrigger delay={600} closeDelay={0}>
              <Button
                aria-label={moreLabel}
                className="qe-tbtn qe-tbtn-text"
                preventFocusOnPress={true}
                {...(moreControlId ? { 'data-control-id': moreControlId } : {})}
              >
                <span aria-hidden="true">{'⋯'}</span>
                <span aria-hidden="true" className="qe-tbtn-caret" />
              </Button>
              <Tooltip className="qe-tooltip" offset={6}>
                {moreLabel}
              </Tooltip>
            </TooltipTrigger>
            <Popover className="qe-menu qe-menu-popover" placement="bottom end">
              <Menu
                aria-label={moreLabel}
                className="qe-menu-list"
                disabledKeys={rows.filter((r) => r.disabled).map((r) => r.key)}
                onAction={(key) => {
                  const row = rows.find((r) => r.key === key);
                  if (!row) return;
                  // The menu gives the focus back to its button a frame later; an action that moves
                  // the focus itself must come after that.
                  requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                      row.act();
                    });
                  });
                }}
              >
                {rows.map((r, i) => (
                  <Fragment key={r.key}>
                    {i > 0 && rows[i - 1]?.group !== r.group ? (
                      <Separator className="qe-menu-sep" />
                    ) : null}
                    <MenuItem id={r.key} textValue={r.label} className="qe-menuitem">
                      <span className="qe-menuitem-check" aria-hidden="true">
                        {r.checked ? '✓' : ''}
                      </span>
                      <span className="qe-menuitem-label">
                        {r.label}
                        {r.disabled && r.reason ? (
                          <span className="qe-menuitem-reason">{r.reason}</span>
                        ) : null}
                      </span>
                      {r.shortcut ? (
                        <span className="qe-menuitem-shortcut">{r.shortcut}</span>
                      ) : null}
                    </MenuItem>
                  </Fragment>
                ))}
              </Menu>
            </Popover>
          </MenuTrigger>
        </>
      ) : null}
      <div ref={measureRef} className="qe-ovf-measure" aria-hidden="true">
        {entries.map((e) => (
          <span key={e.id} data-measure={e.id} className="qe-tbtn qe-tbtn-text">
            <span>{e.type === 'choice' ? e.text : (e.button.text ?? e.button.label)}</span>
            {e.type === 'choice' ? <span className="qe-tbtn-caret">{'▾'}</span> : null}
          </span>
        ))}
        <span data-measure="more" className="qe-tbtn qe-tbtn-text">
          <span>{'⋯'}</span>
          <span className="qe-tbtn-caret">{'▾'}</span>
        </span>
        <span data-measure-sep className="qe-toolbar-sep" />
      </div>
    </ToolBar>
  );
}

function ChoiceButton({ entry }: { entry: OverflowChoiceEntry }) {
  return (
    <MenuTrigger>
      <Button
        aria-label={entry.label}
        className="qe-tbtn qe-tbtn-text"
        preventFocusOnPress={true}
        {...(entry.controlId ? { 'data-control-id': entry.controlId } : {})}
        {...(entry.testAction ? { 'data-test-action': entry.testAction } : {})}
        {...(entry.shortcut ? { 'aria-keyshortcuts': entry.shortcut } : {})}
      >
        <span>{entry.text}</span>
        <span aria-hidden="true" className="qe-tbtn-caret" />
      </Button>
      <Popover className="qe-menu qe-menu-popover" placement="bottom start">
        <Menu
          aria-label={entry.label}
          className="qe-menu-list"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={entry.choices.filter((c) => c.checked).map((c) => c.id)}
          onAction={(key) => {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                entry.onChoose(String(key));
              });
            });
          }}
        >
          {entry.choices.map((c) => (
            <MenuItem key={c.id} id={c.id} textValue={c.label} className="qe-menuitem">
              <span className="qe-menuitem-check" aria-hidden="true">
                {c.checked ? '●' : ''}
              </span>
              <span className="qe-menuitem-label">{c.label}</span>
              {c.shortcut ? <span className="qe-menuitem-shortcut">{c.shortcut}</span> : null}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
