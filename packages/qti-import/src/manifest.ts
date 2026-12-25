/**
 * Converts the manifest of a QTI 2.1 or 2.2 content package to a QTI 3.0.1 manifest (ADR 0063, step 3).
 *
 * Text in, text out, on the XML tree of `qti-model`; the model itself stays pure 3.0. What the CP 3.0.1 XSD
 * allows is followed, so the output is valid by construction (`imsqtiv3p0p1_imscpv1p2_v1p0.xsd`):
 *  - class A (mechanical, no message): the namespace of the manifest, the schema location, the version suffix of
 *    the resource types (`imsqti_item_xmlv2p2` to `imsqti_item_xmlv3p0`, the `RESOURCE_TYPES` table of the
 *    generated mapping), the namespace of the QTI metadata (`qtim:qtiMetadata`, names and values stay);
 *  - class B (form changed, info): `schema` and `schemaversion` ("QTIv2.2 Package" is "QTI Package", "3.0.1"), the
 *    usage-data resource (`imsqti_usagedata_xmlv2p2` is `qtiusagedata/xml`), a `file` added for the `href`, a
 *    duplicate `file` merged;
 *  - class C (warning or error): what 3.0 has no place for (`variant`, metadata of another vocabulary, a second
 *    `lom`, organizations, attributes of other vocabularies) is dropped and reported; a resource whose document
 *    could not be converted is left out (`omit`) and the dependencies on it with it, each reported.
 * The LOM record (`lom:lom`, IEEE LOM) has the same namespace in 2.x and 3.0 and is kept as it is.
 */
