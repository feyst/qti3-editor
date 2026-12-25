import type { XmlDocument } from '../xml/nodes';
/**
 * More fixes (group 2: elements to move, unwrap or delete, and values to repair). A fix that takes
 * something away says so in its button and is shown disabled (`blocked`) when what would go has
 * text or data of the author in it.
 *
 * Rules: HOT-01 (`default-not-last`), COORDS-01 (`poly-not-closed`), RUBRIC-01, Q-01, CAT-04,
 * CAT-02 (`multiple-defaults`), TEST-08, TABLE-02, BIND-04 (`unused`), EXPR-04, IDREF-01
 * (`duplicate-id` on `id`), MEDIA-03, TEST-04 (`dot-in-identifier`).
 */
import type { XmlElement, XmlNode, XmlText } from '../xml/nodes';
import { attr, isQ, qDescendants } from './context';
import {
  allElements,
  def,
  drop,
  elements,
  parentOf,
  remove,
  type FixDef,
  type Maker,
} from './fix-kit';
import { pictureFromObject } from './picture';
import { QUOTE_MARKS, refIdentifierDifferences } from './rules/normative';

const variantOf = (messageKey: string): string => messageKey.split('.').pop() ?? '';

const isText = (n: XmlNode | undefined): n is XmlText => n?.kind === 'text';

/** A fix that cannot be done now: shown with the reason (a `fix.*` key), refused by `applyFix`. */
function blockedDef(id: string, rule: string, reasonKey: string): FixDef {
  return {
    ...def(id, rule, () => ({ code: reasonKey })),
    blocked: { reasonKey, params: {} },
  };
}

/** Removes the unescaped `^` and `$` of a pattern (those outside a character class are anchors). */
export function withoutAnchors(pattern: string): string {
  let out = '';
  for (let i = 0; i < pattern.length; i++) {
    const c = pattern[i] ?? '';
    if (c === '\\') {
      out += c + (pattern[i + 1] ?? '');
      i++;
    } else if (c === '[') {
      const close = pattern.indexOf(']', i + 1);
      const end = close < 0 ? pattern.length : close + 1;
      out += pattern.slice(i, end);
      i = end - 1;
    } else if (c !== '^' && c !== '$') out += c;
  }
  return out;
}

/** Replaces a text child by a shortened one; an empty text child goes away. */
function setText(parent: XmlElement, index: number, value: string): void {
  if (value === '') parent.children.splice(index, 1);
  else parent.children[index] = { ...(parent.children[index] as XmlText), value };
}

