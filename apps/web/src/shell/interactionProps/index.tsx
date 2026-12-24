import { conditionalChoices, kindOf, type EditChange } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { ReactNode } from 'react';
import { editorT } from '../editorTexts';
import type { Selected } from '../propsParts';
import { AnswerVisibility, hasTextAtoms } from '../template/AnswerVisibility';
import { choiceSections } from './choice';
import { mergeSections, type PanelSections } from '../panel/sections';
import { ScoringChoice } from './ScoringChoice';
import { extendedTextSections } from './extendedText';
import { inlineChoiceSections } from './inlineChoice';
import { textEntrySections } from './textEntry';
import { associateSections } from './associate';
import { matchSections } from './match';
import { gapMatchSections } from './gapMatch';
import { hottextSections } from './hottext';
// ---- 3c pci ----
import { pciSections } from './pci';
import { sliderSections } from './slider'; // ---- 3c slider ----
// ---- 3c media ----
import { drawingSections } from './drawing';
import { mediaSections } from './media';
import { uploadSections } from './upload';
// ---- 3b graphic ----
import { HotspotAccessibility, hotspotSections } from './graphicHotspot';
// ---- 3b point ----
import { positionSections } from './graphicPosition';
import { selectPointSections } from './graphicSelectPoint';
// ---- 3b order ----
import { GraphicAssociateAccessibility, graphicAssociateSections } from './graphicAssociate';
import { GraphicOrderAccessibility, graphicOrderSections } from './graphicOrder';
import { PointAccessibility } from './graphicPointA11y';
import { GraphicGapMatchAccessibility, graphicGapMatchSections } from './graphicGapMatch'; // ---- 3b graphic-gap ----
// ---- 3c endattempt ----
import { customSections } from './custom';
import { InteractionClasses } from './InteractionClasses';
import { endAttemptSections } from './endAttempt';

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
 * Kinds that are moved to the fixed sections (properties-opbouw.md section 2): the kind says what
 * goes in How students answer, Correct answer and points, Selected part and More; the shared
 * rows (layout classes, scoring, answers shown on a condition) are added below. Moving a kind is
 * adding it here; a kind not listed says it cannot be edited yet.
 */
const SECTION_PANELS: Record<string, (ctx: InteractionPropsContext) => PanelSections> = {
  'qti-choice-interaction': choiceSections,
  'qti-order-interaction': choiceSections,
  'qti-inline-choice-interaction': inlineChoiceSections,
  'qti-text-entry-interaction': textEntrySections,
  'qti-match-interaction': matchSections,
  'qti-associate-interaction': associateSections,
  'qti-gap-match-interaction': gapMatchSections,
  'qti-hottext-interaction': hottextSections,
  'qti-hotspot-interaction': hotspotSections,
  'qti-select-point-interaction': selectPointSections,
  'qti-position-object-stage': positionSections,
  'qti-graphic-order-interaction': graphicOrderSections,
  'qti-graphic-associate-interaction': graphicAssociateSections,
  'qti-graphic-gap-match-interaction': graphicGapMatchSections,
  'qti-extended-text-interaction': extendedTextSections,
  'qti-portable-custom-interaction': pciSections,
  'qti-slider-interaction': sliderSections,
  'qti-media-interaction': mediaSections,
  'qti-drawing-interaction': drawingSections,
  'qti-upload-interaction': uploadSections,
  'qti-end-attempt-interaction': endAttemptSections,
  'qti-custom-interaction': customSections,
};

/** Kinds whose own panel already holds the scoring choice (3c and extended text). */
const OWN_SCORING = new Set([
  // Scored per object, in its own Properties (positionSections, K5).
  'qti-position-object-stage',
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

function contextOf(sel: Selected, xml: XmlElement): InteractionPropsContext {
  const { node, editor, pos } = sel;
  return {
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
}

/** The element name of the question a node is (also for hottext and gap match), or `null`. */
export function interactionElementOf(node: PMNode): string | null {
  return xmlOf(node)?.name ?? null;
}

function xmlOf(node: PMNode): XmlElement | null {
  return (node.attrs['xml'] as XmlElement | null) ?? structuredXml(node);
}

/**
 * What an interaction puts in the sections of the tab Selection. A kind that is moved gives its
 * sections; a kind that is not moved yet comes back as `legacy`, drawn as it was.
 */
export function interactionPanel(sel: Selected): PanelSections | null {
  const { node } = sel;
  const xml = xmlOf(node);
  if (!xml) return null;
  const ctx = contextOf(sel, xml);
  const moved = SECTION_PANELS[xml.name];
  if (moved && kindOf(xml.name)) {
    return mergeSections(moved(ctx), {
      sections: {
        look: <InteractionClasses sel={sel} name={xml.name} bare />,
        correct: OWN_SCORING.has(xml.name) ? null : <ScoringChoice ctx={ctx} />,
        // ---- 6 template ---- answers shown only when a condition holds (ADR 0045)
        // Only for a question with answers that can be shown on a condition: else How students
        // answer would be an empty section (Place an object has nothing else there).
        answer:
          hasTextAtoms(node.type.name) ||
          (node.attrs['xml'] && conditionalChoices(xml).length > 0) ? (
            <AnswerVisibility ctx={ctx} />
          ) : null,
      },
    });
  }
  // A kind the editor cannot edit yet.
  return {
    sections: {},
    legacy: <p className="qe-empty">{editorT('page.props.interactionLater')}</p>,
  };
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
