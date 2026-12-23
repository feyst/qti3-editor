import {
  type Ref,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { SearchHit, SearchIndex } from '../commands/search';
import { focusFallback } from '../focus/restore';
import { IconSearch } from './Icons';

export interface CommandSearchHandle {
  /** Alt+Q: remember where focus was and focus the search field. */
  focusSearch: () => void;
}

export interface CommandSearchProps {
  index: SearchIndex;
  /** Accessible name of the field: "Search commands and settings". */
  label: string;
  placeholder: string;
  noResults: string;
  plannedLabel: string;
  kindLabel: (kind: SearchHit['kind']) => string;
  /** Live-region text for the result count, e.g. "3 results". */
  resultCount: (n: number) => string;
  /** View › Show QTI names: only then a hit shows its QTI name (a query still finds it by it). */
  showQtiNames?: boolean;
  ref?: Ref<CommandSearchHandle>;
}

/**
 * `Alt+Q` search for commands and settings: a combobox with a listbox. A hit on a QTI name
 * ranks first. `Enter` moves focus to the target of the hit; `Esc` goes back to where the
 * user was.
 */
export function CommandSearch({
  index,
  label,
  placeholder,
  noResults,
  plannedLabel,
  kindLabel,
  resultCount,
  showQtiNames = false,
  ref,
}: CommandSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const returnRef = useRef<HTMLElement | null>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  // Re-run the search when sources are (un)registered.
  useSyncExternalStore(index.subscribe, index.getVersion);
  const hits = query.trim() === '' ? [] : index.search(query);

  const rememberReturn = () => {
    const el = document.activeElement;
    if (el instanceof HTMLElement && el !== document.body && el !== inputRef.current)
      returnRef.current = el;
  };

  useImperativeHandle(ref, () => ({
    focusSearch() {
      rememberReturn();
      inputRef.current?.focus();
      inputRef.current?.select();
    },
  }));

  const close = (restore: boolean) => {
    setOpen(false);
    setQuery('');
    const target = returnRef.current;
    returnRef.current = null;
    if (restore) {
      if (target?.isConnected) target.focus();
      else focusFallback();
    }
  };

  const choose = (hit: SearchHit | undefined) => {
    if (!hit || hit.disabled) return;
    setOpen(false);
    setQuery('');
    // The command starts from where the author was, not from the search field: a dialog that it
    // opens gives the focus back to its opener, and that must not be the search field (typing
    // right after the dialog would go into it).
    const origin = returnRef.current;
    returnRef.current = null;
    if (origin?.isConnected) origin.focus();
    hit.perform();
  };

  const activeHit = hits[active];
  const activeId = open && activeHit ? `${listId}-opt-${String(active)}` : undefined;

  return (
    <div role="search" className="qe-search">
      <IconSearch className="qe-icon qe-search-icon" />
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-label={label}
        aria-expanded={open && query.trim() !== ''}
        aria-controls={listId}
        aria-activedescendant={activeId}
        aria-autocomplete="list"
        autoComplete="off"
        spellCheck={false}
        placeholder={placeholder}
        className="qe-search-input"
        data-control-id="shell.search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => {
          rememberReturn();
        }}
        onBlur={(e) => {
          if (!e.currentTarget.parentElement?.contains(e.relatedTarget)) {
            setOpen(false);
            setQuery('');
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setOpen(true);
            setActive((a) => Math.min(a + 1, Math.max(hits.length - 1, 0)));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            choose(activeHit);
          } else if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close(true);
          }
        }}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        className="qe-search-list"
        hidden={!(open && query.trim() !== '')}
      >
        {hits.map((hit, i) => (
          <li
            key={`${hit.kind}:${hit.id}`}
            id={`${listId}-opt-${String(i)}`}
            role="option"
            aria-selected={i === active}
            aria-disabled={hit.disabled ? 'true' : undefined}
            className="qe-search-opt"
            onMouseDown={(e) => {
              e.preventDefault();
            }}
            onClick={() => {
              choose(hit);
            }}
          >
            <span className="qe-search-opt-label">{hit.label}</span>
            {hit.planned ? <span className="qe-menuitem-tag">{plannedLabel}</span> : null}
            <span className="qe-search-opt-detail">
              {kindLabel(hit.kind)}
              {hit.detail ? ` · ${hit.detail}` : ''}
              {showQtiNames && hit.qtiNames?.[0] ? ` · ` : ''}
              {showQtiNames && hit.qtiNames?.[0] ? (
                <code className="qe-qtiname">{hit.qtiNames[0]}</code>
              ) : null}
            </span>
            {hit.shortcut ? <span className="qe-menuitem-shortcut">{hit.shortcut}</span> : null}
          </li>
        ))}
        {hits.length === 0 && query.trim() !== '' ? (
          <li className="qe-search-empty" role="presentation">
            {noResults}
          </li>
        ) : null}
      </ul>
      <div role="status" className="qe-sr">
        {open && query.trim() !== '' ? resultCount(hits.length) : ''}
      </div>
    </div>
  );
}
