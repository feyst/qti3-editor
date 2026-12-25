import { altStateOf, asDecorative, asNeedsDescription, withDescription } from '@qti3-editor/editor';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { Row, setAttrs, type Selected } from '../propsParts';
import type { Doc } from '../store';

/**
 * The alt text panel of a picture (ADR 0043; kaart.md "Overige haken"): the description, "decorative"
 * and the long description. Three states, all written as `alt` (ADR 0019): a description, `alt=""` with
 * the marker `data-qte-needs-description` (ALT-01), or `alt=""` as a deliberate decorative picture.
 */
export function AltTextPanel({
  sel,
  doc,
  inPopup = false,
}: {
  sel: Selected;
  doc: Doc;
  /** The long description is set in a dialog of the item page. */
  inPopup?: boolean;
}) {
  const { store } = useShell();
  const alt = (sel.node.attrs['alt'] as string | null) ?? '';
  const state = altStateOf(sel.node.attrs);
  const decorative = state === 'decorative';
  return (
    <>
      <Row
        id="page.image.description"
        label={editorT('page.props.description')}
        {...(state === 'needs' ? { extra: { error: editorT('page.props.altRequired') } } : {})}
      >
        {(f) => (
          <textarea
            {...f}
            className="qe-input"
            rows={3}
            disabled={decorative}
            value={alt}
            onChange={(e) => {
              setAttrs(sel.editor, sel.pos, { ...withDescription(e.target.value) });
            }}
          />
        )}
      </Row>
      <Row
        id="page.image.decorative"
        label={editorT('page.props.decorative')}
        extra={{ hint: editorT('page.a11y.alt.decorativeHelp') }}
      >
        {(f) => (
          <input
            {...f}
            type="checkbox"
            className="qe-checkbox"
            checked={decorative}
            onChange={(e) => {
              setAttrs(sel.editor, sel.pos, {
                ...(e.target.checked ? asDecorative() : asNeedsDescription()),
              });
            }}
          />
        )}
      </Row>
      {inPopup ? null : (
        <Row
          id="page.image.longDescriptionOpen"
          label={editorT('page.a11y.alt.longDescription')}
          extra={{ hint: editorT('page.a11y.alt.longDescriptionHint') }}
        >
          {(f) => (
            <button
              {...f}
              type="button"
              className="qe-btn"
              onClick={() => {
                store.getState().update(doc.id, (d) => {
                  d.page.dialog = { kind: 'longDescription', pos: sel.pos };
                });
              }}
            >
              {editorT('page.a11y.alt.longDescription')}
            </button>
          )}
        </Row>
      )}
    </>
  );
}
