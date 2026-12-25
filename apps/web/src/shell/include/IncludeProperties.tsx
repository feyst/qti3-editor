import type { PageEditor } from '@qti3-editor/editor';
import { cp, resolveIncludes, type XmlElement, type XmlNode } from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { useMemo, useState } from 'react';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import { Row } from '../propsParts';
import { fragmentFiles, fragmentXml, relativeHref, targetOf } from './ops';

const isEl = (n: XmlNode, name: string): n is XmlElement => n.kind === 'element' && n.name === name;
const textOf = (n: XmlNode): string =>
  n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(textOf).join('') : '';

/** The fallback as plain text, or null when it holds markup. */
const fallbackText = (include: XmlElement): { text: string; markup: boolean } => {
  const fb = include.children.find((c) => isEl(c, 'fallback'));
  if (!fb) return { text: '', markup: false };
  return { text: textOf(fb), markup: fb.children.some((c) => c.kind === 'element') };
};

function withFallback(include: XmlElement, text: string): XmlElement {
  const rest = include.children.filter((c) => !isEl(c, 'fallback'));
  if (text === '') return { ...include, children: rest };
  const fb: XmlElement = {
    kind: 'element',
    name: 'fallback',
    prefix: include.prefix,
    ns: include.ns,
    namespaces: {},
    attributes: {},
    children: [{ kind: 'text', value: text }],
  };
  return { ...include, children: [...rest, fb] };
}

const withoutAttr = (include: XmlElement, name: string): XmlElement => {
  const attributes = { ...include.attributes };
  Reflect.deleteProperty(attributes, name);
  return { ...include, attributes };
};

/**
 * Properties of an included file (ADR 0019, addition of 2026-12-05): *Included file*, *Fallback text*,
 * a note with *Remove* for what QTI forbids, and what the include shows, read-only.
 */
export function IncludeProperties({
  editor,
  node,
  pos,
  docId,
}: {
  editor: PageEditor;
  node: PMNode;
  pos: number;
  docId: string;
}) {
  const { controller } = useShell();
  const include = node.attrs['xml'] as XmlElement;
  const href = include.attributes['href'] ?? '';
  const data = controller.packageData();
  const pkg = useMemo(
    () => (data ? (cp.openPackageData(data).opened?.package ?? null) : null),
    [data],
  );
  const fragments = useMemo(() => (pkg ? fragmentFiles(pkg) : []), [pkg]);
  const [fallback, setFallback] = useState<string | null>(null);
  const fb = fallbackText(include);
  const known = fragments.some((f) => relativeHref(docId, f.path) === href);

  const target = href === '' ? undefined : targetOf(controller.pathOfDoc(docId), href);
  const write = (next: XmlElement) => {
    editor.setNodeAttrs(pos, { xml: next });
  };
  const preview = useMemo(() => {
    if (!pkg || href === '') return null;
    const target = targetOf(docId, href);
    if (!target) return null;
    const xml = fragmentXml(pkg, fragments);
    // The include is looked at inside a holder: only includes below the root are followed.
    const holder: XmlElement = {
      kind: 'element',
      name: 'div',
      prefix: null,
      ns: null,
      namespaces: {},
      attributes: {},
      children: [{ ...include, children: [] }],
    };
    const result = resolveIncludes(holder, { fragments: xml, base: docId });
    const followed = result.followed.length > 0;
    const root = followed ? result.element : null;
    return {
      text: root ? textOf(root).replaceAll(/\s+/g, ' ').trim() : '',
      why: result.messages.map((m) => editorT(`include.why.${m.code}`, m.params)),
      followed,
    };
  }, [pkg, include, href, docId, fragments]);

  return (
    <>
      <Row id="include.href" label={editorT('include.props.file')}>
        {(f) => (
          <select
            {...f}
            className="qe-input"
            value={href}
            disabled={!pkg}
            onChange={(e) => {
              write({ ...include, attributes: { ...include.attributes, href: e.target.value } });
            }}
          >
            <option value="">{editorT('include.props.noFile')}</option>
            {href !== '' && !known ? (
              <option value={href}>{editorT('include.props.missing', { href })}</option>
            ) : null}
            {fragments.map((fr) => (
              <option key={fr.identifier} value={relativeHref(docId, fr.path)}>
                {fr.path}
              </option>
            ))}
          </select>
        )}
      </Row>
      {href === '' ? <p className="qe-hint">{editorT('include.props.noHref')}</p> : null}
      {target && pkg?.files.has(target) ? (
        <p>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              controller.openItem({
                id: target,
                title: target.split('/').pop() ?? target,
                folder: '',
                draft: false,
                kind: 'fragment',
              });
            }}
          >
            {editorT('include.props.open')}
          </button>
        </p>
      ) : null}
      <Row id="include.fallback" label={editorT('include.props.fallback')}>
        {(f) => (
          <input
            {...f}
            type="text"
            className="qe-input"
            readOnly={fb.markup}
            value={fallback ?? fb.text}
            onChange={(e) => {
              setFallback(e.target.value);
            }}
            onBlur={() => {
              if (fallback !== null) write(withFallback(include, fallback));
              setFallback(null);
            }}
          />
        )}
      </Row>
      <p className="qe-hint">
        {fb.markup ? editorT('include.props.markup') : editorT('include.props.fallbackHint')}
      </p>
      {(['xpointer', 'parse'] as const)
        .filter((name) => include.attributes[name] !== undefined)
        .map((name) => (
          <p key={name} className="qe-hint" role="note">
            {editorT('include.props.notQti', {
              what: name === 'xpointer' ? 'xpointer' : 'parse="text"',
            })}{' '}
            <button
              type="button"
              className="qe-linkbtn"
              onClick={() => {
                write(withoutAttr(include, name));
              }}
            >
              {editorT('include.props.remove')}
            </button>
          </p>
        ))}
      {preview ? (
        <div data-include-preview>
          <p className="qe-field-label">{editorT('include.props.preview')}</p>
          {preview.followed ? (
            <p className="qe-hint">{preview.text || editorT('include.props.previewEmpty')}</p>
          ) : (
            <p className="qe-hint">
              {editorT('include.props.previewNone', { why: preview.why.join(' ') })}
            </p>
          )}
        </div>
      ) : null}
    </>
  );
}
