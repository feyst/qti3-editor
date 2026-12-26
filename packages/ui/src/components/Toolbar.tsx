import { useId, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import {
  Button,
  Group,
  Header,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  Separator,
  ToggleButton,
  Toolbar,
  Tooltip,
  TooltipTrigger,
} from 'react-aria-components';
import { fitContext } from './overflow';

/**
 * Runs a menu action once the menu has closed and given the focus back (two frames). A key or a
 * click that comes before that (a slow frame, or a fast typist) first runs the action that waits, so
 * the action never lands after the key that followed it: it would then override what that key did.
 */
let flushWaiting: (() => void) | null = null;
function runAfterMenuClosed(action: () => void): void {
  flushWaiting?.();
  let done = false;
  const run = () => {
    if (done) return;
    done = true;
    document.removeEventListener('keydown', run, true);
    document.removeEventListener('pointerdown', run, true);
    if (flushWaiting === run) flushWaiting = null;
    action();
  };
  flushWaiting = run;
  document.addEventListener('keydown', run, true);
  document.addEventListener('pointerdown', run, true);
  requestAnimationFrame(() => {
    requestAnimationFrame(run);
  });
}

export function ToolBar({
  label,
  children,
  className,
  toolbarRef,
}: {
  label: string;
  children: ReactNode;
  className?: string;
  toolbarRef?: Ref<HTMLDivElement>;
}) {
  return (
    <Toolbar
      aria-label={label}
      className={`qe-toolbar${className ? ` ${className}` : ''}`}
      {...(toolbarRef ? { ref: toolbarRef } : {})}
    >
      {children}
    </Toolbar>
  );
}

export function ToolSeparator({ className }: { className?: string }) {
  return (
    <Separator
      orientation="vertical"
      className={`qe-toolbar-sep${className ? ` ${className}` : ''}`}
    />
  );
}

export interface ToolButtonProps {
  /** Accessible name; also the tooltip text. */
  label: string;
  /** Shortcut label for the tooltip, e.g. `Ctrl+S`. */
  shortcut?: string;
  ariaKeyShortcuts?: string;
  icon?: ReactNode;
  /** Visible text. Buttons with a text label get a border (richtlijn.md section 12). */
  text?: string;
  /** Stable id for tests and the coverage matrix. */
  controlId?: string;
  pressed?: boolean;
  disabled?: boolean;
  /**
   * Like `disabled`, but the button stays reachable with the arrow keys of the toolbar and says why
   * it does nothing now (tooltip and description). Pressing it does nothing.
   */
  disabledReason?: string;
  /** Written as `data-test-action`, the stable name tests find the button by. */
  testAction?: string;
  hasMenu?: boolean;
  /** Extra class, e.g. to hide the button in narrow windows. */
  className?: string;
  onPress?: () => void;
}

/**
 * Toolbar button. It never takes focus on pointer press, so the caret stays in the text
 * (schil.md section 4); keyboard focus works as usual.
 */
export function ToolButton(props: ToolButtonProps) {
  const {
    label,
    shortcut,
    ariaKeyShortcuts,
    icon,
    text,
    controlId,
    pressed,
    disabled,
    disabledReason,
    testAction,
    hasMenu,
    onPress,
    className: extra,
  } = props;
  const reasonId = useId();
  const tip = [label, shortcut ? `(${shortcut})` : '', disabledReason ? `- ${disabledReason}` : '']
    .filter(Boolean)
    .join(' ');
  const className = `qe-tbtn${text ? ' qe-tbtn-text' : ''}${extra ? ` ${extra}` : ''}`;
  const content = (
    <>
      {icon}
      {text ? <span>{text}</span> : null}
      {hasMenu ? <span aria-hidden="true" className="qe-tbtn-caret" /> : null}
    </>
  );
  const common = {
    'aria-label': label,
    ...(ariaKeyShortcuts ? { 'aria-keyshortcuts': ariaKeyShortcuts } : {}),
    ...(controlId ? { 'data-control-id': controlId } : {}),
    ...(testAction ? { 'data-test-action': testAction } : {}),
    ...(disabledReason
      ? { 'aria-disabled': true, 'data-soft-disabled': true, 'aria-describedby': reasonId }
      : {}),
    isDisabled: disabled ?? false,
    preventFocusOnPress: true,
    className,
  } as const;
  const press = disabledReason ? undefined : onPress;
  return (
    <TooltipTrigger delay={600} closeDelay={0}>
      {pressed === undefined ? (
        <Button {...common} {...(press ? { onPress: press } : {})}>
          {content}
          {disabledReason ? (
            <span id={reasonId} className="qe-tbtn-reason">
              {disabledReason}
            </span>
          ) : null}
        </Button>
      ) : (
        <ToggleButton {...common} isSelected={pressed} {...(press ? { onChange: press } : {})}>
          {content}
          {disabledReason ? (
            <span id={reasonId} className="qe-tbtn-reason">
              {disabledReason}
            </span>
          ) : null}
        </ToggleButton>
      )}
      <Tooltip className="qe-tooltip" offset={6}>
        {tip}
      </Tooltip>
    </TooltipTrigger>
  );
}

/**
 * The context group: the buttons for the selected object, in the room the toolbar has left, empty
 * without selection. What does not fit goes into a More actions menu, so the bar keeps its rows and
 * nothing on the page moves when something is selected (schil.md section 4). The widths are
 * measured on a hidden copy of the labels.
 */
export function ContextGroup({
  name,
  actions = [],
  moreLabel,
}: {
  name: string | null;
  actions?: readonly ToolButtonProps[];
  moreLabel: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ name: true, shown: Number.MAX_SAFE_INTEGER });
  const signature = [name, ...actions.map((a) => a.text ?? a.label)].join('|');

  useLayoutEffect(() => {
    const box = ref.current;
    const measure = measureRef.current;
    if (!box || !measure) return;
    const compute = () => {
      const width = (el: Element) => el.getBoundingClientRect().width;
      const parts = [...measure.children];
      const style = getComputedStyle(box);
      const next = fitContext(
        {
          name: parts[0] ? width(parts[0]) : 0,
          more: parts[1] ? width(parts[1]) : 0,
          buttons: parts.slice(2).map(width),
          gap: parseFloat(style.columnGap) || 0,
        },
        box.clientWidth -
          (parseFloat(style.paddingLeft) || 0) -
          (parseFloat(style.paddingRight) || 0),
      );
      setFit((old) => (old.name === next.name && old.shown === next.shown ? old : next));
    };
    compute();
    const observer = new ResizeObserver(compute);
    observer.observe(box);
    for (const part of measure.children) observer.observe(part);
    return () => {
      observer.disconnect();
    };
  }, [signature]);

  if (!name) return <div key="context" className="qe-contextgroup" data-empty="true" />;
  const rest = actions.slice(fit.shown);
  return (
    <Group key="context" ref={ref} aria-label={name} className="qe-contextgroup">
      {fit.name ? (
        <span className="qe-contextgroup-name" aria-hidden="true">
          {name}
        </span>
      ) : null}
      {actions.slice(0, fit.shown).map((action) => (
        <ToolButton key={action.label} {...action} />
      ))}
      {rest.length > 0 ? (
        <ToolMenuButton
          label={moreLabel}
          text={'\u22EF'}
          controlId="context.more"
          items={rest.map((action) => ({
            id: action.label,
            label: action.label,
            disabled: action.disabled === true || action.disabledReason !== undefined,
            ...(action.disabledReason ? { reason: action.disabledReason } : {}),
            onAction: () => {
              action.onPress?.();
            },
          }))}
        />
      ) : null}
      <div ref={measureRef} className="qe-ovf-measure" aria-hidden="true">
        <span className="qe-contextgroup-name">{name}</span>
        <span className="qe-tbtn qe-tbtn-text">
          <span>{'\u22EF'}</span>
          <span className="qe-tbtn-caret" />
        </span>
        {actions.map((action) => (
          <span key={action.label} className="qe-tbtn qe-tbtn-text">
            <span>{action.text ?? action.label}</span>
          </span>
        ))}
      </div>
    </Group>
  );
}

