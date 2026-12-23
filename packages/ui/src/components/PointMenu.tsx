import { Fragment, useRef } from 'react';
import { Button, Menu, MenuItem, MenuTrigger, Popover, Separator } from 'react-aria-components';

export interface PointMenuItem {
  readonly id: string;
  readonly label: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  /** The stable id of the control (`data-control-id`), for the coverage matrix and the tests. */
  readonly controlId?: string;
  /** Why the item is off now; shown under the label. */
  readonly reason?: string;
  /** A separator goes above this item. */
  readonly separatorBefore?: boolean;
  readonly onAction: () => void;
}

/**
 * A menu at a point or a rectangle (a context menu: right click, Shift+F10, the ⋯ of a row). It is
 * open while it is rendered; `onClose` tells when it closed (by Esc, a click outside or a choice, which
 * is `chosen`), so the owner can put the focus back where it was when nothing was chosen. An action
 * runs after the menu has closed.
 */
export function PointMenu({
  label,
  x,
  y,
  items,
  onClose,
}: {
  label: string;
  x: number;
  y: number;
  items: readonly PointMenuItem[];
  onClose: (chosen: boolean) => void;
}) {
  const chosen = useRef(false);
  return (
    <MenuTrigger
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose(chosen.current);
      }}
    >
      <Button
        aria-hidden="true"
        excludeFromTabOrder
        className="qe-pointmenu-anchor"
        style={{ left: x, top: y }}
      />
      <Popover className="qe-menu qe-menu-popover" placement="bottom start">
        <Menu
          aria-label={label}
          className="qe-menu-list"
          autoFocus="first"
          disabledKeys={items.filter((i) => i.disabled).map((i) => i.id)}
          onAction={(key) => {
            const item = items.find((i) => i.id === key);
            if (!item) return;
            chosen.current = true;
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                item.onAction();
              });
            });
          }}
        >
          {items.map((item) => (
            <Fragment key={item.id}>
              {item.separatorBefore ? <Separator className="qe-menu-sep" /> : null}
              <MenuItem
                id={item.id}
                textValue={item.label}
                className="qe-menuitem"
                data-control-id={item.controlId}
              >
                <span className="qe-menuitem-check" aria-hidden="true" />
                <span className="qe-menuitem-label">
                  {item.label}
                  {item.disabled && item.reason ? (
                    <span className="qe-menuitem-reason">{item.reason}</span>
                  ) : null}
                </span>
                {item.shortcut ? (
                  <span className="qe-menuitem-shortcut">{item.shortcut}</span>
                ) : null}
              </MenuItem>
            </Fragment>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  );
}
