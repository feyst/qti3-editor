import { inlineKey, isRtl } from '../keys/direction';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { Button, Menu, MenuItem, MenuTrigger, Popover } from 'react-aria-components';

export interface DocumentTab {
  readonly id: string;
  readonly title: string;
  readonly dirty?: boolean;
  readonly closable?: boolean;
}

export interface DocumentTabsProps {
  label: string;
  tabs: readonly DocumentTab[];
  activeId: string;
  onActivate: (id: string) => void;
  onClose: (id: string) => void;
  unsavedLabel: string;
  /** The name of the close button of a tab, "Close <title>". */
  closeLabel: (title: string) => string;
  /** The name of the button that lists every tab, shown when the tabs do not fit: "More tabs". */
  moreLabel: string;
}

/**
 * Tab strip: roving tabindex, `←/→` move, `Enter` opens, `Delete` closes (schil.md section 1).
 *
 * The tabs stay on one line. When they do not fit, the strip scrolls (the wheel, or the arrow keys,
 * which bring the tab with the focus into view), the selected tab is always brought into view, and a
 * button after the strip lists every tab in a menu.
 */
export function DocumentTabs({
  label,
  tabs,
  activeId,
  onActivate,
  onClose,
  unsavedLabel,
  closeLabel,
  moreLabel,
}: DocumentTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [overflow, setOverflow] = useState(false);

  /** Scrolls the strip, and only the strip, until the selected tab (with its cross) is in view. */
  const reveal = useCallback(() => {
    const list = listRef.current;
    const wrap = list?.querySelector<HTMLElement>('[data-selected="true"]');
    if (!list || !wrap) return;
    const l = list.getBoundingClientRect();
    const w = wrap.getBoundingClientRect();
    if (w.left < l.left) list.scrollLeft -= l.left - w.left;
    else if (w.right > l.right) list.scrollLeft += w.right - l.right;
  }, []);
  const measure = useCallback(() => {
    const list = listRef.current;
    if (list) setOverflow(list.scrollWidth > list.clientWidth + 1);
  }, []);

  // After every render: a tab was opened, closed or renamed, or the button came or went.
  useLayoutEffect(measure);
  // The selected tab comes into view when it changes, not when the focus walks along the tabs.
  const titles = tabs.map((t) => t.title).join('\n');
  useLayoutEffect(reveal, [reveal, activeId, titles, overflow]);
  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      measure();
      reveal();
    });
    observer.observe(list);
    return () => {
      observer.disconnect();
    };
  }, [measure, reveal]);
  const rovingId = tabs.some((t) => t.id === focusId) ? focusId : activeId;

  const focusTab = (id: string) => {
    setFocusId(id);
    listRef.current?.querySelector<HTMLElement>(`[data-tab-id="${id}"]`)?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, id: string, closable: boolean) => {
    const index = tabs.findIndex((t) => t.id === id);
    const go = (i: number) => {
      const t = tabs[(i + tabs.length) % tabs.length];
      if (t) focusTab(t.id);
    };
    switch (inlineKey(event)) {
      case 'ArrowRight':
        event.preventDefault();
        go(index + 1);
        break;
      case 'ArrowLeft':
        event.preventDefault();
        go(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        go(0);
        break;
      case 'End':
        event.preventDefault();
        go(tabs.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        onActivate(id);
        break;
      case 'Delete':
        if (closable) {
          event.preventDefault();
          onClose(id);
        }
        break;
    }
  };

  return (
    <div className="qe-doctabs-bar" data-overflow={overflow ? 'true' : undefined}>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        className="qe-doctabs"
        onWheel={(e) => {
          // A mouse wheel turns up and down; the strip runs left to right.
          if (Math.abs(e.deltaY) > Math.abs(e.deltaX))
            e.currentTarget.scrollLeft += isRtl(e.currentTarget) ? -e.deltaY : e.deltaY;
        }}
      >
        {tabs.map((tab) => {
          const selected = tab.id === activeId;
          return (
            <div
              key={tab.id}
              role="presentation"
              className="qe-doctab-wrap"
              data-selected={selected ? 'true' : undefined}
            >
              <div
                role="tab"
                id={`qe-doctab-${tab.id}`}
                aria-label={tab.dirty ? `${tab.title}, ${unsavedLabel}` : tab.title}
                aria-selected={selected}
                aria-keyshortcuts={tab.closable ? 'Delete' : undefined}
                aria-controls="qe-doc-panel"
                tabIndex={rovingId === tab.id ? 0 : -1}
                className="qe-doctab"
                title={tab.title}
                data-tab-id={tab.id}
                onKeyDown={(e) => {
                  onKeyDown(e, tab.id, tab.closable ?? false);
                }}
                onFocus={() => {
                  setFocusId(tab.id);
                }}
                onClick={() => {
                  onActivate(tab.id);
                }}
                onAuxClick={(e) => {
                  if (e.button === 1 && tab.closable) onClose(tab.id);
                }}
              >
                <span className="qe-doctab-title">{tab.title}</span>
                {tab.dirty ? (
                  <span aria-hidden="true" className="qe-doctab-dirty">
                    •
                  </span>
                ) : null}
              </div>
              {tab.closable ? (
                // The cross is for the mouse. The keyboard closes the tab with Delete on the tab itself
                // (`aria-keyshortcuts` says so): a button here would be a child of the tab list that is not
                // a tab, which a tab list does not allow (ARIA 1.2).
                <span
                  aria-hidden="true"
                  className="qe-doctab-close"
                  data-close-tab={tab.id}
                  title={closeLabel(tab.title)}
                  onClick={() => {
                    onClose(tab.id);
                  }}
                >
                  ×
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      {overflow ? (
        <MenuTrigger>
          <Button
            aria-label={moreLabel}
            className="qe-tbtn qe-doctabs-more"
            data-more-tabs
            preventFocusOnPress={true}
          >
            <span aria-hidden="true" className="qe-tbtn-caret">
              {'▾'}
            </span>
          </Button>
          <Popover className="qe-menu qe-menu-popover" placement="bottom end">
            <Menu
              aria-label={moreLabel}
              className="qe-menu-list"
              selectionMode="single"
              disallowEmptySelection
              selectedKeys={[activeId]}
              onAction={(key) => {
                // The menu gives the focus back to its button a frame after it closed; the tab that
                // opens then takes the focus from there.
                requestAnimationFrame(() => {
                  requestAnimationFrame(() => {
                    onActivate(String(key));
                  });
                });
              }}
            >
              {tabs.map((tab) => (
                <MenuItem
                  key={tab.id}
                  id={tab.id}
                  textValue={tab.dirty ? `${tab.title}, ${unsavedLabel}` : tab.title}
                  aria-label={tab.dirty ? `${tab.title}, ${unsavedLabel}` : tab.title}
                  className="qe-menuitem"
                >
                  <span className="qe-menuitem-check" aria-hidden="true">
                    {tab.id === activeId ? '●' : ''}
                  </span>
                  <span className="qe-menuitem-label">
                    {tab.title}
                    {tab.dirty ? ' •' : ''}
                  </span>
                </MenuItem>
              ))}
            </Menu>
          </Popover>
        </MenuTrigger>
      ) : null}
    </div>
  );
}
