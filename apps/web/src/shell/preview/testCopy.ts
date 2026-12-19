import { serializeXml, type rp, type XmlElement } from '@qti3-editor/qti-model';

/**
 * The player copy of a test as XML for `qti-test` (ADR 0052 aanvulling 2026-12-19). The copy itself
 * (plan written out, section refs inlined, further occurrences renamed) is the model's
 * `rp.resolvedTestForPlayer`; this only gives each question an address the player can load.
 *
 * The player fetches every `qti-assessment-item-ref` by its `href`, and the package is not on the
 * network. So each href becomes the address `urlOf` gives (a `blob:` URL of the item, its pictures
 * already resolved). The hrefs in the copy are written as in the test or the section file they came
 * from: the same keys as the items handed to `createTestSession` (`testFiles` resolved them against
 * the path of that file). An href without an address stays as it is.
 */
export function playerTestXml(
  copy: rp.PlayerTest,
  urlOf: (href: string) => string | undefined,
): string {
  const withUrls = (el: XmlElement): XmlElement => {
    const children = el.children.map((c) => (c.kind === 'element' ? withUrls(c) : c));
    const href = el.name === 'qti-assessment-item-ref' ? el.attributes['href'] : undefined;
    const url = href === undefined ? undefined : urlOf(href);
    const attributes = url === undefined ? el.attributes : { ...el.attributes, href: url };
    return { ...el, attributes, children };
  };
  return serializeXml({ ...copy.doc, root: withUrls(copy.doc.root) });
}

/** Between the identifiers of the copy and the plan (`a-2` is `a`, occurrence 2). */
export interface CopyIndex {
  /** The item of the copy with this identifier. */
  planOf: (identifier: string) => rp.PlayerItem | undefined;
  /** The identifier in the copy of an item of the plan. */
  copyIdOf: (item: string, occurrence: number) => string;
}

export function copyIndex(items: readonly rp.PlayerItem[]): CopyIndex {
  const byId = new Map(items.map((i) => [i.identifier, i]));
  const key = (item: string, occurrence: number) => `${item}\n${String(occurrence)}`;
  const byPlan = new Map(items.map((i) => [key(i.planIdentifier, i.occurrence), i]));
  return {
    planOf: (identifier) => byId.get(identifier),
    copyIdOf: (item, occurrence) => byPlan.get(key(item, occurrence))?.identifier ?? item,
  };
}