export const ELEMENT_MAKERS: Readonly<Record<string, Maker>> = {
  'HOT-01': (_el, _doc, problem) =>
    variantOf(problem.messageKey) === 'default-not-last'
      ? [
          def('move-to-end', 'HOT-01', (e, doc) => {
            const parent = parentOf(doc.root, e);
            if (!parent) return { code: 'fix.gone' };
            const siblings = elements(parent).filter((s) => s.name === e.name);
            const last = siblings[siblings.length - 1];
            if (!last || last === e) return { code: 'fix.gone' };
            parent.children = parent.children.filter((c) => c !== e);
            parent.children.splice(parent.children.indexOf(last) + 1, 0, e);
            return undefined;
          }),
        ]
      : [],
  'COORDS-01': (_el, _doc, problem) =>
    variantOf(problem.messageKey) === 'poly-not-closed'
      ? [
          def('close-polygon', 'COORDS-01', (e) => {
            const values = (attr(e, 'coords') ?? '').split(',').map((v) => v.trim());
            e.attributes['coords'] = [...values, values[0] ?? '', values[1] ?? ''].join(',');
            return undefined;
          }),
        ]
      : [],
  'RUBRIC-01': () => [
    def('unwrap', 'RUBRIC-01', (e, doc) => {
      const parent = parentOf(doc.root, e);
      if (!parent) return { code: 'fix.gone' };
      parent.children.splice(parent.children.indexOf(e), 1, ...e.children);
      return undefined;
    }),
  ],
  'Q-01': (_el, _doc, problem) => {
    const variant = variantOf(problem.messageKey);
    const position = String(problem.params['position']);
    return [
      def('remove-quotes', 'Q-01', (e, doc) => {
        if (variant === 'quote-inside') {
          const at = position === 'start' ? 0 : e.children.length - 1;
          const text = e.children[at];
          if (!isText(text)) return { code: 'fix.gone' };
          const value = position === 'start' ? text.value.slice(1) : text.value.slice(0, -1);
          setText(e, at, value);
          return undefined;
        }
        const parent = parentOf(doc.root, e);
        if (!parent) return { code: 'fix.gone' };
        const at = parent.children.indexOf(e) + (position === 'before' ? -1 : 1);
        const text = parent.children[at];
        if (!isText(text)) return { code: 'fix.gone' };
        const mark = position === 'before' ? text.value.slice(-1) : text.value.slice(0, 1);
        if (!QUOTE_MARKS.has(mark)) return { code: 'fix.gone' };
        setText(parent, at, position === 'before' ? text.value.slice(0, -1) : text.value.slice(1));
        return undefined;
      }),
    ];
  },
  'CAT-04': (_el, _doc, problem) => [
    def(
      variantOf(problem.messageKey) === 'empty-card' ? 'delete-card' : 'delete-entry',
      'CAT-04',
      (e, doc) => {
        remove(doc, e);
        return undefined;
      },
    ),
  ],
  'CAT-02': (_el, _doc, problem) =>
    variantOf(problem.messageKey) === 'multiple-defaults'
      ? [
          def(
            'not-default',
            'CAT-02',
            (e) => {
              drop(e, 'default');
              return undefined;
            },
            { all: true },
          ),
        ]
      : [],
  'TEST-08': (el, doc) => {
    const id = attr(el, 'identifier');
    // Instructions are text of the author; a jump that points at the section would be left hanging.
    if (el.children.some((c) => c.kind === 'element' && isQ(c, 'qti-rubric-block')))
      return [blockedDef('delete-section', 'TEST-08', 'fix.TEST-08.reason.has-instructions')];
    if (
      id !== undefined &&
      [doc.root, ...qDescendants(doc.root)].some((e) => attr(e, 'target') === id)
    )
      return [blockedDef('delete-section', 'TEST-08', 'fix.TEST-08.reason.is-target')];
    // A test part (or section) needs at least one part in it: the last one is not deleted.
    const parent = parentOf(doc.root, el);
    if (
      parent &&
      !elements(parent).some(
        (c) => c !== el && /^qti-assessment-(section|item-ref|section-ref)$/.test(c.name),
      )
    )
      return [blockedDef('delete-section', 'TEST-08', 'fix.TEST-08.reason.last-part')];
    return [
      def('delete-section', 'TEST-08', (e, d) => {
        remove(d, e);
        return undefined;
      }),
    ];
  },
  'TABLE-02': (_el, _doc, problem) => {
    const token = String(problem.params['token']);
    const duplicate = variantOf(problem.messageKey) === 'duplicate-token';
    return [
      def(
        duplicate ? 'remove-duplicate' : 'remove-token',
        'TABLE-02',
        (e) => {
          const tokens = (attr(e, 'headers') ?? '').split(/\s+/).filter((t) => t !== '');
          let kept = false;
          const rest = tokens.filter((t) => {
            if (t !== token) return true;
            if (duplicate && !kept) {
              kept = true;
              return true;
            }
            return false;
          });
          if (rest.length === 0) drop(e, 'headers');
          else e.attributes['headers'] = rest.join(' ');
          return undefined;
        },
        { params: { token } },
      ),
    ];
  },
  'BIND-04': (el, _doc, problem) => {
    if (variantOf(problem.messageKey) !== 'unused') return [];
    // A key, a mapping or a default value is data of the author: it is not thrown away unseen.
    const hasData = elements(el).some((c) =>
      isQ(c, 'qti-correct-response', 'qti-mapping', 'qti-area-mapping', 'qti-default-value'),
    );
    return [
      hasData
        ? blockedDef('delete-response', 'BIND-04', 'fix.BIND-04.reason.has-data')
        : def(
            'delete-response',
            'BIND-04',
            (e, d) => {
              remove(d, e);
              return undefined;
            },
            { params: { identifier: String(problem.params['identifier']) } },
          ),
    ];
  },
  'EXPR-04': (el, _doc, problem) => {
    const set = (id: string, name: string, value: string, extra: Record<string, string> = {}) =>
      def(
        id,
        'EXPR-04',
        (e) => {
          e.attributes[name] = value;
          return undefined;
        },
        { params: { value, ...extra } },
      );
    switch (variantOf(problem.messageKey)) {
      case 'index-out-of-range':
        return [set('index-one', 'n', '1')];
      case 'repeats-out-of-range':
        return [set('repeats-one', 'number-repeats', '1')];
      case 'figures-out-of-range': {
        const decimals = String(problem.params['mode']) === 'decimalPlaces';
        return [set('figures-least', 'figures', decimals ? '0' : '1')];
      }
      case 'tolerance-missing':
        return [set('exact', 'tolerance-mode', 'exact')];
      case 'tolerance-count': {
        const tokens = (attr(el, 'tolerance') ?? '').split(/\s+/).filter((t) => t !== '');
        return [set('first-two', 'tolerance', tokens.slice(0, 2).join(' '))];
      }
      case 'tolerance-negative': {
        const tokens = (attr(el, 'tolerance') ?? '').split(/\s+/).filter((t) => t !== '');
        const fixed = tokens.map((t) =>
          !t.includes('{') && Number(t) < 0 ? String(-Number(t)) : t,
        );
        return [set('make-positive', 'tolerance', fixed.join(' '))];
      }
      case 'regex-anchor': {
        const name = String(problem.params['attribute']);
        return [
          def('remove-anchors', 'EXPR-04', (e) => {
            e.attributes[name] = withoutAnchors(e.attributes[name] ?? '');
            return undefined;
          }),
        ];
      }
      default:
        return [];
    }
  },
  'IDREF-01': (_el, _doc, problem) =>
    variantOf(problem.messageKey) === 'duplicate-id' && problem.path.endsWith('@id')
      ? [
          def('new-id', 'IDREF-01', (e, doc) => {
            const used = new Set([doc.root, ...qDescendants(doc.root)].map((x) => attr(x, 'id')));
            const base = attr(e, 'id') ?? 'id';
            let n = 2;
            while (used.has(`${base}-${String(n)}`)) n++;
            e.attributes['id'] = `${base}-${String(n)}`;
            return undefined;
          }),
        ]
      : [],
  'MEDIA-03': (el) =>
    pictureFromObject(el)
      ? [
          def('use-picture', 'MEDIA-03', (object) => {
            const picture = pictureFromObject(object);
            if (picture) Object.assign(object, picture);
            return undefined;
          }),
        ]
      : [],
  'TEST-10': (el, doc, _problem, context) => {
    // Every ref of the test that differs gets the identifier of its item (one click for the 17 of
    // the CAT package), unless that identifier is taken by another element; what pointed at the
    // old identifier follows it, as in TEST-04. A second ref of one item is left: after the first
    // is renamed the item is carried.
    const refs = qDescendants(doc.root).filter((e) => isQ(e, 'qti-assessment-item-ref'));
    const found = refIdentifierDifferences(refs, context.documentPath, context.package?.documents);
    const mine = found.find((f) => f.ref === el);
    if (!mine) return [];
    const taken = new Set([doc.root, ...qDescendants(doc.root)].map((x) => attr(x, 'identifier')));
    const todo: Array<{ ref: XmlElement; id: string; item: string }> = [];
    const donePaths = new Set<string>();
    for (const f of found) {
      if (donePaths.has(f.path) || taken.has(f.item)) continue;
      donePaths.add(f.path);
      taken.add(f.item);
      todo.push({ ref: f.ref, id: f.id, item: f.item });
    }
    if (!todo.some((t) => t.ref === el)) return [];
    const count = todo.length;
    return [
      def(
        'use-item-identifier',
        'TEST-10',
        (_e, d) => {
          const all = [d.root, ...qDescendants(d.root)];
          // The copy has other elements than `doc`: find the refs again by their old identifier.
          for (const t of todo) {
            const ref = all.find(
              (x) => isQ(x, 'qti-assessment-item-ref') && attr(x, 'identifier') === t.id,
            );
            if (!ref) continue;
            ref.attributes['identifier'] = t.item;
            for (const x of all) {
              for (const a of ['target', 'section-identifier'] as const)
                if (x.attributes[a] === t.id) x.attributes[a] = t.item;
              if (isQ(x, 'qti-variable') && attr(x, 'identifier')?.startsWith(`${t.id}.`))
                x.attributes['identifier'] =
                  t.item + (attr(x, 'identifier') ?? '').slice(t.id.length);
            }
          }
          return undefined;
        },
        { params: count > 1 ? { value: mine.item, count } : { value: mine.item }, all: true },
      ),
    ];
  },
  'TEST-04': (el, doc, problem) => {
    const old = attr(el, 'identifier') ?? '';
    if (variantOf(problem.messageKey) !== 'dot-in-identifier') {
      // A duplicate that came in with a referenced section file is renamed in that file.
      return old !== '' && old === problem.params['identifier'] ? renameSecond(old, doc) : [];
    }
    return [
      def(
        'replace-dot',
        'TEST-04',
        (e, doc) => {
          const all = [doc.root, ...qDescendants(doc.root)];
          const used = new Set(all.map((x) => attr(x, 'identifier')));
          const base = old.replaceAll('.', '_');
          let next = base;
          let n = 2;
          while (used.has(next)) next = `${base}_${String(n++)}`;
          for (const x of all) {
            // What points at the old identifier follows it: a jump target, a section of a
            // variable list, and `old.SCORE` style variable names.
            if (x === e) x.attributes['identifier'] = next;
            for (const a of ['target', 'section-identifier'] as const)
              if (x.attributes[a] === old) x.attributes[a] = next;
            if (isQ(x, 'qti-variable') && attr(x, 'identifier')?.startsWith(`${old}.`))
              x.attributes['identifier'] = next + (attr(x, 'identifier') ?? '').slice(old.length);
          }
          return undefined;
        },
        { params: { value: old.replaceAll('.', '_') } },
      ),
    ];
  },
};

