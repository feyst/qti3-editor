import { useState } from 'react';
import type { ControlId } from '../controls';
import { Row } from '../propsParts';

/**
 * A text row for a value that must have a certain shape (a media type, a length). The typed text
 * is kept as typed; it only goes into the item when it is valid, and the row says what is wrong
 * until then. `optional` lets an empty value through (it takes the attribute away).
 */
export function CheckedRow({
  id,
  label,
  value,
  valid,
  error,
  hint,
  optional = true,
  onCommit,
}: {
  id: ControlId;
  label: string;
  value: string;
  valid: (v: string) => boolean;
  error: string;
  hint?: string;
  optional?: boolean;
  onCommit: (v: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  // A new value from outside (undo, another object) replaces the draft.
  if (seen !== value) {
    setSeen(value);
    setDraft(value);
  }
  const ok = draft.trim() === '' ? optional : valid(draft);
  return (
    <Row id={id} label={label} {...(!ok ? { extra: { error } } : hint ? { extra: { hint } } : {})}>
      {(f) => (
        <input
          {...f}
          type="text"
          className="qe-input"
          value={draft}
          onChange={(e) => {
            const v = e.target.value;
            setDraft(v);
            if (v.trim() === '' ? optional : valid(v)) onCommit(v);
          }}
        />
      )}
    </Row>
  );
}
