import { cp } from '@qti3-editor/qti-model';
import type { LabelOwner } from '../editApi';
import { recordOf, writeLom } from './model';

/**
 * *Add the languages the package uses* (ADR 0051 §3, PKG-06): every label of the package that
 * names fewer languages than its documents use gets the missing ones, after the languages it
 * already names. Nothing is taken out and no language is guessed: the list comes from the
 * `xml:lang` of the documents (`cp.languageList`). A label that is not written yet is left
 * alone, and so is one that names every language already. Shared with *Not right yet* on the
 * packing list.
 *
 * Changes `pkg` in place: call it inside `PackageEdit`. Returns the owners that were changed.
 */
export function addPackageLanguages(pkg: cp.QtiPackage): LabelOwner[] {
  const changed: LabelOwner[] = [];
  const owners: LabelOwner[] = [
    'manifest',
    ...cp.getResources(pkg.manifest.root).map((r): LabelOwner => ({ resource: r.identifier })),
  ];
  for (const owner of owners) {
    const info = recordOf(pkg, owner);
    if (info.source === undefined) continue;
    const used =
      owner === 'manifest'
        ? cp.packageLanguagesUsed(pkg)
        : cp.resourceLanguagesUsed(pkg, owner.resource);
    const gap = cp.languageGap(info.fields.languages, used);
    if (gap.length === 0) continue;
    const errors = writeLom(pkg, owner, {
      languages: cp.languageList({ declared: info.fields.languages, used }),
    }).filter((m) => m.severity === 'error');
    if (errors.length === 0) changed.push(owner);
  }
  return changed;
}
