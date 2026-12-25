import { elementNameOf, type AttributeHolder } from '@qti3-editor/editor';
import type { XmlElement, XmlNode } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { useState } from 'react';
import type { ControlId } from '../controls';
import { editorT } from '../editorTexts';
import { Row, setAttrs, type Selected } from '../propsParts';
import { AttributeRows } from './SharedAttributes';
import { PART_ATTRIBUTES } from './inner';

/**
 * The attributes of the parts of a question (prompt, answers, gaps, areas, ...) in the tab
 * Accessibility: style names, language, direction, sound, keep out of read-aloud and the naming
 * ARIA attributes (ADR 0074 G2).
 * A part is an element in the XML of the interaction, or a node of the page for the text of Gap
 * match and Hottext.
 */

const PARTS: ReadonlySet<string> = new Set([
  'qti-prompt',
  'qti-simple-choice',
  'qti-simple-associable-choice',
  'qti-inline-choice',
  'qti-gap-text',
  'qti-gap-img',
  'qti-gap',
  'qti-hottext',
  'qti-label',
  'qti-hotspot-choice',
  'qti-associable-hotspot',
]);

interface Part {
  readonly element: string;
  readonly text: string;
  readonly holder: AttributeHolder;
  readonly write: (patch: Record<string, unknown>) => void;
}

const textOfNodes = (nodes: readonly XmlNode[] = []): string =>
  nodes
    .map((c) => (c.kind === 'text' ? c.value : c.kind === 'element' ? textOfNodes(c.children) : ''))
    .join('');

/** The parts inside the XML of an element; `replace` writes a changed element back. */
function xmlParts(el: XmlElement, replace: (next: XmlElement) => void): Part[] {
  return el.children.flatMap((child, i): Part[] => {
    if (child.kind !== 'element') return [];
    const write = (next: XmlElement) => {
      replace({ ...el, children: el.children.map((c, j) => (j === i ? next : c)) });
    };
    const inner = xmlParts(child, write);
    if (!PARTS.has(child.name)) return inner;
    return [
      {
        element: child.name,
        text: textOfNodes(child.children).trim() || (child.attributes['identifier'] ?? ''),
        holder: { type: { name: child.name }, attrs: { xml: child } },
        write: (patch) => {
          const next = patch['xml'] as XmlElement | undefined;
          if (next) write(next);
        },
      },
      ...inner,
    ];
  });
}

function partsOf({ node, pos, editor }: Selected): Part[] {
  const xml = node.attrs['xml'] as XmlElement | null | undefined;
  if (xml)
    return xmlParts(xml, (next) => {
      setAttrs(editor, pos, { xml: next });
    });
  const parts: Part[] = [];
  node.descendants((child, offset) => {
    const element = elementNameOf(child);
    if (element === undefined || !PARTS.has(element)) return true;
    const own = child.attrs['xmlAttrs'] as Record<string, string> | undefined;
    parts.push({
      element,
      // A hottext keeps its words in the node (`content`), not as text of the page.
      text:
        (
          child.textContent || textOfNodes(child.attrs['content'] as XmlNode[] | undefined)
        ).trim() ||
        (own?.['identifier'] ?? ''),
      holder: child,
      write: (patch) => {
        setAttrs(editor, pos + 1 + offset, patch);
      },
    });
    return true;
  });
  return parts;
}

// `data-*` counts as covered too: no free data attributes on a part.
const covered = (name: string): boolean => !PART_ATTRIBUTES.has(name);

export function PartAttributes({ sel }: { sel: Selected }) {
  const [which, setWhich] = useState(0);
  const parts = partsOf(sel);
  const index = which < parts.length ? which : 0;
  const part = parts[index];
  if (!part) return null;
  const nameOf = (p: Part) =>
    editorT('page.attr.part.item', { kind: editorT(`page.attr.part.${p.element}`), text: p.text });
  return (
    <div className="qe-contents" data-part-attributes>
      <PropertySection title={editorT('page.attr.part')} defaultOpen={false}>
        <Row id={'page.attr.scope' as ControlId} label={editorT('page.attr.scope')}>
          {(f) => (
            <select
              {...f}
              className="qe-input"
              value={index}
              onChange={(e) => {
                setWhich(Number(e.target.value));
              }}
            >
              {parts.map((p, i) => (
                <option key={i} value={i}>
                  {nameOf(p)}
                </option>
              ))}
            </select>
          )}
        </Row>
        <AttributeRows
          key={`${String(sel.pos)}-${String(index)}-${part.element}`}
          object={part.holder}
          write={part.write}
          covered={covered}
        />
      </PropertySection>
    </div>
  );
}
