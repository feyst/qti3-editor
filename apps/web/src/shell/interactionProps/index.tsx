import { kindOf, type EditChange } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { ReactNode } from 'react';
import { PropertySection } from '@qti3-editor/ui';
import { editorT } from '../editorTexts';
import type { Selected } from '../propsParts';
import { AnswerVisibility, hasTextAtoms } from '../template/AnswerVisibility';
import { ChoiceProperties } from './choice';
import { ScoringChoice } from './ScoringChoice';
import { ExtendedTextProperties } from './extendedText';
import { InlineChoiceProperties } from './inlineChoice';
import { TextEntryProperties } from './textEntry';
import { AssociateProperties } from './associate';
import { MatchProperties } from './match';
import { GapMatchProperties } from './gapMatch';
import { HottextProperties } from './hottext';
// ---- 3c pci ----
import { PciProperties } from './pci';
import { SliderProperties } from './slider'; // ---- 3c slider ----
// ---- 3c media ----
import { DrawingProperties } from './drawing';
import { MediaProperties } from './media';
import { UploadProperties } from './upload';
// ---- 3b graphic ----
import { HotspotAccessibility, HotspotProperties } from './graphicHotspot';
// ---- 3b point ----
import { PositionProperties } from './graphicPosition';
import { SelectPointProperties } from './graphicSelectPoint';
// ---- 3b order ----
import { GraphicAssociateAccessibility, GraphicAssociateProperties } from './graphicAssociate';
import { GraphicOrderAccessibility, GraphicOrderProperties } from './graphicOrder';
import { PointAccessibility } from './graphicPointA11y';
import { GraphicGapMatchAccessibility, GraphicGapMatchProperties } from './graphicGapMatch'; // ---- 3b graphic-gap ----
// ---- 3c endattempt ----
import { CustomProperties } from './custom';
import { InteractionClasses } from './InteractionClasses';
import { EndAttemptProperties } from './endAttempt';

/** What a kind's Properties get: the object and one way to change it. */
export interface InteractionPropsContext {
  sel: Selected;
  xml: XmlElement;
  key: readonly string[];
  state: Readonly<Record<string, unknown>>;
  /** Applies a change as one transaction (the same change the rows on the page make). */
  apply: (change: EditChange) => void;
}

type PropsComponent = (props: { ctx: InteractionPropsContext }) => ReactNode;

/**
 * Properties per interaction element (interacties.md: How students answer · Correct answer ·
 * Look · This answer · Answer variable and more). A kind adds its panel here.
 */
const PANELS: Record<string, PropsComponent> = {
  'qti-inline-choice-interaction': InlineChoiceProperties,
  'qti-text-entry-interaction': TextEntryProperties,
  'qti-extended-text-interaction': ExtendedTextProperties,
  'qti-choice-interaction': ChoiceProperties,
  'qti-order-interaction': ChoiceProperties,
  'qti-match-interaction': MatchProperties,
  'qti-associate-interaction': AssociateProperties,
  'qti-gap-match-interaction': GapMatchProperties,
  'qti-hottext-interaction': HottextProperties,
  // ---- 3c pci ----
  'qti-portable-custom-interaction': PciProperties,
  'qti-slider-interaction': SliderProperties, // ---- 3c slider ----
  // ---- 3c media ----
  'qti-media-interaction': MediaProperties,
  'qti-drawing-interaction': DrawingProperties,
  'qti-upload-interaction': UploadProperties,
  // ---- 3b graphic ----
  'qti-hotspot-interaction': HotspotProperties,
  // ---- 3b point ----
  'qti-select-point-interaction': SelectPointProperties,
  'qti-position-object-stage': PositionProperties,
  // ---- 3b order ----
  'qti-graphic-order-interaction': GraphicOrderProperties,
  'qti-graphic-associate-interaction': GraphicAssociateProperties,
  'qti-graphic-gap-match-interaction': GraphicGapMatchProperties, // ---- 3b graphic-gap ----
  // ---- 3c endattempt ----
  'qti-end-attempt-interaction': EndAttemptProperties,
  'qti-custom-interaction': CustomProperties,
};

/** Kinds whose own panel already holds the scoring choice (3c and extended text). */
const OWN_SCORING = new Set([
  'qti-extended-text-interaction',
  'qti-portable-custom-interaction',
  'qti-slider-interaction',
  'qti-media-interaction',
  'qti-drawing-interaction',
  'qti-upload-interaction',
  'qti-end-attempt-interaction',
  'qti-custom-interaction',
]);

