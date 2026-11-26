import { useId, useState, type ReactNode } from 'react';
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

/** Collapsible form section; the number on the right says how many settings it holds. */
export function PropertySection({
  title,
  count,
  defaultOpen = true,
  children,
}: {
  title: string;
  count?: number;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className="qe-section">
      <h3 className="qe-section-head">
        <button
          type="button"
          className="qe-section-toggle"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => {
            setOpen(!open);
          }}
        >
          {open ? <IconChevronDown /> : <IconChevronRight />}
          <span className="qe-section-title">{title}</span>
          {count === undefined ? null : <span className="qe-section-count">{count}</span>}
        </button>
      </h3>
      <div id={bodyId} hidden={!open} className="qe-section-body">
        {children}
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
