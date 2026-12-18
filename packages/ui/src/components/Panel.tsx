import {
  createContext,
  useContext,
  useId,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { IconChevronDown, IconChevronRight } from './Icons';

/** Panel title bar (26 px, 14 px / 600) with optional actions on the right. */
export function PanelHeader({
  title,
  titleId,
  actions,
}: {
  title: string;
  titleId?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="qe-panelhead">
      <h2 id={titleId} className="qe-panelhead-title">
        {title}
      </h2>
      {actions ? <div className="qe-panelhead-actions">{actions}</div> : null}
    </div>
  );
}

/** Which sections (by `sectionId`) are open; shared by every kind, so a choice outlives the selection. */
const openState = new Map<string, boolean>();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
/** Forgets what was opened or closed (tests). */
export function resetSectionState(): void {
  openState.clear();
  for (const l of listeners) l();
}

/** A section inside a section (Attributes in More) gets a heading one level lower. */
const NestedSectionContext = createContext(false);

/**
 * Collapsible form section. It has no counter: a section that differs from the defaults can say
 * so with `changed`, a plain word that a screen reader reads like any other. With a `sectionId`
 * the open state is remembered for every selection (per section, not per kind).
 */
export function PropertySection({
  title,
  sectionId,
  changed = false,
  changedLabel,
  defaultOpen = true,
  children,
}: {
  title: string;
  /** Remembers the open state under this id for all kinds. */
  sectionId?: string;
  changed?: boolean;
  /** The word shown behind the title when `changed` (translated by the caller). */
  changedLabel?: string;
  /** Ignored: sections show no counters. Kept so existing callers compile; remove it where you touch a caller. */
  count?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [local, setLocal] = useState(defaultOpen);
  const kept = useSyncExternalStore(
    subscribe,
    () => (sectionId === undefined ? undefined : openState.get(sectionId)),
    () => undefined,
  );
  const open = sectionId === undefined ? local : (kept ?? defaultOpen);
  const nested = useContext(NestedSectionContext);
  const bodyId = useId();
  const Heading = nested ? 'h4' : 'h3';
  return (
    <section
      className="qe-section"
      data-section-id={sectionId}
      data-nested={nested ? 'true' : undefined}
    >
      <Heading className="qe-section-head">
        <button
          type="button"
          className="qe-section-toggle"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => {
            if (sectionId === undefined) {
              setLocal(!open);
            } else {
              openState.set(sectionId, !open);
              for (const l of listeners) l();
            }
          }}
        >
          {open ? <IconChevronDown /> : <IconChevronRight />}
          <span className="qe-section-title">{title}</span>
          {changed && changedLabel ? (
            <span className="qe-section-changed">{changedLabel}</span>
          ) : null}
        </button>
      </Heading>
      <div id={bodyId} hidden={!open} className="qe-section-body">
        <NestedSectionContext.Provider value>{children}</NestedSectionContext.Provider>
      </div>
    </section>
  );
}

export interface FieldA11y {
  id: string;
  'aria-describedby': string | undefined;
  'aria-invalid': true | undefined;
  'data-control-id': string;
}

/**
 * One property per row: label on the left, control on the right. The QTI name sits under the
 * label only while "Show QTI names" is on. `controlId` is stable and listed in the coverage
 * matrix; `qtiName` is the XSD attribute or element this control sets.
 */
export function PropertyRow({
  controlId,
  label,
  qtiName,
  showQtiName = false,
  hint,
  error,
  children,
}: {
  controlId: string;
  label: string;
  qtiName?: string;
  showQtiName?: boolean;
  hint?: string;
  error?: string;
  children: (field: FieldA11y) => ReactNode;
}) {
  const uid = useId();
  const id = `${uid}-field`;
  const noteId = `${uid}-note`;
  const hasNote = Boolean(error ?? hint);
  return (
    <div className="qe-prop" data-invalid={error ? 'true' : undefined}>
      <div className="qe-prop-label">
        <label htmlFor={id}>{label}</label>
        {showQtiName && qtiName ? <code className="qe-qtiname">{qtiName}</code> : null}
      </div>
      <div className="qe-prop-control">
        {children({
          id,
          'aria-describedby': hasNote ? noteId : undefined,
          'aria-invalid': error ? true : undefined,
          'data-control-id': controlId,
        })}
        {hasNote ? (
          <p id={noteId} className={error ? 'qe-prop-error' : 'qe-prop-hint'}>
            {error ?? hint}
          </p>
        ) : null}
      </div>
    </div>
  );
}