export interface ToolMenuItem {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
  /** Why the item is disabled now; shown under the label. */
  readonly reason?: string;
  /** The group it belongs to: items with the same group stand together under its heading. */
  readonly group?: string;
  /** One short line that says what the item is for. */
  readonly hint?: string;
  onAction(): void;
}

/** Toolbar button that opens a menu (Insert question). React Aria menu: arrows, Esc, focus return. */
export function ToolMenuButton({
  label,
  text,
  items,
  controlId,
  className,
  icon,
  disabledReason,
}: {
  label: string;
  text: string;
  items: readonly ToolMenuItem[];
  controlId?: string;
  className?: string;
  icon?: ReactNode;
  /**
   * The menu is off now: the button stays on the arrow-key path, opens nothing and says why, like
   * `ToolButton`'s `disabledReason` (an empty menu says nothing).
   */
  disabledReason?: string;
}) {
  if (disabledReason !== undefined)
    return (
      <ToolButton
        label={label}
        text={text}
        hasMenu
        disabledReason={disabledReason}
        {...(controlId ? { controlId } : {})}
        {...(className ? { className } : {})}
        {...(icon ? { icon } : {})}
      />
    );
  return (
    <MenuTrigger>
      <Button
        aria-label={label}
        className={`qe-tbtn qe-tbtn-text${className ? ` ${className}` : ''}`}
        preventFocusOnPress={true}
        {...(controlId ? { 'data-control-id': controlId } : {})}
      >
        {icon}
        <span>{text}</span>
        <span aria-hidden="true" className="qe-tbtn-caret" />
      </Button>
      <Popover className="qe-menu qe-menu-popover" placement="bottom start">
        <Menu
          aria-label={label}
          className="qe-menu-list"
          disabledKeys={items.filter((i) => i.disabled).map((i) => i.id)}
          onAction={(key) => {
            const item = items.find((i) => i.id === key);
            if (!item) return;
            // The menu gives the focus back to its button when it has closed, a frame later. An action
            // that moves the focus itself (it puts it on what it made) must come after that, or the
            // button takes the focus back.
            runAfterMenuClosed(() => {
              item.onAction();
            });
          }}
        >
          {groupsOf(items).map((section) =>
            section.title === undefined ? (
              section.items.map(renderItem)
            ) : (
              <MenuSection key={section.title} className="qe-menu-section">
                <Header className="qe-menu-group">{section.title}</Header>
                {section.items.map(renderItem)}
              </MenuSection>
            ),
          )}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}

/** The items in runs of the same group; an item without a group stands on its own. */
function groupsOf(
  items: readonly ToolMenuItem[],
): Array<{ title?: string; items: ToolMenuItem[] }> {
  const out: Array<{ title?: string; items: ToolMenuItem[] }> = [];
  for (const item of items) {
    const last = out[out.length - 1];
    if (last && last.title === item.group) last.items.push(item);
    else
      out.push(item.group === undefined ? { items: [item] } : { title: item.group, items: [item] });
  }
  return out;
}

function renderItem(item: ToolMenuItem): ReactNode {
  return (
    <MenuItem
      key={item.id}
      id={item.id}
      textValue={item.label}
      // The name holds all the text that shows, hint included (WCAG 2.5.3).
      {...(item.hint ? { 'aria-label': `${item.label}. ${item.hint}` } : {})}
      className="qe-menuitem"
    >
      <span className="qe-menuitem-check" aria-hidden="true" />
      <span className="qe-menuitem-label">
        {item.label}
        {item.hint ? (
          <>
            {' '}
            <span className="qe-menuitem-hint">{item.hint}</span>
          </>
        ) : null}
        {item.disabled && item.reason ? (
          <span className="qe-menuitem-reason">{item.reason}</span>
        ) : null}
      </span>
    </MenuItem>
  );
}
