import {
  INTERACTION_CLASS_GROUPS,
  ORIENTATION_ELEMENTS,
  groupClassOf,
  orientationOf,
  withOrientation,
  withAttr,
  withGroupClass,
  type InteractionClassGroup,
} from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { CommitTextRow, Row, setAttrs, type Selected } from '../propsParts';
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
  const read = (name: string): string | undefined => (xml ? xml.attributes[name] : attrs?.[name]);
  const current = read('class');
  /** Writes attributes together, so one choice is one step; `null` removes. */
  const writeAttrs = (changes: Record<string, string | null>) => {
    if (xml) {
      setAttrs(editor, pos, {
        xml: Object.entries(changes).reduce((el, [k, v]) => withAttr(el, k, v), xml),
      });
    } else if (attrs) {
      const copy = { ...attrs };
      for (const [k, v] of Object.entries(changes)) {
        if (v === null) Reflect.deleteProperty(copy, k);
        else copy[k] = v;
      }
      setAttrs(editor, pos, { xmlAttrs: copy });
    }
  };
  // Choice and order: the class and the attribute `orientation` say the same (ADR 0011).
  const synced = (g: InteractionClassGroup): boolean =>
    g.id === 'orientation' && ORIENTATION_ELEMENTS.has(name);
  const set = (g: InteractionClassGroup, token: string | null) => {
    if (synced(g)) {
      const value =
        token === 'qti-orientation-horizontal'
          ? 'horizontal'
          : token === 'qti-orientation-vertical'
            ? 'vertical'
            : null;
      writeAttrs(withOrientation({ class: current }, value));
    } else writeAttrs({ class: withGroupClass(current, g, token) });
  };
  const heldOf = (g: InteractionClassGroup): string => {
    if (!synced(g)) return groupClassOf(current, g);
    const { value } = orientationOf({ class: current, orientation: read('orientation') });
    return value === '' ? '' : `qti-orientation-${value}`;
  };
  const hasWidth = name === 'qti-gap-match-interaction' || name === 'qti-order-interaction';
  const count = groups.filter((g) => heldOf(g) !== '').length;
  const rows = (
    <>
      {groups.map((g) => {
        const id = `ixclass.${g.id}` as ControlId;
        const label = text(`page.props.ixclass.${g.id}`);
        const hint =
          g.id === 'headerHidden' || g.id === 'gapPlacement' || g.id === 'inputControl'
            ? text(`page.props.ixclass.${g.id}Hint`)
            : undefined;
        const held = heldOf(g);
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
      {hasWidth ? (
        <CommitTextRow
          id="ix.choicesWidth"
          label={editorT('page.props.ixclass.choicesWidth')}
          hint={editorT('page.props.ixclass.choicesWidthHint')}
          value={read('data-choices-container-width') ?? ''}
          onChange={(v) => {
            const next = v.trim();
            // pixels: whole numbers only (info§5.57, §5.97)
            if (next === '' || /^[1-9]\d*$/.test(next))
              writeAttrs({ 'data-choices-container-width': next === '' ? null : next });
          }}
        />
      ) : null}
    </>
  );
  if (bare) return rows;
  return (
    <PropertySection
      title={editorT('page.props.ixclass.title')}
      count={count + (read('data-choices-container-width') ? 1 : 0)}
      defaultOpen={false}
    >
      {rows}
    </PropertySection>
  );
}
