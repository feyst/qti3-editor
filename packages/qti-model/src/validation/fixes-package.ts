/**
 * More fixes (group 4: the manifest of a package and the metadata that belongs to a document).
 * Fixes that edit the manifest are made on the problems of the manifest (PKG-01, PKG-02, PKG-06);
 * PKG-04 is reported at the document and is repaired there, from the metadata.
 *
 * Rules: PKG-01 (`organizations-not-empty`, `file-missing`, `href-not-in-files`,
 * `file-not-in-resource`), PKG-02, PKG-04, PKG-06.
 *
 * Not here: PKG-03 `undeclared-dependency` needs an edit of the manifest on a problem of the
 * document, and a fix changes one file.
 */
import { fileReferences } from './rules/package';
import type { XmlElement } from '../xml/nodes';
import { attr, kids, textOf } from './context';
import { def, elements, remove, type Maker } from './fix-kit';
import { hrefIn } from '../cp/manifest';
import { resolvePackagePath, resourceBase } from './refs';

const variantOf = (messageKey: string): string => messageKey.split('.').pop() ?? '';

/** A new element named like a sibling: same namespace and prefix as `like`. */
function elementLike(
  like: XmlElement,
  name: string,
  attributes: Record<string, string>,
): XmlElement {
  return {
    kind: 'element',
    name,
    prefix: like.prefix,
    ns: like.ns,
    namespaces: {},
    attributes,
    children: [],
  };
}

const resourceElements = (manifest: XmlElement): XmlElement[] =>
  kids(manifest, 'resources').flatMap((rs) => kids(rs, 'resource'));

/** Adds `<file href>` to a resource when it has none for that path. */
function listFile(resource: XmlElement, href: string): void {
  if (kids(resource, 'file').some((f) => attr(f, 'href') === href)) return;
  const file = elementLike(resource, 'file', { href });
  const at = resource.children.reduce(
    (n, c, i) => (c.kind === 'element' && c.name === 'file' ? i + 1 : n),
    -1,
  );
  const afterMetadata = resource.children.reduce(
    (n, c, i) => (c.kind === 'element' && c.name === 'metadata' ? i + 1 : n),
    0,
  );
  resource.children.splice(at >= 0 ? at : afterMetadata, 0, file);
}