import {
  cp,
  parseXml,
  serializeXml,
  SourcePositions,
  XSI_NAMESPACE,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { NO_RESOURCE_TYPE, RESOURCE_TYPES } from './generated/mapping';
import {
  makeReport,
  type ImportCode,
  type ImportLevel,
  type ImportMessage,
  type ImportReport,
} from './report';
import { withoutApipProfile } from './source';

const NS_CP_2 = 'http://www.imsglobal.org/xsd/imscp_v1p1';
const NS_QTIM_21 = 'http://www.imsglobal.org/xsd/imsqti_metadata_v2p1';
const NS_QTIM_22 = 'http://www.imsglobal.org/xsd/imsqti_metadata_v2p2';
const NS_IMSMD_12 = 'http://www.imsglobal.org/xsd/imsmd_v1p2';
const NS_QTIM_3 = 'http://www.imsglobal.org/xsd/imsqti_metadata_v3p0';
const NS_CSM = 'http://www.imsglobal.org/xsd/qti/qtiv3p0/imscsmd_v1p1';

/** What a resource holds, from its 2.x type. */
export type ResourceRole =
  | 'item'
  | 'test'
  | 'section'
  | 'stimulus'
  | 'fragment'
  | 'outcomes'
  | 'rptemplate'
  | 'resprocessing'
  | 'usagedata'
  | 'webcontent'
  | 'other';

const ROLE_OF_PREFIX: Readonly<Record<string, ResourceRole>> = {
  imsqti_item: 'item',
  imsqti_test: 'test',
  imsqti_section: 'section',
  imsqti_stimulus: 'stimulus',
  imsqti_fragment: 'fragment',
  imsqti_outcomes: 'outcomes',
  imsqti_rptemplate: 'rptemplate',
  imsqti_resprocessing: 'resprocessing',
  imsqti_usagedata: 'usagedata',
};

/** The resource types of the APIP profile and the older name of a test, as the QTI 2.x ones. */
const plainType = (type: string): string =>
  type
    .replace(/^imsqti_apip/, 'imsqti_')
    .replace(/^imsqti_assessment_/, 'imsqti_test_')
    .replace(/^associatedcontent\/apip_xmlv1p0\//, 'associatedcontent/');

export function roleOf(type: string): ResourceRole {
  const m = /^(imsqti_[a-z]+)_xmlv2p[12]$/.exec(plainType(type));
  if (m?.[1]) return ROLE_OF_PREFIX[m[1]] ?? 'other';
  return type === 'webcontent' ? 'webcontent' : 'other';
}

/** The 3.0 resource type of a 2.x one; `null` when 3.0 has none; the type itself when it is not a 2.x QTI type. */
export function convertResourceType(type: string): string | null {
  if (NO_RESOURCE_TYPE.includes(type)) return 'qtiusagedata/xml';
  const plain = plainType(type);
  return RESOURCE_TYPES[plain] ?? plain;
}

/** A resource of the 2.x manifest, as the package conversion needs it. */
export interface ManifestResource {
  readonly identifier: string;
  readonly type: string;
  readonly role: ResourceRole;
  /** Package path of the `href` (decoded), when there is one. */
  readonly path?: string;
  /** Package paths of the `file`s (decoded). */
  readonly files: readonly string[];
  readonly dependencies: readonly string[];
}

export interface ManifestRead {
  readonly version: '2.1' | '2.2' | null;
  readonly resources: readonly ManifestResource[];
}

export interface ManifestResult {
  /** The CP 3.0.1 manifest; `null` when the input is not the manifest of a QTI 2.1 or 2.2 package. */
  readonly output: string | null;
  readonly report: ImportReport;
  readonly resources: readonly ManifestResource[];
}

export interface ManifestOptions {
  /** Resources to leave out (identifier to the reason): their dependants lose the dependency. */
  readonly omit?: ReadonlyMap<string, string>;
}

type Say = (
  level: ImportLevel,
  code: ImportCode,
  text: string,
  el: XmlElement,
  path: string,
  extra?: { attribute?: string; was?: string },
) => void;

const kids = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');
const textOf = (el: XmlElement): string =>
  el.children
    .map((c) => (c.kind === 'text' ? c.value : ''))
    .join('')
    .trim();

function versionOf(root: XmlElement): '2.1' | '2.2' | null {
  const schema = kids(root)
    .filter((c) => c.name === 'metadata')
    .flatMap((m) => kids(m))
    .find((c) => c.name === 'schema');
  const fromSchema = /QTIv2\.([12])/.exec(schema ? textOf(schema) : '')?.[1];
  if (fromSchema) return `2.${fromSchema}` as '2.1' | '2.2';
  for (const res of descendants(root, 'resource')) {
    const m = /_xmlv2p([12])$/.exec(res.attributes['type'] ?? '');
    if (m?.[1]) return `2.${m[1]}` as '2.1' | '2.2';
  }
  return null;
}

function descendants(el: XmlElement, name: string): XmlElement[] {
  return kids(el).flatMap((c) => [...(c.name === name ? [c] : []), ...descendants(c, name)]);
}

const decode = (href: string): string | undefined => cp.resolvePackagePath('x', href);

function resourcesOf(root: XmlElement): ManifestResource[] {
  return descendants(root, 'resource').map((r) => {
    const type = r.attributes['type'] ?? '';
    const href = r.attributes['href'];
    const path = href === undefined ? undefined : decode(href);
    return {
      identifier: r.attributes['identifier'] ?? '',
      type,
      role: roleOf(type),
      ...(path === undefined ? {} : { path }),
      files: kids(r)
        .filter((c) => c.name === 'file')
        .flatMap((f) => {
          const p = decode(f.attributes['href'] ?? '');
          return p === undefined ? [] : [p];
        }),
      dependencies: kids(r)
        .filter((c) => c.name === 'dependency')
        .map((d) => d.attributes['identifierref'] ?? ''),
    };
  });
}

/** Reads what the package conversion needs from a 2.x manifest, without converting. `null` when it is not one. */
export function readManifest2(input: string): ManifestRead | null {
  let doc: XmlDocument;
  try {
    doc = parseXml(withoutApipProfile(input));
  } catch {
    return null;
  }
  if (doc.root.name !== 'manifest' || doc.root.ns !== NS_CP_2) return null;
  return { version: versionOf(doc.root), resources: resourcesOf(doc.root) };
}

const SCHEMA_OF: Readonly<Record<string, string>> = {
  'QTIv2.1 Package': 'QTI Package',
  'QTIv2.2 Package': 'QTI Package',
  'QTIv2.1 Item Bank Package': 'QTI Item Bank',
  'QTIv2.2 Item Bank Package': 'QTI Item Bank',
  'QTIv2.2 Object Bank Package': 'QTI Object Bank',
};

const cpEl = (
  name: string,
  attributes: Record<string, string>,
  children: XmlNode[] = [],
): XmlElement => ({
  kind: 'element',
  name,
  prefix: null,
  ns: cp.CP_NAMESPACE,
  namespaces: {},
  attributes,
  children,
});

/** Converts the manifest of a 2.1 or 2.2 package. */
export function convertManifest(input: string, options: ManifestOptions = {}): ManifestResult {
  const messages: ImportMessage[] = [];
  const positions = new SourcePositions();
  const empty = { version: null as ManifestRead['version'], resources: [] as ManifestResource[] };
  const fail = (code: ImportCode, text: string, version = empty.version): ManifestResult => {
    messages.push({
      level: 'error',
      code,
      text,
      path: '/',
      ...(code === 'import.not-xml' ? { variant: 'manifest' as const } : {}),
    });
    return { output: null, report: makeReport(version, messages), resources: [] };
  };
  let doc: XmlDocument;
  try {
    doc = parseXml(withoutApipProfile(input), { positions });
  } catch (e) {
    return fail('import.not-xml', `The manifest is not well-formed XML: ${(e as Error).message}`);
  }
  const root = doc.root;
  if (root.name === 'manifest' && root.ns === cp.CP_NAMESPACE)
    return fail('import.already-qti3', 'This manifest is already QTI 3.0.1; nothing to convert.');
  if (root.name !== 'manifest' || root.ns !== NS_CP_2)
    return fail(
      'import.not-qti2',
      'The file is not the manifest of a QTI 2.1 or 2.2 content package.',
    );
  const version = versionOf(root);
  if (version === null)
    return fail(
      'import.not-qti2',
      'The manifest names no QTI 2.1 or 2.2 package or resource type.',
    );

  const say: Say = (level, code, text, el, path, extra = {}) => {
    const range = positions.of(el);
    const line = range ? positions.lineColumn(range.start).line : undefined;
    messages.push({
      level,
      code,
      text,
      path,
      ...(line === undefined ? {} : { line }),
      element: el.name,
      ...(extra.attribute === undefined ? {} : { attribute: extra.attribute }),
      ...(extra.was === undefined ? {} : { was: extra.was }),
    });
  };

  const resources = resourcesOf(root);
  const known = new Set(resources.map((r) => r.identifier));
  const omit = options.omit ?? new Map<string, string>();
  const qtimNs = version === '2.1' ? NS_QTIM_21 : NS_QTIM_22;

  const out = cpEl('manifest', {}, []);
  out.namespaces = { '': cp.CP_NAMESPACE, xsi: XSI_NAMESPACE };
  // The attributes of the manifest: the identifier and the base stay; the rest is the 2.x schema location.
  for (const [name, value] of Object.entries(root.attributes)) {
    if (value === undefined) continue;
    if (name === 'identifier' || name === 'xml:base') out.attributes[name] = value;
    else if (name === 'xsi:schemaLocation') continue;
    else
      say(
        'warning',
        'import.manifest-dropped',
        `The attribute ${name} of the manifest has no place in QTI 3.0.1 and is left out.`,
        root,
        '/manifest',
        { attribute: name, was: value },
      );
  }
  if (out.attributes['identifier'] === undefined) {
    // The manifest needs one (cp 3.0.1); it is an xs:ID, so it differs from every other identifier in the manifest.
    const used = new Set<string | undefined>();
    const collect = (el: XmlElement) => {
      used.add(el.attributes['identifier']);
      for (const c of el.children) if (c.kind === 'element') collect(c);
    };
    collect(root);
    let id = 'qti3-manifest';
    for (let n = 2; used.has(id); n += 1) id = `qti3-manifest-${String(n)}`;
    out.attributes['identifier'] = id;
    say(
      'info',
      'import.manifest-fixed',
      `The manifest had no identifier; "${id}" is written.`,
      root,
      '/manifest',
      { attribute: 'identifier' },
    );
  }
  out.attributes['xsi:schemaLocation'] = `${cp.CP_NAMESPACE} ${cp.CP_301_SCHEMA_LOCATION}`;

  // Namespace declarations of other vocabularies stay; the moved ones are declared as in 3.0.
  for (const [prefix, uri] of Object.entries(root.namespaces)) {
    if (prefix === '' || prefix === 'xsi') continue;
    if (uri === qtimNs || uri === NS_QTIM_21 || uri === NS_QTIM_22)
      out.namespaces[prefix] = NS_QTIM_3;
    else if (uri === NS_IMSMD_12) continue;
    else out.namespaces[prefix] = uri;
  }

  const sections = new Map<string, XmlElement>();
  for (const c of kids(root))
    if (c.ns === NS_CP_2 && !sections.has(c.name)) sections.set(c.name, c);
  for (const c of kids(root)) {
    if (
      c.ns === NS_CP_2 &&
      sections.get(c.name) === c &&
      ['metadata', 'organizations', 'resources'].includes(c.name)
    )
      continue;
    say(
      'warning',
      'import.manifest-dropped',
      `<${c.name}> in the manifest has no place in QTI 3.0.1 and is left out.`,
      c,
      `/manifest/${c.name}`,
    );
  }

  // ---- metadata of the manifest ----
  const mdIn = sections.get('metadata');
  const mdOut = cpEl('metadata', {});
  if (mdIn) {
    const schemaIn = kids(mdIn).find((c) => c.name === 'schema');
    const schemaText = schemaIn ? textOf(schemaIn) : '';
    const schema = SCHEMA_OF[schemaText] ?? 'QTI Package';
    say(
      'info',
      'import.manifest-schema',
      SCHEMA_OF[schemaText] !== undefined
        ? `The package type "${schemaText}" is "${schema}" in QTI 3.0.1.`
        : `The package type "${schemaText}" is not a QTI 2.x package type; it is written as "${schema}", version 3.0.1.`,
      schemaIn ?? mdIn,
      '/manifest/metadata/schema',
      { was: schemaText },
    );
    mdOut.children.push(cpTextEl('schema', schema), cpTextEl('schemaversion', '3.0.1'));
    let lomDone = false;
    for (const c of kids(mdIn)) {
      if (c.name === 'schema' || c.name === 'schemaversion') continue;
      if (c.ns === cp.LOM_NAMESPACE && c.name === 'lom' && !lomDone) {
        mdOut.children.push(c);
        lomDone = true;
      } else if (
        c.ns === NS_CSM &&
        !mdOut.children.some((x) => x.kind === 'element' && x.ns === NS_CSM)
      ) {
        mdOut.children.splice(2, 0, c);
      } else dropMetadata(c, '/manifest/metadata', say);
    }
  } else {
    say(
      'info',
      'import.manifest-fixed',
      'The manifest had no metadata; the package type and version are written.',
      root,
      '/manifest',
    );
    mdOut.children.push(cpTextEl('schema', 'QTI Package'), cpTextEl('schemaversion', '3.0.1'));
  }
  out.children.push(mdOut);

  // ---- organizations ----
  const orgIn = sections.get('organizations');
  if (orgIn)
    for (const c of kids(orgIn))
      say(
        'warning',
        'import.manifest-dropped',
        `<${c.name}> in the organizations has no place in a QTI 3.0.1 package and is left out.`,
        c,
        '/manifest/organizations',
      );
  out.children.push(cpEl('organizations', {}));

  // ---- resources ----
  const resIn = sections.get('resources');
  const resOut = cpEl('resources', {});
  if (resIn) {
    const base = resIn.attributes['xml:base'];
    if (base !== undefined) resOut.attributes['xml:base'] = base;
    let n = 0;
    for (const r of kids(resIn)) {
      n += 1;
      const path = `/manifest/resources/resource${n > 1 ? `[${String(n)}]` : ''}`;
      if (r.name !== 'resource') {
        say(
          'warning',
          'import.manifest-dropped',
          `<${r.name}> in the resources has no place in QTI 3.0.1 and is left out.`,
          r,
          path,
        );
        continue;
      }
      const id = r.attributes['identifier'] ?? '';
      const reason = omit.get(id);
      if (reason !== undefined) {
        say(
          'error',
          'import.resource-not-converted',
          `The resource ${id} is left out of the package: ${reason}`,
          r,
          path,
        );
        continue;
      }
      resOut.children.push(convertResource(r, path, { say, qtimNs, known, omit }));
    }
  }
  out.children.push(resOut);

  const result: XmlDocument = {
    declaration: doc.declaration ?? { version: '1.0', encoding: 'UTF-8' },
    prologue: [],
    root: out,
    epilogue: [],
  };
  return {
    output: serializeXml(result, { pretty: true }),
    report: makeReport(version, messages),
    resources,
  };
}

const cpTextEl = (name: string, value: string): XmlElement =>
  cpEl(name, {}, [{ kind: 'text', value }]);

function dropMetadata(c: XmlElement, path: string, say: Say): void {
  if (c.ns === NS_IMSMD_12)
    say(
      'warning',
      'import.legacy-metadata',
      'This record is in the metadata format of IMS Content Packaging 1.1 (imsmd 1.2), which QTI 3.0.1 does not use. It is left out; the LOM record of QTI 3.0.1 (IEEE LOM) has to be made again.',
      c,
      `${path}/${c.name}`,
    );
  else
    say(
      'warning',
      'import.manifest-dropped',
      `<${c.name}> (${c.ns ?? 'no namespace'}) has no place in the metadata of QTI 3.0.1 and is left out.`,
      c,
      `${path}/${c.name}`,
    );
}

function convertResource(
  r: XmlElement,
  path: string,
  ctx: { say: Say; qtimNs: string; known: ReadonlySet<string>; omit: ReadonlyMap<string, string> },
): XmlElement {
  const { say } = ctx;
  const type = r.attributes['type'] ?? '';
  const to = convertResourceType(type);
  const attrs: Record<string, string> = {};
  for (const [name, value] of Object.entries(r.attributes)) {
    if (value === undefined) continue;
    if (name === 'type') attrs['type'] = to ?? type;
    else if (name === 'identifier' || name === 'href' || name === 'xml:base') attrs[name] = value;
    else
      say(
        'warning',
        'import.manifest-dropped',
        `The attribute ${name} of a resource has no place in QTI 3.0.1 and is left out.`,
        r,
        path,
        { attribute: name, was: value },
      );
  }
  if (NO_RESOURCE_TYPE.includes(type))
    say(
      'info',
      'import.usagedata',
      'A usage-data resource has the type qtiusagedata/xml in QTI 3.0.1.',
      r,
      path,
      { attribute: 'type', was: type },
    );
  const out = cpEl('resource', attrs);

  const metadata: XmlElement[] = [];
  const files: XmlElement[] = [];
  const deps: XmlElement[] = [];
  const seenFiles = new Set<string>();
  for (const c of kids(r)) {
    if (c.ns !== NS_CP_2) {
      say(
        'warning',
        'import.manifest-dropped',
        `<${c.name}> in a resource has no place in QTI 3.0.1 and is left out.`,
        c,
        `${path}/${c.name}`,
      );
    } else if (c.name === 'metadata') metadata.push(c);
    else if (c.name === 'file') {
      const href = c.attributes['href'] ?? '';
      if (seenFiles.has(href)) {
        say(
          'info',
          'import.manifest-fixed',
          `The file ${href} was listed twice with this resource; it is listed once.`,
          c,
          `${path}/file`,
          { was: href },
        );
        continue;
      }
      seenFiles.add(href);
      files.push(cpEl('file', { href }, fileMetadata(c)));
    } else if (c.name === 'dependency') {
      const ref = c.attributes['identifierref'] ?? '';
      if (ctx.omit.has(ref) || !ctx.known.has(ref)) {
        say(
          'warning',
          'import.dependency-dropped',
          ctx.omit.has(ref)
            ? `The dependency on ${ref} is left out: that resource is not part of the package.`
            : `The dependency on ${ref} is left out: no resource has that identifier.`,
          c,
          `${path}/dependency`,
          { was: ref },
        );
        continue;
      }
      if (!deps.some((d) => d.attributes['identifierref'] === ref))
        deps.push(cpEl('dependency', { identifierref: ref }));
    } else
      say(
        'warning',
        'import.manifest-dropped',
        `<${c.name}> in a resource has no place in QTI 3.0.1 and is left out.`,
        c,
        `${path}/${c.name}`,
      );
  }
  // `variant` is a child in another namespace in 2.1 profile packages; it is dropped above (not in the CP namespace).
  const md = resourceMetadata(metadata, path, ctx);
  if (md) out.children.push(md);
  const href = r.attributes['href'];
  if (files.length === 0 && href !== undefined) {
    say(
      'info',
      'import.manifest-fixed',
      `The resource lists no file; the file ${href} is added (QTI 3.0.1 needs at least one).`,
      r,
      path,
    );
    files.push(cpEl('file', { href }));
  }
  out.children.push(...files, ...deps);
  return out;
}

function fileMetadata(f: XmlElement): XmlNode[] {
  const md = kids(f).find((c) => c.name === 'metadata' && c.ns === NS_CP_2);
  return md
    ? [
        cpEl(
          'metadata',
          {},
          md.children.filter((c) => c.kind === 'element'),
        ),
      ]
    : [];
}

/** The QTI metadata of a resource in the order of CP 3.0.1: qtiMetadata, curriculum standards, lom; one each. */
function resourceMetadata(
  list: XmlElement[],
  path: string,
  ctx: { say: Say; qtimNs: string },
): XmlElement | undefined {
  let qti: XmlElement | undefined;
  let csm: XmlElement | undefined;
  let lom: XmlElement | undefined;
  for (const md of list)
    for (const c of kids(md)) {
      const p = `${path}/metadata/${c.name}`;
      if (c.ns === ctx.qtimNs || c.ns === NS_QTIM_21 || c.ns === NS_QTIM_22) {
        if (c.name === 'qtiMetadata' && !qti) qti = moveNamespace(knownInteractions(c, p, ctx.say));
        else
          ctx.say(
            'warning',
            'import.manifest-dropped',
            `<${c.name}> is not used twice with a resource in QTI 3.0.1 and is left out.`,
            c,
            p,
          );
      } else if (c.ns === cp.LOM_NAMESPACE && c.name === 'lom') {
        if (!lom) lom = c;
        else
          ctx.say(
            'warning',
            'import.manifest-dropped',
            'A resource has one LOM record in QTI 3.0.1; the second one is left out.',
            c,
            p,
          );
      } else if (c.ns === NS_CSM && !csm) csm = c;
      else dropMetadata(c, `${path}/metadata`, ctx.say);
    }
  const children = [qti, csm, lom].filter((c): c is XmlElement => c !== undefined);
  return children.length === 0 ? undefined : cpEl('metadata', {}, children);
}

/** The values of `interactionType` in the QTI 3.0 metadata XSD (imsqti_metadatav3p0). */
const INTERACTION_TYPES: ReadonlySet<string> = new Set(
  [
    'associate',
    'choice',
    'custom',
    'drawing',
    'endAttempt',
    'extendedText',
    'gapMatch',
    'graphicAssociate',
    'graphicGapMatch',
    'graphicOrder',
    'hotspot',
    'hottext',
    'inlineChoice',
    'match',
    'media',
    'order',
    'portableCustom',
    'positionObject',
    'selectPoint',
    'slider',
    'textEntry',
    'upload',
  ].map((n) => `${n}Interaction`),
);

/** The metadata without an interaction type that QTI 3.0 does not have, which is said. */
function knownInteractions(el: XmlElement, path: string, say: Say): XmlElement {
  return {
    ...el,
    children: el.children.filter((c) => {
      if (c.kind !== 'element' || c.name !== 'interactionType') return true;
      if (INTERACTION_TYPES.has(textOf(c))) return true;
      say(
        'warning',
        'import.manifest-dropped',
        `The interaction type "${textOf(c)}" does not exist in QTI 3.0 and is left out.`,
        c,
        path,
        { was: textOf(c) },
      );
      return false;
    }),
  };
}

/** An element of the 2.x QTI metadata and what is in it, in the 3.0 namespace (names and values stay). */
function moveNamespace(el: XmlElement): XmlElement {
  return {
    ...el,
    ns: NS_QTIM_3,
    namespaces: Object.fromEntries(
      Object.entries(el.namespaces).map(([p, uri]) => [
        p,
        uri === NS_QTIM_21 || uri === NS_QTIM_22 ? NS_QTIM_3 : uri,
      ]),
    ),
    children: el.children.map((c) => (c.kind === 'element' ? moveNamespace(c) : c)),
  };
}
