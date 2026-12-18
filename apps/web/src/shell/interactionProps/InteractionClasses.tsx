import {
  INTERACTION_CLASS_GROUPS,
  groupClassOf,
  withAttr,
  withGroupClass,
  type InteractionClassGroup,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { Row, setAttrs, type Selected } from '../propsParts';
import type { ControlId } from '../controls';

const text = (key: string): string => editorT(key);

/**
 * Properties > Layout classes of an interaction (vocab§1.2): the classes of the shared vocabulary
 * that belong to this interaction, one choice per group. Only what the vocabulary names for it is
 * offered; any other class stays in the free class field of Attributes.
 */
export function InteractionClasses({
  sel,
  name,
  bare = false,
}: {
  sel: Selected;
  name: string;
  /** Only the rows: the caller draws them in the section Look. */
  bare?: boolean;
}) {
  useTranslation();
  const groups = INTERACTION_CLASS_GROUPS[name];
  if (!groups) return null;
  const { node, editor, pos } = sel;
  const xml = node.attrs['xml'] as XmlElement | null | undefined;
  const attrs = node.attrs['xmlAttrs'] as Record<string, string> | undefined;
  const current = xml ? xml.attributes['class'] : attrs?.['class'];
  const write = (next: string | null) => {
    if (xml) {
      setAttrs(editor, pos, { xml: withAttr(xml, 'class', next) });
    } else if (attrs) {
      const copy = { ...attrs };
      if (next === null) Reflect.deleteProperty(copy, 'class');
      else copy['class'] = next;
      setAttrs(editor, pos, { xmlAttrs: copy });
    }
  };
  const set = (g: InteractionClassGroup, token: string | null) => {
    write(withGroupClass(current, g, token));
  };
  const count = groups.filter((g) => groupClassOf(current, g) !== '').length;
  const rows = (
    <>
      {groups.map((g) => {
        const id = `ixclass.${g.id}` as ControlId;
        const label = text(`page.props.ixclass.${g.id}`);
        const hint =
          g.id === 'headerHidden' || g.id === 'gapPlacement' || g.id === 'inputControl'
            ? text(`page.props.ixclass.${g.id}Hint`)
            : undefined;
        const held = groupClassOf(current, g);
        return (
          <Row key={g.id} id={id} label={label} {...(hint ? { extra: { hint } } : {})}>
            {(f) =>
              g.kind === 'flag' ? (
                <input
                  {...f}
                  type="checkbox"
                  className="qe-checkbox"
                  checked={held !== ''}
                  onChange={(e) => {
                    set(g, e.target.checked ? (g.tokens[0] ?? null) : null);
                  }}
                />
              ) : (
                <select
                  {...f}
                  className="qe-input"
                  value={held}
                  onChange={(e) => {
                    set(g, e.target.value === '' ? null : e.target.value);
                  }}
                >
                  <option value="">{editorT('page.props.ixclass.notSet')}</option>
                  {g.tokens.map((t) => (
                    <option key={t} value={t}>
                      {text(`page.props.ixclass.value.${t}`)}
                    </option>
                  ))}
                </select>
              )
            }
          </Row>
        );
      })}
    </>
  );
  if (bare) return rows;
  return (
    <PropertySection title={editorT('page.props.ixclass.title')} count={count} defaultOpen={false}>
      {rows}
    </PropertySection>
  );
}
