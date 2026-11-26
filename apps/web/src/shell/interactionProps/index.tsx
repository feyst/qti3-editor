import { kindOf, type EditChange } from '@qti3-editor/editor';
import type { XmlElement } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import type { ReactNode } from 'react';
import { editorT } from '../editorTexts';
import type { Selected } from '../propsParts';
import { ChoiceProperties } from './choice';
import { ExtendedTextProperties } from './extendedText';
import { InlineChoiceProperties } from './inlineChoice';
import { TextEntryProperties } from './textEntry';
import { AssociateProperties } from './associate';
import { MatchProperties } from './match';
import { GapMatchProperties } from './gapMatch';
import { HottextProperties } from './hottext';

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
};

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
  return <Panel ctx={ctx} />;
}
