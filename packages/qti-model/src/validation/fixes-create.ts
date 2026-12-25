import { normalMaximumOf } from '../rp/maximum';
/**
 * More fixes (group 3: things the document is missing and that follow from what is there).
 *
 * Rules: BIND-01 (declare the response), BIND-02 (`wrong-base-type`, `wrong-cardinality`: the
 * declaration gets the type the question needs, one button per type that fits), ADAPT-01 (the item
 * completes after the first answer), AUTH-06 (a number that is printed starts at 0).
 */
import type { XmlDocument, XmlElement, XmlNode } from '../xml/nodes';
import { QTI_ASI_NAMESPACE } from '../namespaces';
import { attr, isQ, qDescendants } from './context';
import { def, elements, type FixDef, type Maker } from './fix-kit';
import { INTERACTION_BINDINGS } from './generated/rules';

const variantOf = (messageKey: string): string => messageKey.split('.').pop() ?? '';

/** A QTI element in the namespace and with the prefix of the file. */
function qel(
  doc: XmlDocument,
  name: string,
  attributes: Record<string, string> = {},
  children: XmlNode[] = [],
): XmlElement {
  return {
    kind: 'element',
    name,
    prefix: doc.root.prefix,
    ns: QTI_ASI_NAMESPACE,
    namespaces: {},
    attributes,
    children,
  };
}

const text = (value: string): XmlNode => ({ kind: 'text', value });

/** The response declaration `identifier` of an item. */
function declarationOf(doc: XmlDocument, identifier: string | undefined): XmlElement | undefined {
  return qDescendants(doc.root, 'qti-response-declaration').find(
    (d) => attr(d, 'identifier') === identifier,
  );
}

/** Where a new response declaration goes: after the last context or response declaration. */
function declarationIndex(root: XmlElement): number {
  let at = 0;
  root.children.forEach((c, i) => {
    if (c.kind === 'element' && isQ(c, 'qti-context-declaration', 'qti-response-declaration'))
      at = i + 1;
  });
  return at;
}

/** The cardinality a question of this kind with these limits wants first. */
function preferredCardinality(el: XmlElement, allowed: readonly string[]): string | undefined {
  const max = Number(attr(el, 'max-choices') ?? attr(el, 'max-associations'));
  if (allowed.includes('multiple') && Number.isFinite(max) && (max > 1 || max === 0))
    return 'multiple';
  return allowed[0];
}

/** The outcome names whose type the specification fixes (info§4.5). */
const FIXED_OUTCOMES: Readonly<Record<string, string>> = {
  SCORE: 'float',
  MAXSCORE: 'float',
  PASSED: 'boolean',
};

