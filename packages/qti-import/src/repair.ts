/**
 * Puts right what an invalid 2.x source has one sure meaning for (corpus groups B3 to B5): parts in
 * the wrong order or place before conversion (`repairSource`), missing required attributes and
 * values written in another form after it (`repairConverted`). Everything it does is reported; what it
 * cannot put right is left to the check of the output.
 */
import {
  allowsChild,
  attributesOf,
  checkAttributeValue,
  type XmlElement,
  type XmlNode,
} from '@qti3-editor/qti-model';
import { ELEMENT_MAP } from './generated/mapping';

export interface Repair {
  readonly kind: 'structure' | 'formatting' | 'required' | 'description' | 'value' | 'dropped';
  /** The element by its name in the tree it was found in. */
  readonly el: XmlElement;
  readonly attribute?: string;
  readonly was?: string;
  readonly now?: string;
}

const elements = (el: XmlElement) =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');
const blank = (n: XmlNode) =>
  n.kind === 'comment' || n.kind === 'pi' || (n.kind === 'text' && n.value.trim() === '');

// ---- before conversion (2.x names) ----------------------------------------------------------

const BODY = ['qti-assessment-item', 'qti-item-body'];

/** An inline element that 3.0.1 takes in a block, but not between the blocks of an item body. */
function loose(n: XmlNode, ns: string | null): boolean {
  if (n.kind === 'text') return n.value.trim() !== '';
  if (n.kind !== 'element' || n.ns !== ns) return false;
  const to = ELEMENT_MAP[n.name];
  return to !== undefined && !allowsChild(BODY, to) && allowsChild([...BODY, 'div'], to);
}

const block = (ns: string | null, children: XmlNode[]): XmlElement => ({
  kind: 'element',
  name: 'div',
  prefix: null,
  ns,
  namespaces: {},
  attributes: {},
  children,
});

/** Changes the parsed 2.x tree in place. */
export function repairSource(root: XmlElement): Repair[] {
  const ns = root.ns;
  const done: Repair[] = [];
  const made = new Map<XmlNode, Repair>();
  const walk = (el: XmlElement) => {
    const children: XmlNode[] = [];
    let moved = false;
    for (const node of el.children) {
      if (node.kind !== 'element') {
        children.push(node);
        continue;
      }
      // `xmlns=""` in the middle of an item: an HTML element of the item, not a foreign one.
      if (
        (node.ns === null || node.ns === '') &&
        (ELEMENT_MAP[node.name] !== undefined || node.name === 'font')
      ) {
        node.ns = ns;
        if (node.namespaces[''] === '') delete node.namespaces[''];
        moved = true;
      }
      walk(node);
      if (node.ns !== ns) {
        children.push(node);
        continue;
      }
      // What has no counterpart and only dresses up its content: the content stays.
      // An `a` without href is such a thing when it has nothing else either (or only a 2.x name).
      // Around an interaction it stays: taking it away would move the interaction.
      const anchor =
        node.name === 'a' &&
        Object.keys(node.attributes).every((a) => a === 'name') &&
        !elements(node).some((c) => c.name.endsWith('Interaction'));
      if (node.name === 'font' || anchor) {
        done.push({
          kind: 'formatting',
          el: node,
          ...(anchor && node.attributes['name'] !== undefined ? { attribute: 'name' } : {}),
        });
        children.push(...node.children);
        continue;
      }
      // A condition with only an else always runs its rules.
      const condition = /^(response|outcome|template)Condition$/.exec(node.name)?.[1];
      const parts = condition ? elements(node) : [];
      const only = parts.length === 1 && parts[0]?.name === `${condition ?? ''}Else`;
      if (only && elements(parts[0] as XmlElement).length > 0) {
        done.push({ kind: 'structure', el: node });
        children.push(...(parts[0] as XmlElement).children);
        continue;
      }
      children.push(node);
    }
    el.children = children;
    if (moved) done.push({ kind: 'structure', el });
    if (el.ns === ns && (el.name === 'itemBody' || el.name === 'blockquote')) wrap(el);
  };
  const wrap = (el: XmlElement) => {
    if (el.name === 'itemBody' && el.children.every(blank)) {
      el.children = [block(ns, [])];
      done.push({ kind: 'structure', el });
      return;
    }
    const out: XmlNode[] = [];
    let run: XmlNode[] | undefined;
    for (const node of el.children) {
      if (loose(node, ns)) {
        if (!run) {
          run = [];
          const div = block(ns, run);
          const repair: Repair = { kind: 'structure', el };
          made.set(div, repair);
          out.push(div);
          done.push(repair);
        }
        run.push(node);
      } else if (run && blank(node)) run.push(node);
      else {
        run = undefined;
        out.push(node);
      }
    }
    el.children = el.name === 'itemBody' ? out.flatMap(forParagraph) : out;
  };
  /**
   * A run with a loose inline interaction is left as it was: the converter puts it in a paragraph
   * with its sentence (`paragraphLoose`), which reads better than a block around everything.
   */
  const forParagraph = (node: XmlNode): XmlNode[] => {
    if (!made.has(node)) return [node];
    const run = node as XmlElement;
    if (!elements(run).some((c) => /^(textEntry|inlineChoice|endAttempt)Interaction$/.test(c.name)))
      return [node];
    done.splice(done.indexOf(made.get(node) as Repair), 1);
    return run.children;
  };
  walk(root);
  return done;
}

