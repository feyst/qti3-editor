import type { XmlDocument, XmlElement } from '../xml/nodes';
import { bytesToText, resolvePackagePath } from './package';

/** Where the module resolution files of a PCI are when the item does not say (impl§3.7.12.4). */
const DEFAULT_RESOLUTION_FILES = [
  'modules/module_resolution.js',
  'modules/fallback_module_resolution.js',
] as const;

function portableInteractions(el: XmlElement, out: XmlElement[] = []): XmlElement[] {
  if (el.name === 'qti-portable-custom-interaction') out.push(el);
  for (const c of el.children) if (c.kind === 'element') portableInteractions(c, out);
  return out;
}

/**
 * The text of the module resolution files that PCI-05 reads (impl§3.7.12.4, info§5.106): for every
 * item with a `qti-portable-custom-interaction` the file named by `primary-configuration` and
 * `secondary-configuration` of its `qti-interaction-modules`, or the default
 * `modules/module_resolution.js` and `modules/fallback_module_resolution.js` next to the item
 * (relative to the item's own folder, as the rule resolves them). Only files that are in the
 * package are read; keys are package paths, values the decoded text (UTF-8, UTF-16, BOM).
 */
export function resolutionTexts(
  files: ReadonlyMap<string, Uint8Array>,
  documents: ReadonlyMap<string, XmlDocument>,
): Map<string, string> {
  const texts = new Map<string, string>();
  const take = (documentPath: string, href: string): void => {
    const path = resolvePackagePath(documentPath, href);
    if (path === undefined || texts.has(path)) return;
    const bytes = files.get(path);
    if (bytes) texts.set(path, bytesToText(bytes));
  };
  for (const [documentPath, doc] of documents) {
    for (const pci of portableInteractions(doc.root)) {
      const config = pci.children.find(
        (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-interaction-modules',
      );
      take(
        documentPath,
        config?.attributes['primary-configuration'] ?? DEFAULT_RESOLUTION_FILES[0],
      );
      take(
        documentPath,
        config?.attributes['secondary-configuration'] ?? DEFAULT_RESOLUTION_FILES[1],
      );
    }
  }
  return texts;
}
