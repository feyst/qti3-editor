import { useRef, useState, type KeyboardEvent } from 'react';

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
}

/** Tab strip: roving tabindex, `←/→` move, `Enter` opens, `Delete` closes (schil.md section 1). */
export function DocumentTabs({
  label,
  tabs,
  activeId,
  onActivate,
  onClose,
  unsavedLabel,
  closeLabel,
}: DocumentTabsProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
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
    switch (event.key) {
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
    <div ref={listRef} role="tablist" aria-label={label} className="qe-doctabs">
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
  );
}