/** Gap match and hottext live in the page as text: their attributes stand in `xmlAttrs`. */
function structuredXml(node: PMNode): XmlElement | null {
  const names: Record<string, string> = {
    gap_match_interaction: 'qti-gap-match-interaction',
    hottext_interaction: 'qti-hottext-interaction',
  };
  const name = names[node.type.name];
  if (!name) return null;
  return {
    kind: 'element',
    name,
    prefix: null,
    ns: null,
    namespaces: {},
    attributes: node.attrs['xmlAttrs'] as Record<string, string>,
    children: [],
  };
}

export function InteractionProperties({ sel }: { sel: Selected }) {
  const { node, editor, pos } = sel;
  const xml = (node.attrs['xml'] as XmlElement | null) ?? structuredXml(node);
  if (!xml) return null;
  const Panel = PANELS[xml.name];
  if (!Panel || !kindOf(xml.name)) {
    return <p className="qe-empty">{editorT('page.props.interactionLater')}</p>;
  }
  const ctx: InteractionPropsContext = {
    sel,
    xml,
    key: (node.attrs['key'] as string[] | null) ?? [],
    state: (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {},
    apply: (change) => {
      const attrs: Record<string, unknown> = {};
      if (change.xml) attrs['xml'] = change.xml;
      if (change.key) attrs['key'] = change.key;
      if (change.state) attrs['editor'] = { ...(node.attrs['editor'] as object), ...change.state };
      editor.setNodeAttrs(pos, attrs);
      if (change.announce) editor.announce(change.announce);
    },
  };
  return (
    <>
      <Panel ctx={ctx} />
      <InteractionClasses sel={sel} name={xml.name} />
      {/* ---- 6 template ---- answers shown only when a condition holds (ADR 0045) */}
      {node.attrs['xml'] || hasTextAtoms(node.type.name) ? <AnswerVisibility ctx={ctx} /> : null}
      {OWN_SCORING.has(xml.name) ? null : (
        <PropertySection title={editorT('page.props.scoring.mode')} count={1} defaultOpen={false}>
          <ScoringChoice ctx={ctx} />
        </PropertySection>
      )}
    </>
  );
}

/** The Accessibility tab of an interaction that has its own (Reading order of the graphic kinds), or `null`. */
const ACCESSIBILITY: Record<string, PropsComponent> = {
  'qti-hotspot-interaction': HotspotAccessibility,
  // ---- 3b order ----
  'qti-graphic-order-interaction': GraphicOrderAccessibility,
  'qti-graphic-associate-interaction': GraphicAssociateAccessibility,
  'qti-graphic-gap-match-interaction': GraphicGapMatchAccessibility, // ---- 3b graphic-gap ----
  // ---- 3b graphic ----
  'qti-select-point-interaction': ({ ctx }) => <PointAccessibility ctx={ctx} kind="select-point" />,
  'qti-position-object-stage': ({ ctx }) => <PointAccessibility ctx={ctx} kind="position-object" />,
};

/** The interaction has its own Accessibility panel (`InteractionAccessibility` returns it). */
export function hasOwnAccessibility(node: Selected['node']): boolean {
  const xml = node.attrs['xml'] as XmlElement | null | undefined;
  return xml?.name !== undefined && xml.name in ACCESSIBILITY;
}

export function InteractionAccessibility({ sel }: { sel: Selected }): ReactNode {
  const { node, editor, pos } = sel;
  const xml = node.attrs['xml'] as XmlElement | null;
  const Panel = xml ? ACCESSIBILITY[xml.name] : undefined;
  if (!xml || !Panel) return null;
  const ctx: InteractionPropsContext = {
    sel,
    xml,
    key: (node.attrs['key'] as string[] | null) ?? [],
    state: (node.attrs['editor'] as Record<string, unknown> | undefined) ?? {},
    apply: (change) => {
      const attrs: Record<string, unknown> = {};
      if (change.xml) attrs['xml'] = change.xml;
      if (change.key) attrs['key'] = change.key;
      if (change.state) attrs['editor'] = { ...(node.attrs['editor'] as object), ...change.state };
      editor.setNodeAttrs(pos, attrs);
      if (change.announce) editor.announce(change.announce);
    },
  };
  return <Panel ctx={ctx} />;
}
