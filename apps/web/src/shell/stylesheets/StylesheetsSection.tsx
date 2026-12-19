import { PropertySection } from '@qti3-editor/ui';
import type { Stylesheet } from '@qti3-editor/qti-model';
import { useState } from 'react';
import { editorT } from '../editorTexts';
import { StylesheetsEditor } from '../test/StylesheetsDialog';

/**
 * Properties › Stylesheets of an item or a shared text (`qti-stylesheet`, info§7.36): what the
 * sheets are, and a button that opens the same editor as Test › Style sheets…. The change is one
 * step of the owner (`onSave`); rows without a file are left out by qti-model `writeStylesheets`.
 */
export function StylesheetsSection({
  owner,
  sheets,
  onSave,
  onEdit,
}: {
  owner: 'item' | 'stimulus';
  sheets: readonly Stylesheet[];
  onSave: (rows: Stylesheet[]) => void;
  /** Opens the editor somewhere else (the item: Format › Item stylesheets…); without it the section opens its own. */
  onEdit?: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <PropertySection title={editorT('props.styles.title')}>
      {sheets.length === 0 ? (
        <p className="qe-empty">{editorT(`props.styles.${owner}.none`)}</p>
      ) : (
        <ul className="qe-styles-list" data-styles-list>
          {sheets.map((s, i) => (
            <li key={i}>{s.href}</li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className="qe-btn"
        data-control-id={`${owner}.css.edit`}
        onClick={() => {
          if (onEdit) onEdit();
          else setOpen(true);
        }}
      >
        {editorT('props.styles.edit')}
      </button>
      {open ? (
        <StylesheetsEditor
          initial={sheets}
          text={{
            title: editorT(`props.styles.${owner}.title`),
            intro: editorT(`props.styles.${owner}.intro`),
            none: editorT(`props.styles.${owner}.none`),
          }}
          idPrefix={`${owner}.css`}
          dialogId={`${owner}-stylesheets`}
          onSave={onSave}
          onClose={() => {
            setOpen(false);
          }}
        />
      ) : null}
    </PropertySection>
  );
}
