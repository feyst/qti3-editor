import type { ReactNode } from 'react';
import {
  Button,
  Group,
  Menu,
  MenuItem,
  MenuTrigger,
  Popover,
  Separator,
  ToggleButton,
  Toolbar,
  Tooltip,
  TooltipTrigger,
} from 'react-aria-components';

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

export function ToolBar({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Toolbar aria-label={label} className="qe-toolbar">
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
  /** Set on a button for a feature that is not built yet; adds the note to the tooltip. */
  plannedNote?: string;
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
    plannedNote,
    hasMenu,
    onPress,
    className: extra,
  } = props;
  const tip = [label, shortcut ? `(${shortcut})` : '', plannedNote ? `- ${plannedNote}` : '']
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
    isDisabled: disabled ?? false,
    preventFocusOnPress: true,
    className,
  } as const;
  return (
    <TooltipTrigger delay={600} closeDelay={0}>
      {pressed === undefined ? (
        <Button {...common} {...(onPress ? { onPress } : {})}>
          {content}
        </Button>
      ) : (
        <ToggleButton {...common} isSelected={pressed} {...(onPress ? { onChange: onPress } : {})}>
          {content}
        </ToggleButton>
      )}
      <Tooltip className="qe-tooltip" offset={6}>
        {tip}
      </Tooltip>
    </TooltipTrigger>
  );
}

/**
 * The context group: a fixed 250 px slot for the buttons of the selected object, empty
 * without selection so nothing shifts (schil.md section 4).
 */
export function ContextGroup({ name, children }: { name: string | null; children?: ReactNode }) {
  if (!name) return <div className="qe-contextgroup" data-empty="true" />;
  return (
    <Group aria-label={name} className="qe-contextgroup">
      <span className="qe-contextgroup-name" aria-hidden="true">
        {name}
      </span>
      {children}
    </Group>
  );
}

export interface ToolMenuItem {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly plannedTag?: string;
  /** Why the item is disabled now; shown under the label. */
  readonly reason?: string;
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
}: {
  label: string;
  text: string;
  items: readonly ToolMenuItem[];
  controlId?: string;
  className?: string;
  icon?: ReactNode;
}) {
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
          {items.map((item) => (
            <MenuItem key={item.id} id={item.id} textValue={item.label} className="qe-menuitem">
              <span className="qe-menuitem-check" aria-hidden="true" />
              <span className="qe-menuitem-label">
                {item.label}
                {item.disabled && item.reason ? (
                  <span className="qe-menuitem-reason">{item.reason}</span>
                ) : null}
              </span>
              {item.plannedTag ? <span className="qe-menuitem-tag">{item.plannedTag}</span> : null}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
