import type { XmlElement } from '../xml/nodes';
import { canonicalResourceType, getResources, type PackageMessage } from './manifest';
import { checkPackageNames } from './filenames';
import { writePackage, type QtiPackage } from './package';
import type { ForeignFileMetadataPolicy } from './manifest';

/**
 * The save report: what the package loses or changes when it is written as CP 3.0.1, per resource
 * (ADR 0051 point 5; ADR 0015 addendum 2026-12-04 and (2), ADR 0009). Nothing is written or
 * changed in the package; the report is derived from the same rules as `writePackage`.
 *
 * - `lost`: the `cpext:variant` relation and the AfA DRD values of a resource (CP 3.0.1 gives
 *   `cpx:variant` `maxOccurs="0"`; there is no silent escape, ADR 0015 point 4), with the values so
 *   the author can record them elsewhere; and foreign elements in `file/metadata` that were left out
 *   when the policy is `drop`.
 * - `catalogCards`: variants that are a plain file without interactions (not a QTI item): the report
 *   may offer "Add as a catalog card" for them (ADR 0015 addendum (2) point 3). The author picks the
 *   `support` and the `mime-type`; this says only that the offer is allowed.
 * - `upgrades`: what is changed on the way (schema version, resource types, schema locations).
 * Every entry also comes as a `PackageMessage` with an i18n code in `messages` (`cp.report.*`).
 */

export interface LostVariant {
  readonly resource: string;
  /** Identifiers of the dropped `cpext:variant` elements. */
  readonly variants: readonly string[];
  /** The resources they were variants of (`identifierref`). */
  readonly variantOf: readonly string[];
  /** The AfA DRD values, in document order (e.g. `languageOfAdaptation` = `nl`). */
  readonly fields: ReadonlyArray<{ readonly name: string; readonly value: string }>;
}

export interface CatalogCardOffer {
  /** The resource that had the variant relation. */
  readonly resource: string;
  /** The variant resource that is a plain file. */
  readonly variantResource: string;
  /** Its files (package paths as written in the manifest). */
  readonly files: readonly string[];
}

export interface LostFileMetadata {
  readonly resource: string;
  readonly path: string;
  readonly element: string;
}

export interface SaveReport {
  readonly lost: {
    readonly variants: readonly LostVariant[];
    readonly fileMetadata: readonly LostFileMetadata[];
  };
  readonly catalogCards: readonly CatalogCardOffer[];
  readonly upgrades: readonly PackageMessage[];
  /** Names that a file system may not take ({@link checkPackageNames}); they do not block a save. */
  readonly names: readonly PackageMessage[];
  /** Problems that block a valid manifest (foreign file metadata with policy `report`, unsafe paths). */
  readonly blocking: readonly PackageMessage[];
  readonly messages: readonly PackageMessage[];
  /** Nothing is lost or changed. */
  readonly empty: boolean;
}

const msg = (
  code: string,
  severity: PackageMessage['severity'],
  params: Record<string, string | number>,
): PackageMessage => ({ code, severity, params });

const textOf = (el: XmlElement): string =>
  el.children.map((c) => (c.kind === 'text' ? c.value : '')).join('');

const children = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

function drdFields(el: XmlElement, out: Array<{ name: string; value: string }>): void {
  for (const c of children(el)) {
    if (c.name === 'accessForAllResource') leaves(c, out);
    else drdFields(c, out);
  }
}

function leaves(el: XmlElement, out: Array<{ name: string; value: string }>): void {
  const sub = children(el);
  if (sub.length === 0) {
    const value = textOf(el).trim();
    if (value !== '') out.push({ name: el.name, value });
  } else for (const c of sub) leaves(c, out);
}

export function saveReport(
  pkg: QtiPackage,
  options: { foreignFileMetadata?: ForeignFileMetadataPolicy } = {},
): SaveReport {
  const resources = getResources(pkg.manifest.root);
  const variants: LostVariant[] = [];
  const catalogCards: CatalogCardOffer[] = [];
  const messages: PackageMessage[] = [];
  for (const r of resources) {
    if (r.variants.length === 0) continue;
    const fields: Array<{ name: string; value: string }> = [];
    const ids: string[] = [];
    const of: string[] = [];
    for (const v of r.variants) {
      if (v.attributes['identifier'] !== undefined) ids.push(v.attributes['identifier']);
      if (v.attributes['identifierref'] !== undefined) of.push(v.attributes['identifierref']);
      drdFields(v, fields);
    }
    variants.push({ resource: r.identifier, variants: ids, variantOf: of, fields });
    messages.push(
      msg('cp.report.variant-lost', 'warning', {
        resource: r.identifier,
        count: r.variants.length,
        variants: ids.join(', '),
        variantOf: of.join(', '),
        fields: fields.map((f) => `${f.name}=${f.value}`).join('; '),
      }),
    );
    for (const id of of) {
      const target = resources.find((t) => t.identifier === id);
      if (!target || target.type === '' || canonicalResourceType(target.type) !== 'webcontent')
        continue;
      catalogCards.push({ resource: r.identifier, variantResource: id, files: target.files });
      messages.push(
        msg('cp.report.catalog-card-offer', 'info', {
          resource: r.identifier,
          variantResource: id,
          files: target.files.join(', '),
        }),
      );
    }
  }

  const written = writePackage(pkg, {
    ...(options.foreignFileMetadata === undefined
      ? {}
      : { foreignFileMetadata: options.foreignFileMetadata }),
  });
  const fileMetadata: LostFileMetadata[] = written.messages
    .filter((m) => m.code === 'cp.file-metadata-dropped')
    .map((m) => ({
      resource: String(m.params?.['resource'] ?? ''),
      path: String(m.params?.['path'] ?? ''),
      element: String(m.params?.['element'] ?? ''),
    }));
  for (const f of fileMetadata)
    messages.push(msg('cp.report.file-metadata-lost', 'warning', { ...f }));
  const names = checkPackageNames(pkg);
  messages.push(...names);
  const upgrades = written.messages.filter((m) => /^cp\.upgraded\./.test(m.code));
  const blocking = written.messages.filter(
    (m) => m.code === 'cp.file-metadata-foreign' || m.code === 'cp.unsafe-path',
  );
  return {
    lost: { variants, fileMetadata },
    catalogCards,
    upgrades,
    names,
    blocking,
    messages,
    empty:
      variants.length === 0 &&
      fileMetadata.length === 0 &&
      upgrades.length === 0 &&
      names.length === 0 &&
      blocking.length === 0,
  };
}