/**
 * TEST-04: the second of two parts with one identifier gets one of its own. What points at the
 * identifier stays with the first one, except a jump that only this one is ahead of (info§2.8.3.2:
 * a jump goes forward).
 */
function renameSecond(old: string, doc: XmlDocument): FixDef[] {
  const taken = new Set(allElements(doc.root).map((x) => attr(x, 'identifier')));
  let n = 2;
  while (taken.has(`${old}_${String(n)}`)) n += 1;
  const next = `${old}_${String(n)}`;
  return [
    def(
      'rename-duplicate',
      'TEST-04',
      (e, d) => {
        const all = allElements(d.root);
        const first = all.findIndex((x) => x !== e && attr(x, 'identifier') === old);
        const own = all.indexOf(e);
        all.forEach((x, at) => {
          if (x.attributes['target'] === old && at >= first && at < own)
            x.attributes['target'] = next;
        });
        e.attributes['identifier'] = next;
        return undefined;
      },
      { params: { value: next }, all: true },
    ),
  ];
}

export const ELEMENT_MESSAGES_EN: Readonly<Record<string, string>> = {
  'fix.HOT-01.move-to-end': 'Move the default hotspot to the end',
  'fix.COORDS-01.close-polygon': 'Close the polygon',
  'fix.RUBRIC-01.unwrap': 'Take the inner instructions apart and keep their content',
  'fix.Q-01.remove-quotes': 'Take the quotation mark out of the text',
  'fix.CAT-04.delete-card': 'Delete the empty card',
  'fix.CAT-04.delete-entry': 'Delete the empty entry',
  'fix.CAT-02.not-default': 'Take "default" off this entry',
  'fix.TEST-08.delete-section': 'Delete the empty section',
  'fix.TEST-08.reason.has-instructions': 'The section has instructions: delete them first.',
  'fix.TEST-08.reason.is-target': 'A jump points at this section.',
  'fix.TEST-08.reason.last-part': 'It is the last section here, and a test part needs one.',
  'fix.TABLE-02.remove-token': 'Take "{token}" off the headers',
  'fix.TABLE-02.remove-duplicate': 'Take the second "{token}" off',
  'fix.BIND-04.delete-response': 'Delete "{identifier}", no question uses it',
  'fix.BIND-04.reason.has-data': 'It has a correct answer, points or a default value.',
  'fix.EXPR-04.index-one': 'Make n 1',
  'fix.EXPR-04.repeats-one': 'Make the number of repeats 1',
  'fix.EXPR-04.figures-least': 'Make the number of figures {value}',
  'fix.EXPR-04.exact': 'Compare exactly (no tolerance)',
  'fix.EXPR-04.first-two': 'Keep the first two values: {value}',
  'fix.EXPR-04.make-positive': 'Make the tolerance {value}',
  'fix.EXPR-04.remove-anchors': 'Take the ^ and $ off',
  'fix.IDREF-01.new-id': 'Give it an identifier of its own',
  'fix.TEST-04.replace-dot': 'Make it "{value}"',
  'fix.TEST-04.rename-duplicate': 'Rename this one to "{value}"',
  'fix.MEDIA-03.use-picture': 'Use a picture instead',
  'fix.TEST-10.use-item-identifier': 'Use the identifier of the question: "{value}"',
  'fix.TEST-10.use-item-identifier_one': 'Use the identifier of the question: "{value}"',
  'fix.TEST-10.use-item-identifier_other':
    'Use the identifier of the question in all {count} references',
};
