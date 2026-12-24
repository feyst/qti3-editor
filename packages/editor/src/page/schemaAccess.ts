import type { XmlElement, XmlNode } from '@qti3-editor/qti-model';
import type { MarkType, Node as PMNode, NodeType } from '@tiptap/pm/model';
import { schema } from './schema';

/** A node type of the page schema by name; throws for a name the schema does not have. */
export function nodeType(name: string): NodeType {
  const type = schema.nodes[name];
  if (!type) throw new Error(`Unknown node type "${name}"`);
  return type;
}

/** A mark type of the page schema by name; throws for a name the schema does not have. */
export function markType(name: string): MarkType {
  const type = schema.marks[name];
  if (!type) throw new Error(`Unknown mark type "${name}"`);
  return type;
}

/**
 * The QTI element a node keeps in `xml`, or `null`. An opaque node may keep a comment or a processing
 * instruction there (no name, no attributes): whatever walks over all nodes of the page asks here.
 */
export function elementOf(node: PMNode): XmlElement | null {
  const xml = node.attrs['xml'] as XmlNode | null | undefined;
  return xml?.kind === 'element' ? xml : null;
}
