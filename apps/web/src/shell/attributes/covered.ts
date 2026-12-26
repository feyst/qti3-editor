/**
 * Which shared attributes another row of Properties already sets for an object, so the shared
 * attributes section leaves them out and no attribute has two rows. This mirrors what
 * `PageProperties` (Advanced: id, label, direction; Language; Style names) and `PageAccessibility`
 * (role, `aria-*`, keep out of read-aloud, catalog) render for the node type.
 */
export interface HostRows {
  /** The node type (`paragraph`, `interaction`, ...). */
  readonly type: string;
  /** Properties shows the Language row. */
  readonly hasLanguage: boolean;
  /** A gap match or hottext frame: no common rows of its own. */
  readonly textKind: boolean;
  /** An interaction with its own Accessibility panel instead of the general rows. */
  readonly ownAccessibility: boolean;
  /**
   * The node keeps its attributes in its stored XML (`xml`, `xmlAttrs`): interactions, audio and
   * video, ... The common rows write `id`, `class`, `aria`, ... into node attributes that such a
   * node does not have, so none of them applies; only the shared attributes section does.
   */
  readonly keepsXml: boolean;
  /** The node holds text itself. Alternatives (the catalog) are only offered for those. */
  readonly holdsText: boolean;
}

/** The node keeps its attributes in stored XML, not in the common node attributes. */
export const keepsXml = (node: { readonly attrs: Readonly<Record<string, unknown>> }): boolean =>
  node.attrs['xml'] !== undefined || node.attrs['xmlAttrs'] !== undefined;

/** Kinds that draw the row `class` in the section Look (properties-opbouw.md section 4). */
export const LOOK_CLASS_TYPES: ReadonlySet<string> = new Set([
  'image',
  'math',
  'printed_variable',
  'opaque_inline',
  'xinclude_block',
  'xinclude_inline',
]);

export function coveredByHost(host: HostRows): (name: string) => boolean {
  const isInteraction = host.type === 'interaction' || host.type === 'interaction_inline';
  const common = !isInteraction && !host.textKind && !host.keepsXml;
  const accessibility = !host.ownAccessibility && !host.keepsXml;
  return (name) => {
    switch (name) {
      case 'id':
      case 'label':
      case 'dir':
        return common;
      case 'lang':
        return host.hasLanguage;
      case 'class':
        return (common && host.type !== 'image') || LOOK_CLASS_TYPES.has(host.type);
      case 'data-qti-suppress-tts':
        return accessibility;
      case 'data-catalog-idref':
        return accessibility && host.holdsText;
      default:
        // The tab Accessibility draws role and every aria-* of every object (Screen reader).
        return name === 'role' || name.startsWith('aria-') || name === 'data-qti-aria-keyshortcuts';
    }
  };
}
