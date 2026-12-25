import { elementNameOf, type PageEditor } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import type { Mark } from '@tiptap/pm/model';
import { useState } from 'react';
import type { ControlId } from '../controls';
import { editorT } from '../editorTexts';
import { Row } from '../propsParts';
import { ARIA_SUBSET, MARK_ATTRIBUTES } from './inner';
import { AttributeRows, writeMark } from './SharedAttributes';

/**
 * Style names of the formatting at the cursor, and for a span the ARIA subset too (ADR 0074 G1).
 * Language and direction are set on the words themselves (a span, bdi, bdo).
 */

/** The marks of table G; underline and keyword are a style class of their own. */
const ELEMENTS: ReadonlySet<string> = new Set(
  'a abbr acronym b big cite code dfn em i kbd q samp small span strong sub sup tt var'.split(' '),
);

const elementOf = (mark: Mark): string | undefined =>
  elementNameOf({ type: mark.type, attrs: mark.attrs, isMark: true });

export function MarkSharedAttributes({ editor }: { editor: PageEditor }) {
  const [which, setWhich] = useState(0);
  const { $from } = editor.view.state.selection;
  const marks = $from.marks().filter((m) => {
    if (m.type.name === 'underline' || m.type.name === 'keyword') return false;
    return ELEMENTS.has(elementOf(m) ?? '');
  });
  const index = which < marks.length ? which : 0;
  const mark = marks[index];
  if (!mark) return null;
  return (
    <div className="qe-contents" data-mark-attributes>
      <PropertySection title={editorT('page.attr.mark')} defaultOpen={false}>
        {marks.length > 1 ? (
          <Row id={'page.attr.scope' as ControlId} label={editorT('page.attr.scope')}>
            {(f) => (
              <select
                {...f}
                className="qe-input"
                value={index}
                onChange={(e) => {
                  setWhich(Number(e.target.value));
                }}
              >
                {marks.map((m, i) => (
                  <option key={m.type.name} value={i}>
                    {elementOf(m)}
                  </option>
                ))}
              </select>
            )}
          </Row>
        ) : null}
        <AttributeRows
          key={`${mark.type.name}-${String($from.pos)}`}
          object={{ type: mark.type, attrs: mark.attrs, isMark: true }}
          write={(patch) => {
            writeMark(editor, mark, patch);
          }}
          covered={(name) =>
            !MARK_ATTRIBUTES.has(name) &&
            !(mark.type.name === 'span_attrs' && ARIA_SUBSET.has(name))
          }
        />
      </PropertySection>
    </div>
  );
}
