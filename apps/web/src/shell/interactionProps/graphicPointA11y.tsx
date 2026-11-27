import { graphic } from '@qti3-editor/editor';
import { PropertySection } from '@qti3-editor/ui';
import { useTranslation } from 'react-i18next';
import { editorT } from '../editorTexts';
import { TextRow } from '../propsParts';
import type { InteractionPropsContext } from '.';
import { useGraphic } from './graphicShared';

// ---- 3b graphic ----

const STORES: Record<'select-point' | 'position-object', graphic.GraphicStore> = {
  'select-point': {
    read: (c) => graphic.readPointModel(c.xml, c.state),
    write: (_c, next) => {
      const { xml, key, state } = graphic.splitModel(next);
      return { xml, key, state };
    },
  },
  'position-object': {
    read: (c) => graphic.readPositionModel(c.xml, c.state),
    write: (c, next) => {
      const { xml, state } = graphic.splitPositionModel(next);
      return { xml, key: [], state: { ...c.state, ...state } };
    },
  },
};

/**
 * Accessibility tab of select point and position object. Reading order does not apply (the areas
 * are scoring areas, not choices); what does: the description of the picture, which a picture
 * students answer on never lacks (ALT-01, never "decorative"), and a screen reader label.
 */
export function PointAccessibility({
  ctx,
  kind,
}: {
  ctx: InteractionPropsContext;
  kind: 'select-point' | 'position-object';
}) {
  useTranslation();
  const g = useGraphic(ctx, 'qti-hotspot-choice', 'listed', { store: STORES[kind] });
  const { image } = g.model;
  const { editor } = ctx.sel;
  const label = ctx.xml.attributes['aria-label'] ?? '';
  return (
    <PropertySection title={editorT('editor.graphic.pprops.accessibility')} count={2}>
      <TextRow
        id="graphic.a11y.description"
        label={editorT('editor.graphic.props.description')}
        value={image.alt}
        hint={editorT('editor.graphic.props.descriptionNeeded')}
        onChange={(v) => {
          if (v.trim() === '') {
            editor.announce(editorT('editor.graphic.props.descriptionNeeded'));
            return;
          }
          g.commit(graphic.readModel(graphic.withImage(g.model.xml, { alt: v }), g.model.choice), {
            step: false,
          });
        }}
      />
      {kind === 'select-point' ? (
        <TextRow
          id="graphic.a11y.label"
          label={editorT('editor.graphic.pprops.screenReaderLabel')}
          value={label}
          onChange={(v) => {
            ctx.apply({
              xml: {
                ...ctx.xml,
                attributes:
                  v === ''
                    ? withoutLabel(ctx.xml.attributes)
                    : { ...ctx.xml.attributes, 'aria-label': v },
              },
            });
          }}
        />
      ) : null}
    </PropertySection>
  );
}

function withoutLabel(
  attributes: Record<string, string | undefined>,
): Record<string, string | undefined> {
  const out = { ...attributes };
  Reflect.deleteProperty(out, 'aria-label');
  return out;
}
