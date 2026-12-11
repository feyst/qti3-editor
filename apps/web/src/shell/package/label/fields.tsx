import { PropertyRow, type FieldA11y } from '@qti3-editor/ui';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useShellState } from '../../context';
import { CONTROLS, type ControlId } from '../../controls';

/**
 * The small controls of the label: a row of the properties kind (label, control, hint or error,
 * the XSD name under "Show QTI names"), a text that is committed as it is typed and keeps the
 * author's own text while the field has focus, and a choice list.
 */
export function Row({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: ControlId;
  label: string;
  hint?: string;
  error?: string;
  children: (f: FieldA11y) => ReactNode;
}) {
  const show = useShellState((s) => s.showQtiNames);
  return (
    <PropertyRow
      controlId={id}
      label={label}
      qtiName={CONTROLS[id].xsdPath}
      showQtiName={show}
      {...(hint ? { hint } : {})}
      {...(error ? { error } : {})}
    >
      {children}
    </PropertyRow>
  );
}

/**
 * Draft of a text field: follows `value` (undo, another view) while the field does not have focus;
 * while it has, the text stays what the author typed, also when the model writes it differently.
 */
export function useDraft(value: string) {
  const [draft, setDraft] = useState(value);
  const focused = useRef(false);
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
    if (!focused.current) setDraft(value);
  }, [value]);
  return {
    draft,
    set: setDraft,
    onFocus: () => {
      focused.current = true;
    },
    onBlur: () => {
      focused.current = false;
      setDraft(latest.current);
    },
  };
}

export interface TextFieldProps {
  id: ControlId;
  label: string;
  value: string;
  /** Called with every change; returns an error text when the value is refused (it is then not written). */
  commit: (value: string) => string | undefined;
  hint?: string;
  placeholder?: string;
  multiline?: boolean;
  list?: string;
  /** Overrides the DOM id (several rows with the same control id, for example one per goal). */
  domId?: string;
  describedBy?: string;
  inputRef?: (el: HTMLElement | null) => void;
}

export function TextField(props: TextFieldProps) {
  const d = useDraft(props.value);
  const [error, setError] = useState<string | undefined>(undefined);
  const change = (v: string) => {
    d.set(v);
    setError(props.commit(v));
  };
  return (
    <Row
      id={props.id}
      label={props.label}
      {...(props.hint ? { hint: props.hint } : {})}
      {...(error ? { error } : {})}
    >
      {(f) => {
        const common = {
          ...f,
          ...(props.domId ? { 'data-field-key': props.domId } : {}),
          className: 'qe-input',
          value: d.draft,
          onFocus: d.onFocus,
          onBlur: () => {
            setError(undefined);
            d.onBlur();
          },
          ...(props.placeholder ? { placeholder: props.placeholder } : {}),
          spellCheck: false,
          autoComplete: 'off',
          ref: props.inputRef,
        };
        return props.multiline ? (
          <textarea
            {...common}
            rows={2}
            onChange={(e) => {
              change(e.target.value);
            }}
          />
        ) : (
          <input
            {...common}
            type="text"
            {...(props.list ? { list: props.list } : {})}
            onChange={(e) => {
              change(e.target.value);
            }}
          />
        );
      }}
    </Row>
  );
}

export interface SelectFieldProps {
  id: ControlId;
  label: string;
  value: string;
  options: ReadonlyArray<readonly [string, string]>;
  commit: (value: string) => void;
  hint?: string;
}

export function SelectField(props: SelectFieldProps) {
  return (
    <Row id={props.id} label={props.label} {...(props.hint ? { hint: props.hint } : {})}>
      {(f) => (
        <select
          {...f}
          className="qe-input"
          value={props.value}
          onChange={(e) => {
            props.commit(e.target.value);
          }}
        >
          {props.options.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </select>
      )}
    </Row>
  );
}
