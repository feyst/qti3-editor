import { useId, useState, type InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur'> & {
  value: string;
  /** Called with the trimmed text when the author leaves the field or presses Enter, if it changed. */
  onCommit: (text: string) => void;
  /** Why the text cannot be written (said next to the field), or null when it can. */
  problem?: (text: string) => string | null;
};

/**
 * A text field of the scoring view that writes on Enter and on leaving it, never per key (one
 * undo step per change). Enter keeps the focus where it is. A text with a problem is said next
 * to the field and not written; leaving the field puts the value back. The field follows the value
 * when it changes from outside (undo, another field).
 */
export function CommitInput({ value, onCommit, problem, ...rest }: Props) {
  const ids = useId();
  const [text, setText] = useState(value);
  // Follow a value that changes from outside during render, not in an effect (no extra pass).
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(value);
  }
  const why = problem ? problem(text) : null;
  const commit = () => {
    if (why !== null) return false;
    if (text.trim() !== value) onCommit(text.trim());
    return true;
  };
  return (
    <>
      <input
        type="text"
        {...rest}
        aria-invalid={why !== null}
        aria-describedby={why === null ? rest['aria-describedby'] : `${ids}-why`}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
        }}
        onBlur={() => {
          if (!commit()) setText(value);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit();
        }}
      />
      {why === null ? null : (
        <span className="qe-prop-hint qe-sc-bad" id={`${ids}-why`}>
          {why}
        </span>
      )}
    </>
  );
}
