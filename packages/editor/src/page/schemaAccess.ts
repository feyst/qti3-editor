import type { MarkType, NodeType } from '@tiptap/pm/model';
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
