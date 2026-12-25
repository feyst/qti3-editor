import { inlineKey } from '@qti3-editor/ui';
import { useLayoutEffect, useRef, type FocusEvent } from 'react';

/**
 * Single-line editable text for the placeholder page (the real document plane is design
 * step 2). Plain text only, uncontrolled DOM that is synced from `value` when it differs.
 */
export function EditableText({
  fieldId,
  value,
  label,
  placeholder,
  className,
  onChange,
  onBlur,
}: {
  fieldId: string;
  value: string;
  label: string;
  placeholder: string;
  className?: string;
  onChange: (value: string) => void;
  onBlur?: (event: FocusEvent<HTMLElement>) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && el.textContent !== value) el.textContent = value;
  }, [value]);
  return (
    <div
      ref={ref}
      role="textbox"
      aria-label={label}
      aria-multiline="false"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck
      tabIndex={0}
      data-field-id={fieldId}
      data-placeholder={placeholder}
      className={`qe-editable${className ? ` ${className}` : ''}`}
      onInput={(e) => {
        onChange(e.currentTarget.textContent);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          return;
        }
        // The caret walks from field to field (schil.md section 2): down or right at the end
        // goes to the next field, up or left at the start to the previous one.
        if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
        const el = e.currentTarget;
        const text = el.textContent;
        const selection = document.getSelection();
        if (!selection?.isCollapsed) return;
        const before = document.createRange();
        before.selectNodeContents(el);
        before.setEnd(selection.anchorNode ?? el, selection.anchorOffset);
        const offset = before.toString().length;
        const key = inlineKey(e);
        const forward = key === 'ArrowDown' || (key === 'ArrowRight' && offset >= text.length);
        const backward = key === 'ArrowUp' || (key === 'ArrowLeft' && offset === 0);
        if (!forward && !backward) return;
        const fields = [
          ...(el.closest('#qe-doc-panel')?.querySelectorAll<HTMLElement>('[data-field-id]') ?? []),
        ];
        const target = fields[fields.indexOf(el) + (forward ? 1 : -1)];
        if (!target) return;
        e.preventDefault();
        target.focus();
        const range = document.createRange();
        range.selectNodeContents(target);
        range.collapse(!forward ? false : true);
        selection.removeAllRanges();
        selection.addRange(range);
      }}
      onBlur={onBlur}
    />
  );
}
