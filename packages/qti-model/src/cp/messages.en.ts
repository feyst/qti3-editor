/**
 * English texts for the messages of the package layer (`readPackage`, `writePackage`,
 * `finalizePackage`, `renameFile`, `setLom`, ...). The model produces codes and params; this table
 * is the default text for UIs without their own i18n (same pattern as `validationMessagesEn`).
 * `{name}` is replaced by the param of that name.
 */
export const packageMessagesEn: Readonly<Record<string, string>> = {
  'cp.unsafe-path':
    'The path "{path}" is not safe (it is absolute or leaves the package) and was skipped.',
  'cp.nested-manifest':
    'The package contains another packing list at "{path}"; it is kept as a plain file.',
  'cp.case-conflict': 'The files "{path}" and "{other}" differ only in upper and lower case.',
  'cp.manifest-name-case':
    'The packing list "{path}" is not named exactly imsmanifest.xml (upper and lower case differ); it was read as the packing list and is saved under the proper name.',
  'cp.encoding-converted':
    'The file "{path}" is encoded as {encoding}; it is read as such and saved as UTF-8.',
  'cp.upgraded.metadata-added':
    'The packing list had no schema name or schema version; "QTI Package" and 3.0.1 were added.',
  'cp.no-manifest': 'The package has no imsmanifest.xml.',
  'cp.unexpected-root': 'The file is not the packing list of a QTI package (found {found}).',
  'cp.doctype-present':
    'The packing list has a DOCTYPE line, which is not allowed and will be left out.',
  'cp.organizations-not-empty':
    'The packing list has organizations; QTI packages use none, they are kept as they are.',
  'cp.duplicate-resource-identifier': 'Two resources have the identifier "{resource}".',
  'cp.resource-type-alias':
    'The resource "{resource}" has type "{type}"; it is written as "{xsd}".',
  'cp.file-missing':
    'The resource "{resource}" lists "{path}", but that file is not in the package.',
  'cp.resource-without-files': 'The resource "{resource}" lists no files.',
  'cp.dependency-unknown':
    'The resource "{resource}" depends on "{identifierref}", which does not exist.',
  'cp.variant-present': 'The resource "{resource}" has {count} variant(s), which are not written.',
  'cp.variant-dropped':
    'The {count} variant(s) of resource "{resource}" were removed; its files stay.',
  'cp.file-unreferenced': 'The file "{path}" is in the package but no resource lists it.',
  'cp.unreadable-document':
    'The document "{path}" could not be read, so its references were not checked.',
  'cp.dependency-added': 'The resource "{resource}" now depends on "{on}".',
  'cp.dependency-removed': 'The resource "{resource}" no longer depends on "{on}" ({reason}).',
  'cp.reference-unresolved':
    'The resource "{resource}" refers to "{path}", which is not a resource of the package.',
  'cp.file-added': 'The file "{path}" was added to the resource "{resource}".',
  'cp.file-removed': 'The file "{path}" was taken out of the resource "{resource}" ({reason}).',
  'cp.shared-media-resource':
    'The file "{path}" is used more than once and now has its own resource "{resource}".',
  'cp.resource-removed': 'The resource "{resource}" was removed because nothing uses it any more.',
  'cp.resource-unknown': 'There is no resource "{resource}".',
  'cp.metadata-differs':
    'The metadata of "{resource}" says {field} is {found}, but the item says {item}. It is regenerated from the item.',
  'cp.upgraded.schemaversion': 'The packing list was updated from CP {from} to CP {to}.',
  'cp.upgraded.schema-location': 'The schema location of the packing list was updated to CP 3.0.1.',
  'cp.upgraded.document-schema-location':
    'The schema location of "{path}" was updated to QTI 3.0.1.',
  'cp.upgraded.resource-type':
    'The type of resource "{resource}" was changed from "{from}" to "{to}".',
  'cp.file-metadata-foreign':
    'The element {element} in the metadata of "{path}" (resource "{resource}") cannot be validated and makes the packing list invalid. Remove it to export.',
  'cp.file-metadata-dropped':
    'The element {element} in the metadata of "{path}" (resource "{resource}") cannot be written in a valid packing list and was left out.',
  'cp.report.variant-lost':
    'Resource "{resource}": the variant relation ({variants}, variant of {variantOf}) and its accessibility values ({fields}) cannot be stored in QTI 3.0.1 and are not written.',
  'cp.report.catalog-card-offer':
    'Resource "{resource}": the file(s) {files} of its variant "{variantResource}" can be added as a catalog card instead. This is not the same: the file is offered to a student with that support, it no longer replaces the item.',
  'cp.report.file-metadata-lost':
    'The element {element} in the metadata of "{path}" (resource "{resource}") is not written.',
  'cp.import-extension': 'The file "{path}" is a QTI {kind}; its name must end in .xml.',
  'cp.wrapper-folder':
    'The package was zipped together with its folder "{folder}". The folder is left out: the packing list is now at the root.',
  'cp.duplicate-path': 'The package has the path "{path}" more than once; the last one is used.',
  'cp.name-too-long':
    'The name "{name}" is too long for some file systems (more than 255 bytes, or a path of more than 240 characters).',
  'cp.lom-not-external':
    'The resource "{resource}" keeps its metadata in the packing list or has no metadata file yet; a record in a file of its own is not added next to it.',
  'cp.lom-language-exists':
    'The resource "{resource}" has a metadata record in "{language}" already.',
  'cp.package-identifier-invalid':
    'The package identifier "{identifier}" must start with a letter or an underscore and may hold letters, digits, dots, hyphens and underscores.',
  'cp.package-identifier-taken':
    'The identifier "{identifier}" is the identifier of a resource already.',
  'cp.resource-type-unknown':
    'The type "{type}" of resource "{resource}" is not a resource type of QTI packages.',
  'cp.resource-type-mismatch':
    'The file "{path}" of resource "{resource}" is a QTI {kind}, but its type is now "{type}".',
  'cp.move-same-resource': 'The file "{path}" belongs to resource "{resource}" already.',
  'cp.move-last-file':
    'The file "{path}" is the only file of resource "{resource}"; a resource without a file is not allowed.',
  'cp.organizations-removed': '{count} organization(s) were taken out of the packing list.',
  'cp.lom-multiple':
    'The metadata record "{source}" has {count} of {element}; the LOM profile allows exactly one (or none). The first one is shown, the others are kept.',
  'cp.rename-empty': 'The name cannot be empty.',
  'cp.rename-forbidden-character':
    'The name "{name}" has a character that is not allowed in a file name ({characters}), or ends in a dot or a space.',
  'cp.rename-reserved-name': 'The name "{name}" is reserved on Windows.',
  'cp.rename-extension': 'The extension stays {extension}; only the name can change.',
  'cp.rename-case-conflict':
    'The name "{path}" differs from "{other}" only in upper and lower case.',
  'cp.rename-space':
    'The name "{path}" has a space. A hyphen is safer: "{suggestion}". Every reference is written with %20 if you keep the space.',
  'cp.typed-resource-type':
    'The type "{type}" is not one a file can be added with here (section or usage data).',
  'cp.typed-resource-not-test':
    'The resource "{resource}" is not a test (it is "{type}"), so a file cannot depend on it here.',
  'cp.stimulus-unreadable': 'The shared text "{path}" cannot be read.',
  'cp.rename-reference-kept':
    'The reference "{identifier}" in {path} was not renamed: the new name is not possible there ({reason}).',
  'cp.stimulus-not-a-resource': 'The shared text "{path}" is not a resource of the package.',
  'cp.file-exists': 'The file "{path}" already exists.',
  'cp.lom-external':
    'The metadata of "{resource}" is in the file "{path}"; edit it there instead of in the packing list.',
  'cp.not-qti':
    'The file "{path}" is not a QTI item, shared text or test, and there is no packing list.',
  'cp.not-lom': 'The file "{path}" is not a LOM metadata record.',
  'cp.item-unreadable':
    'The document "{path}" is not a readable item (it has no text and no reference to one).',
  'cp.blocks-invalid': 'The selection of blocks in "{path}" is empty or does not exist.',
  'cp.shared-text-not-allowed':
    'A shared text cannot hold {element}: only text, tables, pictures, equations, audio and video.',
  'cp.shared-text-placement':
    'A shared text cannot hold the place of another shared text ("{reference}"): leave that block in the item.',
  'cp.shared-text-id-referenced':
    'The element with id "{id}" is referenced from the other side of the selection: take the referencing element along or leave both in the item.',
  'cp.identifier-exists': 'The identifier "{identifier}" is already in use.',
};
