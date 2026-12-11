import { useState } from 'react';
import type { ControlId } from '../controls';
import { Row } from '../propsParts';

/**
 * A formula field in Properties that changes the item when it is left or Enter is pressed. The
 * caller checks the formula: an error stays under the field and nothing is written.
 */
export function FormulaRow({
  id,
  label,
  value,
  hint,
  placeholder,
  disabled = false,
  onCommit,
}: {
  id: ControlId;
  label: string;
  value: string;
  hint?: string | undefined;
  placeholder?: string;
  disabled?: boolean;
  /** Returns the error to show, or null when the formula was taken. */
  onCommit: (text: string) => string | null;
}) {
  const [draft, setDraft] = useState(value);
  const [shown, setShown] = useState(value);
  const [error, setError] = useState<string | null>(null);
  // A new value from outside (undo, another view) replaces the draft.
  if (shown !== value) {
    setShown(value);
    setDraft(value);
    setError(null);
  }
  const commit = () => {
    if (draft.trim() === value.trim()) return;
    setError(onCommit(draft));
  };
  return (
    <Row id={id} label={label} extra={{ ...(hint ? { hint } : {}), ...(error ? { error } : {}) }}>
      {(f) => (
        <input
          {...f}
          type="text"
          className="qe-input qe-tpl-formula"
          spellCheck={false}
          placeholder={placeholder}
          disabled={disabled}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            setError(null);
          }}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
          }}
        />
      )}
    </Row>
  );
}