export const CREATE_MAKERS: Readonly<Record<string, Maker>> = {
  'DECL-03': (el, _doc, problem) => {
    const identifier = attr(el, 'identifier') ?? '';
    const baseType = FIXED_OUTCOMES[identifier];
    if (variantOf(problem.messageKey) !== 'undeclared' || !baseType) return [];
    return [
      def(
        'declare-outcome',
        'DECL-03',
        (_e, doc) => {
          // What SCORE says its maximum is, is what MAXSCORE holds (info§4.5.7).
          const maximum = identifier === 'MAXSCORE' ? normalMaximumOf(doc.root) : null;
          const value =
            maximum === null
              ? []
              : [
                  qel(doc, 'qti-default-value', {}, [
                    qel(doc, 'qti-value', {}, [{ kind: 'text', value: String(maximum) }]),
                  ]),
                ];
          let at = 0;
          doc.root.children.forEach((c, i) => {
            if (c.kind === 'element' && /^qti-(context|response|outcome)-declaration$/.test(c.name))
              at = i + 1;
          });
          doc.root.children.splice(
            at,
            0,
            qel(
              doc,
              'qti-outcome-declaration',
              { identifier, cardinality: 'single', 'base-type': baseType },
              value,
            ),
          );
          return undefined;
        },
        { params: { identifier } },
      ),
    ];
  },
  'BIND-01': (el) => {
    const binding = INTERACTION_BINDINGS[el.name];
    const identifier = attr(el, 'response-identifier');
    const cardinality = binding ? preferredCardinality(el, binding.cardinality) : undefined;
    const baseType = binding?.baseType[0];
    if (!identifier || !cardinality || !baseType) return [];
    return [
      def(
        'declare-response',
        'BIND-01',
        (_e, doc) => {
          if (declarationOf(doc, identifier)) return { code: 'fix.gone' };
          const attributes: Record<string, string> = { identifier, cardinality };
          if (cardinality !== 'record') attributes['base-type'] = baseType;
          doc.root.children.splice(
            declarationIndex(doc.root),
            0,
            qel(doc, 'qti-response-declaration', attributes),
          );
          return undefined;
        },
        { params: { identifier, cardinality, baseType } },
      ),
    ];
  },
  'BIND-02': (el, doc, problem) => {
    const binding = INTERACTION_BINDINGS[el.name];
    const decl = declarationOf(doc, attr(el, 'response-identifier'));
    const variant = variantOf(problem.messageKey);
    if (!binding || !decl) return [];
    const options =
      variant === 'wrong-cardinality'
        ? binding.cardinality.map((v) => ['cardinality', v] as const)
        : variant === 'wrong-base-type'
          ? binding.baseType.map((v) => ['base-type', v] as const)
          : [];
    return options.map(([name, value]) =>
      def(
        `make-${name === 'cardinality' ? 'cardinality' : 'type'}-${value}`,
        'BIND-02',
        (_e, d) => {
          const target = declarationOf(d, attr(el, 'response-identifier'));
          if (!target) return { code: 'fix.gone' };
          target.attributes[name] = value;
          return undefined;
        },
        { params: { identifier: attr(decl, 'identifier') ?? '', value } },
      ),
    );
  },
  'ADAPT-01': (el): FixDef[] => {
    const rp = elements(el).find((c) => isQ(c, 'qti-response-processing'));
    // With a template the rules of the template decide; adding a rule would make it "template and
    // rules" (RPT-02). Without response processing there is nothing to add to.
    if (!rp || attr(rp, 'template') !== undefined) return [];
    return [
      def('complete-after-first-answer', 'ADAPT-01', (e, d) => {
        const target = elements(e).find((c) => isQ(c, 'qti-response-processing'));
        if (!target) return { code: 'fix.gone' };
        const declared = qDescendants(d.root, 'qti-outcome-declaration').some(
          (x) => attr(x, 'identifier') === 'completionStatus',
        );
        if (!declared) {
          const at = d.root.children.findIndex(
            (c) =>
              c.kind === 'element' &&
              isQ(
                c,
                'qti-template-declaration',
                'qti-template-processing',
                'qti-assessment-stimulus-ref',
                'qti-companion-materials-info',
                'qti-stylesheet',
                'qti-item-body',
              ),
          );
          const lastOutcome = d.root.children.reduce(
            (n, c, i) => (c.kind === 'element' && isQ(c, 'qti-outcome-declaration') ? i + 1 : n),
            -1,
          );
          d.root.children.splice(
            lastOutcome >= 0 ? lastOutcome : at >= 0 ? at : d.root.children.length,
            0,
            qel(d, 'qti-outcome-declaration', {
              identifier: 'completionStatus',
              cardinality: 'single',
              'base-type': 'identifier',
            }),
          );
        }
        target.children.push(
          qel(d, 'qti-set-outcome-value', { identifier: 'completionStatus' }, [
            qel(d, 'qti-base-value', { 'base-type': 'identifier' }, [text('completed')]),
          ]),
        );
        return undefined;
      }),
    ];
  },
  'AUTH-06': (_el, doc, problem) => {
    const identifier = String(problem.params['identifier']);
    const decl = qDescendants(doc.root, 'qti-outcome-declaration').find(
      (d) => attr(d, 'identifier') === identifier,
    );
    if (
      !decl ||
      attr(decl, 'cardinality') !== 'single' ||
      !['integer', 'float'].includes(attr(decl, 'base-type') ?? '')
    )
      return [];
    return [
      def(
        'start-at-zero',
        'AUTH-06',
        (_e, d) => {
          const target = qDescendants(d.root, 'qti-outcome-declaration').find(
            (x) => attr(x, 'identifier') === identifier,
          );
          if (!target) return { code: 'fix.gone' };
          target.children.unshift(
            qel(d, 'qti-default-value', {}, [qel(d, 'qti-value', {}, [text('0')])]),
          );
          return undefined;
        },
        { params: { identifier } },
      ),
    ];
  },
};

export const CREATE_MESSAGES_EN: Readonly<Record<string, string>> = {
  'fix.DECL-03.declare-outcome': 'Add the result "{identifier}"',
  'fix.BIND-01.declare-response': 'Set up where the answer to "{identifier}" is kept',
  'fix.ADAPT-01.complete-after-first-answer': 'Complete the item after the first answer',
  'fix.AUTH-06.start-at-zero': 'Let "{identifier}" start at 0',
};

/** The BIND-02 buttons: one per cardinality or type that fits a question (from the bindings). */
function bindingLabels(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const b of Object.values(INTERACTION_BINDINGS)) {
    for (const c of b.cardinality)
      out[`fix.BIND-02.make-cardinality-${c}`] = `Make "{identifier}" ${c}`;
    for (const t of b.baseType)
      out[`fix.BIND-02.make-type-${t}`] = `Make the type of "{identifier}" ${t}`;
  }
  return out;
}

export const BIND_02_LABELS: Readonly<Record<string, string>> = bindingLabels();
