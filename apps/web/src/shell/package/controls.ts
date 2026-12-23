import type { ControlInfo } from '../controls';
import type { PackageTextKey } from './texts';

const c = (xsdPath: string, key: PackageTextKey): ControlInfo => ({
  xsdPath,
  labelKey: `packageList.${key}` as ControlInfo['labelKey'],
  where: 'package',
});

/**
 * Control ids of the packing list (ADR 0051, variant C): the buttons that set an element or an
 * attribute of the package list (`imsmanifest.xml`) or of the documents. Spread into `CONTROLS`
 * (controls.ts). The coverage matrix (`spec/coverage/packaging-metadata.json`) refers to these ids;
 * `xsdPath` names what the control writes, as the CP 3.0.1 XSD does (impl§6).
 */
export const PACKAGE_CONTROLS = {
  // Rename (F2) and Move: every `file/@href` and `resource/@href`, and the references in the documents, follow.
  'package.file.rename': c('imscp:file/@href', 'control.rename'),
  'package.file.name': c('imscp:resource/@href', 'control.rename'),
  'package.file.move': c('imscp:file/@href', 'control.move'),
  'package.file.folder': c('imscp:resource/@href', 'control.move'),
  // The menu of a file in the package tree (ux-jury P2-5): the same changes as the packing list, from the tree
  'package.tree.rename': c('qti-assessment-item/@title', 'control.rename'),
  'package.tree.duplicate': c('imscp:resource', 'control.duplicate'),
  'package.tree.copy': c('imscp:resource', 'control.copy'),
  'package.tree.paste': c('imscp:resource', 'control.paste'),
  'package.tree.addToTest': c('qti-assessment-item-ref/@href', 'control.addToTest'),
  'package.tree.addToTest.menu': c('qti-assessment-item-ref/@href', 'control.addToTestMenu'),
  'package.tree.addToTest.test': c('qti-assessment-test', 'control.addToTestTest'),
  'package.tree.addToTest.section': c('qti-assessment-section', 'control.addToTestSection'),
  'package.tree.delete': c('imscp:file', 'control.delete'),
  // Copy and Paste of questions (the context menu of the list, Edit, Ctrl+C, Ctrl+V): a new resource with its files
  'package.list.copy': c('imscp:resource', 'control.copy'),
  'package.list.paste': c('imscp:resource', 'control.paste'),
  // Add files…: a file and a resource of its own (`webcontent`)
  'package.file.add': c('imscp:file', 'control.add'),
  // Remove…: the file, its entries on the list and the references in the documents
  'package.file.remove': c('imscp:file', 'control.remove'),
  // Not right yet: the solutions
  'package.fix.keep': c('imscp:resource', 'control.keep'),
  'package.fix.remove': c('imscp:file', 'control.remove'),
  'package.fix.addFile': c('imscp:file/@href', 'control.addFile'),
  'package.fix.useFile': c('img/@src', 'control.useFile'),
  'package.fix.takeOut': c('img/@src', 'control.takeOut'),
  'package.fix.unlist': c('imscp:file', 'control.unlist'),
  'package.fix.dependencies': c('imscp:dependency/@identifierref', 'control.dependencies'),
  'package.fix.languages': c('lom:general/language', 'control.languages'),
  'package.fix.foreign': c('imscp:file/imscp:metadata', 'control.foreign'),
} as const satisfies Record<string, ControlInfo>;
