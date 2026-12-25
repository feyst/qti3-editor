import { inlineKey } from '../keys/direction';
import {
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import type { CommandState } from '../commands/registry';
import { focusFallback, rememberPlace } from '../focus/restore';
import { IconChevronRight } from './Icons';

export interface MenuItemNode {
  readonly kind: 'item';
  readonly id: string;
  readonly label: string;
  /** Label of the shortcut, e.g. `Ctrl+S`. Right-aligned in the item. */
  readonly shortcut?: string;
  readonly ariaKeyShortcuts?: string;
  /** `checkbox` and `radio` items show a check mark when `checked`. */
  readonly role?: 'checkbox' | 'radio';
  readonly checked?: boolean;
  readonly state: CommandState;
  /** Why a disabled item cannot be used now; shown on the line under its label and described to screen readers. */
  readonly reason?: string;
  onSelect: () => void;
  /** Enter or a click on a disabled item that has a reason: the app says the reason (role=status). */
  onDisabled?: () => void;
}
export interface MenuSubmenuNode {
  readonly kind: 'submenu';
  readonly id: string;
  readonly label: string;
  readonly items: readonly MenuNode[];
}
export interface MenuSeparatorNode {
  readonly kind: 'separator';
  readonly id: string;
}
export type MenuNode = MenuItemNode | MenuSubmenuNode | MenuSeparatorNode;

export interface MenuDef {
  readonly id: string;
  readonly label: string;
  /** Mnemonic letter (underlined while Alt is active), e.g. `O` for Format. */
  readonly mnemonic?: string;
  readonly items: readonly MenuNode[];
}

export interface MenuBarHandle {
  /** Focus the menu bar (F10, or Alt on its own). Remembers where focus was. */
  focusBar: () => void;
  /** Open a menu by id and focus its first item (Alt+letter). */
  openMenu: (id: string) => void;
  isFocusWithin: () => boolean;
}

export interface MenuBarProps {
  menus: readonly MenuDef[];
  /** Accessible name, "Main menu". */
  label: string;
  /** Text shown (and read) on items whose feature is not built yet. */
  /** Show the Alt-mnemonic underline (Windows, Linux). */
  mnemonics?: boolean;
  /** Name of the one button the bar folds into; without it every menu has its own button. */
  collapsedLabel?: string;
  ref?: Ref<MenuBarHandle>;
}

const COLLAPSED = 'collapsed-menu';
type ItemEl = HTMLElement;
const ITEM_SELECTOR = ':scope > li > [role^="menuitem"]';

function enabledItems(list: HTMLElement): ItemEl[] {
  // Disabled items stay focusable (APG): a screen reader user can find them and hear why.
  return [...list.querySelectorAll<ItemEl>(ITEM_SELECTOR)];
}

/** The room kept between a menu and the edge of the window. */
const EDGE = 8;

/**
 * Keeps an open menu inside the window: a list under a title scrolls when it is too long, a list
 * beside an item first moves up, or to the other side, and scrolls when the window is still too low.
 */
function keepInWindow(list: HTMLElement) {
  if (list.style.maxHeight || list.style.position) return;
  const rect = list.getBoundingClientRect();
  const bottom = window.innerHeight - EDGE;
  const beside = list.parentElement?.closest<HTMLElement>('[role="menu"]');
  let top = rect.top;
  if (beside) {
    const tooLow = rect.bottom > bottom;
    const outside = rect.left < 0 || rect.right > window.innerWidth;
    // A list that scrolls would cut off what stands beside it, so then this one leaves it too.
    if (!tooLow && !outside && !beside.style.maxHeight) return;
    top = Math.max(EDGE, Math.min(rect.top, bottom - rect.height));
    const from = beside.getBoundingClientRect();
    let left = rect.left;
    if (rect.right > window.innerWidth) left = from.left - rect.width;
    else if (rect.left < 0) left = from.right;
    Object.assign(list.style, {
      position: 'fixed',
      top: `${String(top)}px`,
      left: `${String(Math.max(0, left))}px`,
      right: 'auto',
    });
  }
  if (top + rect.height > bottom) {
    list.style.maxHeight = `${String(bottom - top)}px`;
    list.style.overflowY = 'auto';
  }
}

/**
 * Menu bar with real submenus (schil.md section 4, richtlijn.md section 9).
 * Roving tabindex: one tab stop. Disabled items stay visible and are skipped by arrows.
 */
export function MenuBar({
  menus: allMenus,
  label,
  mnemonics = true,
  collapsedLabel,
  ref,
}: MenuBarProps) {
  // Collapsed (a very narrow window, WCAG 1.4.10): one button whose menu holds the same menus as
  // submenus, so the items and the arrow keys stay the same and the bar is one tab stop.
  const menus = useMemo<readonly MenuDef[]>(
    () =>
      collapsedLabel === undefined
        ? allMenus
        : [
            {
              id: COLLAPSED,
              label: collapsedLabel,
              items: allMenus.map((m): MenuNode => ({
                kind: 'submenu',
                id: m.id,
                label: m.label,
                items: m.items,
              })),
            },
          ],
    [allMenus, collapsedLabel],
  );
  const rootRef = useRef<HTMLDivElement>(null);
  const returnRef = useRef<(() => boolean) | null>(null);
  const pendingCounter = useRef(0);
  const [activeRaw, setActiveId] = useState<string>(menus[0]?.id ?? '');
  // The window changed between wide and narrow: the bar starts again from its first button.
  const activeId = menus.some((m) => m.id === activeRaw) ? activeRaw : (menus[0]?.id ?? '');
  const [openId, setOpenId] = useState<string | null>(null);
  const [subPath, setSubPath] = useState<readonly string[]>([]);
  const [showMnemonics, setShowMnemonics] = useState(false);
  // Which element gets focus after the next render: [menu key, 'first' | 'last' | item id].
  const [pending, setPending] = useState<{ key: string; which: string; n: number } | null>(null);

  const rememberReturn = useCallback(() => {
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      active !== document.body &&
      !rootRef.current?.contains(active)
    ) {
      returnRef.current = rememberPlace(active);
    }
  }, []);

  const titleEl = useCallback(
    (id: string) => rootRef.current?.querySelector<HTMLElement>(`[data-title-id="${id}"]`) ?? null,
    [],
  );

  const closeAll = useCallback(() => {
    setOpenId(null);
    setSubPath([]);
    setPending(null);
  }, []);

  /** Leaves the menu bar: focus goes back to where it was before the menu. */
  const leave = useCallback(() => {
    closeAll();
    setShowMnemonics(false);
    const back = returnRef.current;
    returnRef.current = null;
    if (!back?.()) focusFallback();
  }, [closeAll]);

  const openMenu = useCallback((id: string, which: 'first' | 'last' | null = 'first') => {
    setActiveId(id);
    setOpenId(id);
    setSubPath([]);
    setPending(which ? { key: id, which, n: ++pendingCounter.current } : null);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      focusBar() {
        rememberReturn();
        const el = titleEl(activeId);
        el?.focus();
        setShowMnemonics(true);
      },
      openMenu(id) {
        rememberReturn();
        setShowMnemonics(true);
        openMenu(collapsedLabel === undefined ? id : COLLAPSED);
      },
      isFocusWithin: () => rootRef.current?.contains(document.activeElement) ?? false,
    }),
    [activeId, collapsedLabel, openMenu, rememberReturn, titleEl],
  );

  // Before the focus below, which scrolls its item into view inside a list that was capped here.
  useLayoutEffect(() => {
    rootRef.current?.querySelectorAll<HTMLElement>('[role="menu"]').forEach(keepInWindow);
  }, [openId, subPath]);

  // Apply pending focus after the menu lists rendered.
  useLayoutEffect(() => {
    if (!pending || !rootRef.current) return;
    const list = rootRef.current.querySelector<HTMLElement>(`[data-menu-key="${pending.key}"]`);
    if (!list) return;
    const items = enabledItems(list);
    const target =
      pending.which === 'first'
        ? items[0]
        : pending.which === 'last'
          ? items[items.length - 1]
          : items.find((el) => el.dataset['itemId'] === pending.which);
    (target ?? list.closest('li')?.querySelector<HTMLElement>('[role^="menuitem"]'))?.focus();
    setPending(null);
  }, [pending]);

  // Alt on its own focuses the menu bar; pointer-down outside closes menus.
  useEffect(() => {
    let altAlone = false;
    const onKeyDown = (e: KeyboardEvent) => {
      altAlone = e.key === 'Alt' && !e.ctrlKey && !e.shiftKey && !e.metaKey;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' && altAlone && mnemonics) {
        altAlone = false;
        e.preventDefault();
        const root = rootRef.current;
        if (root?.contains(document.activeElement)) {
          leave();
        } else {
          rememberReturn();
          titleEl(activeId)?.focus();
          setShowMnemonics(true);
        }
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpenId(null);
        setSubPath([]);
        setShowMnemonics(false);
        returnRef.current = null;
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('keyup', onKeyUp, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('keyup', onKeyUp, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [activeId, leave, mnemonics, rememberReturn, titleEl]);

  const move = (id: string, delta: number) => {
    const index = menus.findIndex((m) => m.id === id);
    const next = menus[(index + delta + menus.length) % menus.length];
    return next?.id ?? id;
  };

  const onTitleKeyDown = (event: ReactKeyboardEvent<HTMLElement>, id: string) => {
    const isOpen = openId === id;
    switch (inlineKey(event)) {
      case 'ArrowRight':
      case 'ArrowLeft': {
        event.preventDefault();
        const next = move(id, inlineKey(event) === 'ArrowRight' ? 1 : -1);
        setActiveId(next);
        if (openId) openMenu(next);
        else titleEl(next)?.focus();
        break;
      }
      case 'ArrowDown':
      case 'Enter':
      case ' ':
        event.preventDefault();
        openMenu(id, 'first');
        break;
      case 'ArrowUp':
        event.preventDefault();
        openMenu(id, 'last');
        break;
      case 'Home':
      case 'End': {
        event.preventDefault();
        const next = menus[event.key === 'Home' ? 0 : menus.length - 1]?.id ?? id;
        setActiveId(next);
        if (openId) openMenu(next);
        else titleEl(next)?.focus();
        break;
      }
      case 'Escape':
        event.preventDefault();
        if (isOpen) closeAll();
        else leave();
        break;
      case 'Tab':
        closeAll();
        setShowMnemonics(false);
        break;
    }
  };

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLElement>, menuId: string) => {
    const target = event.target as HTMLElement;
    const item = target.closest<HTMLElement>('[role^="menuitem"]');
    const list = item?.closest<HTMLElement>('[role="menu"]');
    if (!item || !list) return;
    const items = enabledItems(list);
    const index = items.indexOf(item);
    const inSub = list.dataset['menuKey']?.includes('/') ?? false;
    const stop = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    const parentItem = () =>
      list.closest('li')?.querySelector<HTMLElement>(':scope > [role^="menuitem"]');
    switch (inlineKey(event)) {
      case 'ArrowDown':
        stop();
        items[(index + 1) % items.length]?.focus();
        break;
      case 'ArrowUp':
        stop();
        items[(index - 1 + items.length) % items.length]?.focus();
        break;
      case 'Home':
        stop();
        items[0]?.focus();
        break;
      case 'End':
        stop();
        items[items.length - 1]?.focus();
        break;
      case 'ArrowRight':
        stop();
        if (item.getAttribute('aria-haspopup') === 'menu') {
          openSubmenu(item);
        } else if (!inSub) {
          openMenu(move(menuId, 1));
        }
        break;
      case 'ArrowLeft':
        stop();
        if (inSub) {
          setSubPath((p) => p.slice(0, -1));
          parentItem()?.focus();
        } else {
          openMenu(move(menuId, -1));
        }
        break;
      case 'Enter':
      case ' ':
        stop();
        if (item.getAttribute('aria-haspopup') === 'menu') openSubmenu(item);
        else item.click();
        break;
      case 'Escape':
        stop();
        if (inSub) {
          setSubPath((p) => p.slice(0, -1));
          parentItem()?.focus();
        } else {
          closeAll();
          setActiveId(menuId);
          titleEl(menuId)?.focus();
        }
        break;
      case 'Tab':
        closeAll();
        setShowMnemonics(false);
        titleEl(menuId)?.focus();
        break;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
          const letter = event.key.toLowerCase();
          const ordered = [...items.slice(index + 1), ...items.slice(0, index + 1)];
          ordered
            .find((el) => (el.dataset['label'] ?? '').toLowerCase().startsWith(letter))
            ?.focus();
        }
    }
  };

  const openSubmenu = (item: HTMLElement) => {
    const id = item.dataset['itemId'];
    const list = item.closest<HTMLElement>('[role="menu"]');
    if (!id || !list) return;
    const key = `${list.dataset['menuKey'] ?? ''}/${id}`;
    const depth = key.split('/').length - 2;
    setSubPath((p) => [...p.slice(0, depth), id]);
    setPending({ key, which: 'first', n: ++pendingCounter.current });
  };

  const activate = (node: MenuItemNode) => {
    if (node.state !== 'ready') {
      if (node.reason) node.onDisabled?.();
      return;
    }
    closeAll();
    setShowMnemonics(false);
    const back = returnRef.current;
    returnRef.current = null;
    back?.();
    node.onSelect();
  };

  const renderList = (
    items: readonly MenuNode[],
    key: string,
    labelledBy: string,
    menuId: string,
  ) => (
    <ul
      role="menu"
      className="qe-menu"
      data-menu-key={key}
      aria-labelledby={labelledBy}
      onKeyDown={(e) => {
        onMenuKeyDown(e, menuId);
      }}
    >
      {items.map((node) => {
        if (node.kind === 'separator') {
          return <li key={node.id} role="separator" className="qe-menu-sep" />;
        }
        if (node.kind === 'submenu') {
          const subKey = `${key}/${node.id}`;
          const depth = key.split('/').length - 1;
          const isOpen = openId === menuId && subPath[depth] === node.id;
          const elId = `qe-menuitem-${subKey.replaceAll('/', '-')}`;
          return (
            <li key={node.id} role="none" className="qe-menu-li">
              <div
                id={elId}
                role="menuitem"
                tabIndex={-1}
                aria-haspopup="menu"
                aria-expanded={isOpen}
                className="qe-menuitem"
                data-item-id={node.id}
                data-label={node.label}
                onClick={(e) => {
                  openSubmenu(e.currentTarget);
                }}
                onMouseEnter={(e) => {
                  openSubmenu(e.currentTarget);
                }}
              >
                <span className="qe-menuitem-label">{node.label}</span>
                <IconChevronRight className="qe-icon qe-menuitem-arrow" />
              </div>
              {isOpen ? renderList(node.items, subKey, elId, menuId) : null}
            </li>
          );
        }
        const disabled = node.state !== 'ready';
        return (
          <li key={node.id} role="none" className="qe-menu-li">
            <div
              role={
                node.role === 'checkbox'
                  ? 'menuitemcheckbox'
                  : node.role === 'radio'
                    ? 'menuitemradio'
                    : 'menuitem'
              }
              tabIndex={-1}
              className="qe-menuitem"
              data-item-id={node.id}
              data-label={node.label}
              aria-disabled={disabled ? 'true' : undefined}
              aria-describedby={disabled && node.reason ? `qe-reason-${node.id}` : undefined}
              aria-checked={node.role ? (node.checked ?? false) : undefined}
              aria-keyshortcuts={node.ariaKeyShortcuts || undefined}
              onClick={() => {
                activate(node);
              }}
            >
              <span className="qe-menuitem-check" aria-hidden="true">
                {node.role && node.checked ? '✓' : ''}
              </span>
              <span className="qe-menuitem-label">
                {node.label}
                {disabled && node.reason ? (
                  <span id={`qe-reason-${node.id}`} className="qe-menuitem-reason">
                    {node.reason}
                  </span>
                ) : null}
              </span>
              {node.shortcut ? (
                <span className="qe-menuitem-shortcut" aria-hidden="true">
                  {node.shortcut}
                </span>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div
      ref={rootRef}
      role="menubar"
      aria-label={label}
      className="qe-menubar"
      data-mnemonics={showMnemonics ? 'true' : undefined}
    >
      {menus.map((menu) => {
        const titleId = `qe-menutitle-${menu.id}`;
        const isOpen = openId === menu.id;
        const index =
          mnemonics && menu.mnemonic
            ? menu.label.toLowerCase().indexOf(menu.mnemonic.toLowerCase())
            : -1;
        return (
          <div key={menu.id} className="qe-menubar-slot">
            <div
              id={titleId}
              role="menuitem"
              aria-label={menu.label}
              aria-haspopup="menu"
              aria-expanded={isOpen}
              tabIndex={activeId === menu.id ? 0 : -1}
              className="qe-menutitle"
              data-title-id={menu.id}
              onKeyDown={(e) => {
                onTitleKeyDown(e, menu.id);
              }}
              onMouseDown={() => {
                rememberReturn();
              }}
              onClick={() => {
                setActiveId(menu.id);
                if (isOpen) closeAll();
                else openMenu(menu.id, null);
              }}
              onMouseEnter={() => {
                if (openId && openId !== menu.id) openMenu(menu.id, null);
              }}
              onFocus={() => {
                setActiveId(menu.id);
              }}
            >
              {index >= 0 ? (
                // One box: the parts of a word must not be laid out on their own (right to left).
                <span>
                  {menu.label.slice(0, index)}
                  <span className="qe-mnemonic">{menu.label.charAt(index)}</span>
                  {menu.label.slice(index + 1)}
                </span>
              ) : (
                menu.label
              )}
            </div>
            {isOpen ? renderList(menu.items, menu.id, titleId, menu.id) : null}
          </div>
        );
      })}
    </div>
  );
}