// ---- after conversion (3.0.1 names) ---------------------------------------------------------

/** The order the XSD asks for, where 2.x sources are found to use another. */
const ORDER: Readonly<Record<string, readonly string[]>> = {
  'qti-assessment-item': [
    'qti-context-declaration',
    'qti-response-declaration',
    'qti-outcome-declaration',
    'qti-template-declaration',
    'qti-template-processing',
    'qti-assessment-stimulus-ref',
    'qti-companion-materials-info',
    'qti-stylesheet',
    'qti-item-body',
    'qti-catalog-info',
    'qti-response-processing',
    'qti-modal-feedback',
  ],
  'qti-response-declaration': [
    'qti-default-value',
    'qti-correct-response',
    'qti-mapping',
    'qti-area-mapping',
  ],
  'qti-outcome-declaration': ['qti-default-value', 'qti-match-table', 'qti-interpolation-table'],
};

/** Values for required attributes that say nothing the author did not mean. */
const DEFAULTS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'qti-assessment-item': { adaptive: 'false', 'time-dependent': 'false' },
  'qti-test-part': { 'navigation-mode': 'nonlinear', 'submission-mode': 'individual' },
  'qti-assessment-section': { visible: 'true' },
  'qti-gap-text': { 'match-max': '1' },
  'qti-gap-img': { 'match-max': '1' },
  'qti-simple-associable-choice': { 'match-max': '1' },
};
const TITLED = new Set(['qti-assessment-item', 'qti-assessment-test', 'qti-assessment-section']);
const NAMED = new Set([
  ...TITLED,
  'qti-test-part',
  'qti-assessment-item-ref',
  'qti-simple-choice',
  'qti-inline-choice',
  'qti-hottext',
  'qti-gap',
  'qti-gap-text',
  'qti-gap-img',
  'qti-simple-associable-choice',
]);

/** The value in the form 3.0.1 writes it (`SINGLE`, `TRUE`), if it is one. */
function written(
  info: { readonly kind: string; readonly values?: readonly string[] },
  value: string,
): string | undefined {
  const low = value.trim().toLowerCase();
  if (info.kind === 'boolean') return low === 'true' || low === 'false' ? low : undefined;
  return info.values?.find((v) => v.toLowerCase() === low);
}

/** Changes the converted tree in place. */
export function repairConverted(root: XmlElement): Repair[] {
  const done: Repair[] = [];
  const taken = new Set<string>();
  const collect = (el: XmlElement) => {
    const id = el.attributes['identifier'];
    if (id !== undefined) taken.add(id);
    elements(el).forEach(collect);
  };
  collect(root);
  const newName = (el: XmlElement) => {
    const base = el.name.replace(/^qti-(assessment-)?/, '').replaceAll('-', '_');
    let n = 1;
    while (taken.has(`${base}_${String(n)}`)) n += 1;
    taken.add(`${base}_${String(n)}`);
    return `${base}_${String(n)}`;
  };
  const fill = (el: XmlElement, name: string, value: string) => {
    el.attributes[name] = value;
    done.push({ kind: 'required', el, attribute: name, now: value });
  };

  const walk = (el: XmlElement) => {
    const known = attributesOf(el.name)?.all ?? [];
    for (const [name, value] of Object.entries(el.attributes)) {
      const info = known.find((a) => a.name === name);
      if (value === undefined || !info) continue;
      if (!['enum', 'boolean', 'integer', 'number'].includes(info.kind)) continue;
      if (checkAttributeValue(info, value) === undefined) continue;
      const now = written(info, value);
      if (now !== undefined) {
        el.attributes[name] = now;
        done.push({ kind: 'value', el, attribute: name, was: value, now });
      } else if (!info.required) {
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- the attribute map of the tree
        delete el.attributes[name];
        done.push({ kind: 'dropped', el, attribute: name, was: value });
      }
    }
    if (NAMED.has(el.name) && !el.attributes['identifier']) fill(el, 'identifier', newName(el));
    if (TITLED.has(el.name) && el.attributes['title'] === undefined)
      fill(el, 'title', el.attributes['identifier'] ?? '');
    for (const [name, value] of Object.entries(DEFAULTS[el.name] ?? {}))
      if (el.attributes[name] === undefined) fill(el, name, value);
    if (el.name === 'img' && el.attributes['alt'] === undefined) {
      el.attributes['alt'] = '';
      done.push({ kind: 'description', el, attribute: 'alt' });
    }

    const order = ORDER[el.name];
    if (order) {
      const rank = (c: XmlElement) => {
        const i = order.indexOf(c.name);
        return i < 0 ? order.length : i;
      };
      const before = elements(el);
      const after = [...before].sort((a, b) => rank(a) - rank(b));
      if (after.some((c, i) => c !== before[i])) {
        let next = 0;
        el.children = el.children.map((c) => (c.kind === 'element' ? (after[next++] ?? c) : c));
        done.push({ kind: 'structure', el });
      }
    }
    elements(el).forEach(walk);
  };
  walk(root);
  return done;
}
