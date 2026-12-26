import type { XmlElement } from '@qti3-editor/qti-model';
import { DOMSerializer, Fragment, type Node as PMNode, Slice } from '@tiptap/pm/model';
import type { EditorProps } from '@tiptap/pm/view';
import { schema } from '../page/schema';
import { freeResponseIdentifier } from './choice';
import { numbered } from './interactions/textShared';

/**
 * Copy and paste inside the app. HTML has no form for a question, a formula, feedback, a video or a
 * collapsible text, so the clipboard HTML holds only an empty frame of them, and a cut question would
 * be lost for good. The page therefore keeps what it copied, exactly as it was, and marks the HTML with
 * the number of that copy; a paste of marked HTML takes the kept copy. Another program sees the same
 * HTML as before.
 */

const COPY_ATTR = 'data-qe-copy';
/** Dragging and other tabs make copies too; the one on the clipboard may be a few back. */
const KEEP = 10;
const session = Math.random().toString(36).slice(2);
const copies = new Map<string, Slice>();
let made = 0;
let current: string | null = null;

/** HTML keeps this content: every kind of node in it has a rule to read it back. */
function survivesHtml(content: Fragment): boolean {
  let ok = true;
  content.descendants((node) => {
    if (!node.isText && !node.type.spec.parseDOM) ok = false;
    return ok;
  });
  return ok;
}

/**
 * What a selection holds without the frames it only lies in: words selected in a feedback block are
 * those words, not a feedback block with them.
 */
function withoutOpenFrames(slice: Slice): Fragment {
  let { content, openStart, openEnd } = slice;
  while (openStart > 0 && openEnd > 0 && content.childCount === 1) {
    const inner = content.firstChild?.content;
    if (!inner || inner.childCount === 0) break;
    const stands = inner.content.every((n) => n.isInline || n.type.isInGroup('block'));
    // One sentence of a gap match or hottext question: its words.
    if (!stands && inner.childCount !== 1) break;
    content = inner;
    openStart -= 1;
    openEnd -= 1;
  }
  return content;
}

const isWhole = (content: Fragment): boolean => {
  try {
    content.forEach((node) => {
      node.check();
    });
    return true;
  } catch {
    return false; // part of a question: without its word bank it is not one
  }
};

const base = DOMSerializer.fromSchema(schema);
const serializer = new DOMSerializer(base.nodes, base.marks);
serializer.serializeFragment = (fragment, options, target) => {
  const dom = base.serializeFragment(fragment, options, target);
  if (current !== null)
    for (const child of Array.from(dom.childNodes))
      if (child.nodeType === 1) {
        (child as Element).setAttribute(COPY_ATTR, current);
        break;
      }
  return dom;
};

/** The editor props that keep a copy of what goes to the clipboard. */
export const copyProps: Pick<EditorProps, 'clipboardSerializer' | 'transformCopied'> = {
  clipboardSerializer: serializer,
  transformCopied(slice) {
    current = null;
    const content = withoutOpenFrames(slice);
    if (!survivesHtml(content) && isWhole(content)) {
      made += 1;
      current = `${session}-${String(made)}`;
      copies.set(current, new Slice(content, 0, 0));
      for (const old of [...copies.keys()].slice(0, -KEEP)) copies.delete(old);
    }
    return slice;
  },
};

/** The copy this clipboard HTML was marked with, or null for HTML from elsewhere. */
export function keptCopy(html: string): Slice | null {
  const id = new RegExp(`${COPY_ATTR}="([^"]+)"`).exec(html)?.[1];
  return (id === undefined ? undefined : copies.get(id)) ?? null;
}

const VARIABLES = ['response-identifier', 'string-identifier'] as const;

type Attributes = XmlElement['attributes'];

interface Taken {
  variables: Set<string>;
  ids: Set<string>;
}

function takenIn(doc: PMNode): Taken {
  const taken: Taken = { variables: new Set(), ids: new Set() };
  const note = (attributes: Attributes) => {
    for (const name of VARIABLES) if (attributes[name]) taken.variables.add(attributes[name]);
    if (attributes['id']) taken.ids.add(attributes['id']);
  };
  const walk = (el: XmlElement) => {
    note(el.attributes);
    for (const c of el.children) if (c.kind === 'element') walk(c);
  };
  const seen = (value: unknown) => {
    if (Array.isArray(value)) value.forEach(seen);
    else if (isElement(value)) walk(value);
  };
  doc.descendants((node) => {
    if (typeof node.attrs['id'] === 'string') taken.ids.add(node.attrs['id']);
    const own = node.attrs['xmlAttrs'] as Attributes | undefined;
    if (own) note(own);
    seen(node.attrs['xml']);
    seen(node.attrs['content']);
  });
  return taken;
}

const isElement = (value: unknown): value is XmlElement =>
  typeof value === 'object' && value !== null && (value as { kind?: unknown }).kind === 'element';

/**
 * `content` made ready for `doc`: a question whose response variable the document already has gets a
 * free one (info§2.2.2.2: a response variable is bound to one interaction only), and an `id` that is
 * already there is left out (`xs:ID`, unique in the file).
 */
export function freshFor(doc: PMNode, content: Fragment): Fragment {
  const taken = takenIn(doc);
  const attributes = (before: Attributes): Attributes => {
    const next = { ...before };
    for (const name of VARIABLES) {
      const value = next[name];
      if (!value) continue;
      if (taken.variables.has(value))
        next[name] =
          name === 'response-identifier'
            ? freeResponseIdentifier(taken.variables)
            : numbered(`${value}_`, taken.variables);
      taken.variables.add(next[name] ?? value);
    }
    const id = next['id'];
    if (id !== undefined) {
      if (taken.ids.has(id)) delete next['id'];
      else taken.ids.add(id);
    }
    return next;
  };
  const element = (el: XmlElement): XmlElement => ({
    ...el,
    attributes: attributes(el.attributes),
    children: el.children.map((c) => (c.kind === 'element' ? element(c) : c)),
  });
  const xml = (value: unknown): unknown =>
    Array.isArray(value) ? value.map(xml) : isElement(value) ? element(value) : value;
  const walk = (fragment: Fragment): Fragment =>
    Fragment.fromArray(
      fragment.content.map((node) => {
        if (node.isText) return node;
        const attrs: Record<string, unknown> = { ...node.attrs };
        if (typeof attrs['id'] === 'string') {
          if (taken.ids.has(attrs['id'])) attrs['id'] = null;
          else taken.ids.add(attrs['id']);
        }
        if (attrs['xmlAttrs']) attrs['xmlAttrs'] = attributes(attrs['xmlAttrs'] as Attributes);
        for (const name of ['xml', 'content']) if (attrs[name]) attrs[name] = xml(attrs[name]);
        return node.type.create(attrs, walk(node.content), node.marks);
      }),
    );
  return walk(content);
}
