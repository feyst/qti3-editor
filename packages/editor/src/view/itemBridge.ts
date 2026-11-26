import {
  createElement,
  type ItemDocument,
  type QtiChild,
  rp,
  text,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import type { Node as PMNode } from '@tiptap/pm/model';
import { applyDocToItem, itemToDoc } from '../page/mapping';
import { nodeType } from '../page/schemaAccess';
import { type PageProblem, pageProblems } from '../page/problems';
import { bodyOf, interactionIdentifiers } from './choice';

/** The document of the item body, or one empty paragraph when the item has none. */
export function initialDoc(item: ItemDocument): PMNode {
  return itemToDoc(item) ?? nodeType('doc').create(null, nodeType('paragraph').create());
}

/** Order of the children of `qti-assessment-item` (ASI 3.0.1). */
const ORDER = [
  'qti-context-declaration',
  'qti-response-declaration',
  'qti-outcome-declaration',
  'qti-template-declaration',
  'qti-template-processing',
  'qti-assessment-stimulus-ref',
  'qti-companion-materials-info',
  'qti-stylesheet',
  'qti-catalog-info',
  'qti-item-body',
  'qti-response-processing',
  'qti-modal-feedback',
];

const isEl = (n: XmlNode, name?: string): n is XmlElement =>
  n.kind === 'element' && (name === undefined || n.name === name);

function insertInOrder(children: XmlNode[], el: XmlElement): void {
  const rank = ORDER.indexOf(el.name);
  let at = 0;
  children.forEach((c, i) => {
    if (isEl(c) && ORDER.indexOf(c.name) <= rank) at = i + 1;
  });
  children.splice(at, 0, el);
}

interface Binding {
  cardinality: 'single' | 'multiple' | 'ordered';
  baseType: string;
}

/** The response declaration an interaction needs (BIND-01); `null` for kinds not covered yet. */
function bindingOf(el: XmlElement): Binding | null {
  switch (el.name) {
    case 'qti-choice-interaction': {
      const max = el.attributes['max-choices'];
      return {
        cardinality: max === undefined || max === '1' ? 'single' : 'multiple',
        baseType: 'identifier',
      };
    }
    case 'qti-inline-choice-interaction':
      return { cardinality: 'single', baseType: 'identifier' };
    case 'qti-text-entry-interaction':
    case 'qti-extended-text-interaction':
      return { cardinality: 'single', baseType: 'string' };
    case 'qti-order-interaction':
      return { cardinality: 'ordered', baseType: 'identifier' };
    default:
      return null;
  }
}

function interactionsIn(doc: PMNode): Map<string, XmlElement> {
  const out = new Map<string, XmlElement>();
  doc.descendants((n) => {
    if (n.type.name === 'interaction' || n.type.name === 'interaction_inline') {
      const xml = n.attrs['xml'] as XmlElement | null;
      const id = xml?.attributes['response-identifier'];
      if (xml && id !== undefined && !out.has(id)) out.set(id, xml);
    }
    return true;
  });
  return out;
}

/**
 * BIND-01 and scoring follow the interactions (vlak.md section 2): a declaration is created for an
 * interaction that has none, and removed when its interaction was in the item body that was read
 * and is gone from the document. Declarations nobody touched stay as they are. With one fresh
 * `RESPONSE` and no response processing yet, `SCORE` and the match-correct template are added.
 */
function syncDeclarations(
  written: ItemDocument,
  original: ItemDocument,
  doc: PMNode,
): ItemDocument {
  const inDoc = interactionsIn(doc);
  const originalBody = bodyOf(original);
  const before = new Set(originalBody ? interactionIdentifiers(originalBody) : []);
  const children = [...written.root.children];
  let changed = false;

  for (const id of before) {
    if (inDoc.has(id)) continue;
    const at = children.findIndex(
      (c) => isEl(c, 'qti-response-declaration') && c.attributes['identifier'] === id,
    );
    if (at >= 0) {
      children.splice(at, 1);
      changed = true;
    }
  }
  if (before.size > 0 && inDoc.size === 0) {
    const rp = children.findIndex(
      (c) =>
        isEl(c, 'qti-response-processing') &&
        c.attributes['template'] !== undefined &&
        c.children.length === 0,
    );
    if (rp >= 0) {
      children.splice(rp, 1);
      changed = true;
    }
  }

  const declared = new Set(
    children
      .filter((c): c is XmlElement => isEl(c, 'qti-response-declaration'))
      .map((c) => c.attributes['identifier'] ?? ''),
  );
  let added = false;
  for (const [id, xml] of inDoc) {
    const binding = bindingOf(xml);
    if (declared.has(id) || !binding) continue;
    insertInOrder(
      children,
      createElement('qti-response-declaration', {
        identifier: id,
        cardinality: binding.cardinality,
        'base-type': binding.baseType as 'identifier',
      }),
    );
    added = true;
    changed = true;
  }
  const hasRp = children.some((c) => isEl(c, 'qti-response-processing'));
  if (added && !hasRp && inDoc.size === 1 && inDoc.has('RESPONSE')) {
    if (
      !children.some(
        (c) => isEl(c, 'qti-outcome-declaration') && c.attributes['identifier'] === 'SCORE',
      )
    ) {
      insertInOrder(
        children,
        createElement(
          'qti-outcome-declaration',
          { identifier: 'SCORE', cardinality: 'single', 'base-type': 'float' },
          [
            createElement('qti-default-value', {}, [
              createElement('qti-value', {}, [text('0')] as QtiChild<'qti-value'>[]),
            ] as QtiChild<'qti-default-value'>[]),
          ] as QtiChild<'qti-outcome-declaration'>[],
        ),
      );
    }
    insertInOrder(
      children,
      createElement('qti-response-processing', {
        template: `${rp.RPTEMPLATE_BASE}match_correct.xml`,
      }),
    );
  }
  if (!changed) return written;
  return { ...written, root: { ...written.root, children } };
}

/**
 * The item as it is saved: the body written from `doc` (the same path as Save) and the
 * declarations of the interactions kept in step. ADR 0013: this never refuses; open problems
 * are listed by {@link pageProblemsFor}.
 */
export function writeItem(item: ItemDocument, doc: PMNode): ItemDocument {
  return syncDeclarations(applyDocToItem(item, doc), item, doc);
}

/**
 * Problems of the item as it would be saved, mapped to places in the page. ALT-01 (a picture that
 * is not described yet, `data-qte-needs-description`) comes from the validation layer; the
 * `category` of each problem is kept.
 */
export function pageProblemsFor(item: ItemDocument, doc: PMNode): PageProblem[] {
  return pageProblems(writeItem(item, doc), doc);
}
