import type { PageEditor } from '@qti3-editor/editor';
import { PropertyRow, type FieldA11y } from '@qti3-editor/ui';
import type { Node as PMNode } from '@tiptap/pm/model';
import { NodeSelection } from '@tiptap/pm/state';
import { useState, type ReactNode } from 'react';
import { qtiName, type ControlId } from './controls';
import { useShellState } from './context';

/** The node the page selection is on (read fresh from the editor state). */
export interface Selected {
  editor: PageEditor;
  node: PMNode;
  pos: number;
}

/**
 * Sets attributes in one transaction. `setNodeMarkup` on a selected atom (a picture) turns the
 * selection into a text selection; the panel would then lose the node, so it is selected again.
 */
export function setAttrs(editor: PageEditor, pos: number, attrs: Record<string, unknown>): void {
  const before = editor.view.state.selection;
  if (!editor.setNodeAttrs(pos, attrs)) return;
  const { state } = editor.view;
  if (
    before instanceof NodeSelection &&
    before.from === pos &&
    !(state.selection instanceof NodeSelection)
  ) {
    editor.view.dispatch(state.tr.setSelection(NodeSelection.create(state.doc, pos)));
  }
}

export function Row({
  id,
  label,
  extra,
  children,
}: {
  id: ControlId;
  label: string;
  extra?: { hint?: string; error?: string };
  children: (f: FieldA11y) => ReactNode;
}) {
  const show = useShellState((s) => s.showQtiNames);
  return (
    <PropertyRow
      controlId={id}
      label={label}
      qtiName={qtiName(id)}
      showQtiName={show}
      {...(extra?.hint ? { hint: extra.hint } : {})}
      {...(extra?.error ? { error: extra.error } : {})}
    >
      {children}
    </PropertyRow>
  );
}

/**
 * A text field that changes the item only when it is left or Enter is pressed, for values that
 * load something (a picture address): no request for every half-typed value (user test #6).
 */
export function CommitTextRow({
  id,
  label,
  value,
  onChange,
  hint,
}: {
  id: ControlId;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}) {
  const [draft, setDraft] = useState(value);
  // A new value from outside (undo, another view) replaces the draft.
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setDraft(value);
  }
  const commit = () => {
    if (draft !== value) onChange(draft);
  };
  return (
    <Row id={id} label={label} {...(hint ? { extra: { hint } } : {})}>
      {(f) => (
        <input
          {...f}
          type="text"
          className="qe-input"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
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

export function TextRow({
  id,
  label,
  value,
  onChange,
  hint,
}: {
  id: ControlId;
  label: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}) {
  return (
    <Row id={id} label={label} {...(hint ? { extra: { hint } } : {})}>
      {(f) => (
        <input
          {...f}
          type="text"
          className="qe-input"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
          }}
        />
      )}
    </Row>
  );
}

/**
 * The two messages a player shows when the student chooses too few or too many
 * (`data-min-selections-message`, `data-max-selections-message`, info§5.30.5 and following).
 */
export function MessageRows({
  few,
  many,
  values,
  onChange,
  labels,
}: {
  few: ControlId;
  many: ControlId;
  values: { readonly few: string; readonly many: string };
  onChange: (
    name: 'data-min-selections-message' | 'data-max-selections-message',
    v: string,
  ) => void;
  labels: { readonly few: string; readonly many: string };
}) {
  return (
    <>
      <TextRow
        id={few}
        label={labels.few}
        value={values.few}
        onChange={(v) => {
          onChange('data-min-selections-message', v);
        }}
      />
      <TextRow
        id={many}
        label={labels.many}
        value={values.many}
        onChange={(v) => {
          onChange('data-max-selections-message', v);
        }}
      />
    </>
  );
}