export const PACKAGE_MAKERS: Readonly<Record<string, Maker>> = {
  'PKG-01': (el, doc, problem, context) => {
    const variant = variantOf(problem.messageKey);
    if (variant === 'file-missing')
      return [
        def(
          'delete-listed-file',
          'PKG-01',
          (e, d) => {
            remove(d, e);
            return undefined;
          },
          { params: { href: String(problem.params['href']) } },
        ),
      ];
    if (variant === 'href-not-in-files')
      return [
        def(
          'list-href',
          'PKG-01',
          (e) => {
            listFile(e, attr(e, 'href') ?? '');
            return undefined;
          },
          { params: { href: String(problem.params['href']) } },
        ),
      ];
    if (variant === 'organizations-not-empty') {
      // Titles in the organizations are text of the author: not thrown away unseen.
      const hasText = textOf(el).trim() !== '';
      return [
        hasText
          ? {
              ...def('empty-organizations', 'PKG-01', () => ({
                code: 'fix.PKG-01.reason.organizations-have-text',
              })),
              blocked: { reasonKey: 'fix.PKG-01.reason.organizations-have-text', params: {} },
            }
          : def('empty-organizations', 'PKG-01', (e) => {
              e.children = [];
              return undefined;
            }),
      ];
    }
    if (variant === 'file-not-in-resource') {
      const path = String(problem.params['path']);
      // The resource whose document uses the file; with none or several there is no clear owner.
      const owners = resourceElements(doc.root).filter((r) => {
        const href = attr(r, 'href');
        const docPath =
          href === undefined
            ? undefined
            : resolvePackagePath(`${resourceBase(doc.root, r)}x`, href);
        const used = docPath === undefined ? undefined : context.package?.documents?.get(docPath);
        return (
          used !== undefined &&
          fileReferences(used).some((x) => resolvePackagePath(docPath, x.ref) === path)
        );
      });
      const owner = owners.length === 1 ? owners[0] : undefined;
      if (!owner) return [];
      const ownerId = attr(owner, 'identifier');
      return [
        def(
          'list-file',
          'PKG-01',
          (_e, d) => {
            const target = resourceElements(d.root).find((r) => attr(r, 'identifier') === ownerId);
            if (!target) return { code: 'fix.gone' };
            listFile(target, hrefIn(resourceBase(d.root, target), path));
            return undefined;
          },
          { params: { path } },
        ),
      ];
    }
    return [];
  },
  'PKG-02': (el, _doc, problem) => {
    const current = /^imsqti_([a-z]+)_xmlv3p0$/.exec(attr(el, 'type') ?? '')?.[1];
    const rootOf: Record<string, string> = {
      'qti-assessment-item': 'item',
      'qti-assessment-test': 'test',
      'qti-assessment-section': 'section',
      'qti-assessment-stimulus': 'stimulus',
    };
    const kind = problem.params['root'] ? rootOf[String(problem.params['root'])] : undefined;
    if (!kind || !current) return [];
    return [
      def(
        'use-found-type',
        'PKG-02',
        (e) => {
          e.attributes['type'] = `imsqti_${kind}_xmlv3p0`;
          return undefined;
        },
        { params: { value: `imsqti_${kind}_xmlv3p0` } },
      ),
    ];
  },
  'PKG-04': (_el, _doc, problem) => {
    const variant = variantOf(problem.messageKey);
    const value = String(problem.params['metadata']);
    const name = variant === 'identifier-mismatch' ? 'identifier' : 'title';
    // The title of the question is leading: the label in the package list follows it (first fix).
    const own =
      name === 'title'
        ? [
            def('use-document-title', 'PKG-04', () => undefined, {
              params: { value: String(problem.params['document']) },
              onLabel: { from: value, to: String(problem.params['document']) },
            }),
          ]
        : [];
    return [
      ...own,
      def(
        `use-metadata-${name}`,
        'PKG-04',
        (e) => {
          e.attributes[name] = value;
          return undefined;
        },
        { params: { value } },
      ),
    ];
  },
  'PKG-06': (el, _doc, problem) => {
    const languages = String(problem.params['languages'])
      .split(/\s+/)
      .filter((l) => l !== '');
    const general = elements(el).find((c) => c.name === 'general');
    if (!general || languages.length === 0) return [];
    return [
      def(
        'add-languages',
        'PKG-06',
        (e) => {
          const g = elements(e).find((c) => c.name === 'general');
          if (!g) return { code: 'fix.gone' };
          for (const lang of languages) {
            const language = elementLike(g, 'language', {});
            language.children.push({ kind: 'text', value: lang });
            const at = g.children.reduce(
              (n, c, i) =>
                c.kind === 'element' && ['identifier', 'title', 'language'].includes(c.name)
                  ? i + 1
                  : n,
              0,
            );
            g.children.splice(at, 0, language);
          }
          return undefined;
        },
        { params: { languages: languages.join(' ') } },
      ),
    ];
  },
};

export const PACKAGE_MESSAGES_EN: Readonly<Record<string, string>> = {
  'fix.PKG-01.delete-listed-file': 'Delete "{href}" from the list of files',
  'fix.PKG-01.list-href': 'List "{href}" among its files',
  'fix.PKG-01.empty-organizations': 'Empty the organizations',
  'fix.PKG-01.reason.organizations-have-text': 'There are titles in it: delete them yourself.',
  'fix.PKG-01.list-file': 'List "{path}" with the question that uses it',
  'fix.PKG-02.use-found-type': 'Make the type {value}',
  'fix.PKG-04.use-metadata-identifier': 'Use the identifier from the metadata: "{value}"',
  'fix.PKG-04.use-document-title': 'Use the title of the file: "{value}"',
  'fix.PKG-04.use-metadata-title': 'Use the title from the metadata: "{value}"',
  'fix.PKG-06.add-languages': 'Add the missing languages: {languages}',
};
