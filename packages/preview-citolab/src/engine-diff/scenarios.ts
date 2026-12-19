import { rp } from '@qti3-editor/qti-model';

type Value = rp.Value;
type Declaration = rp.Declaration;

/**
 * The answers one scenario gives, per response identifier. An identifier that is missing is
 * "not answered" (the candidate never touched the interaction).
 */
export interface Scenario {
  readonly name: string;
  readonly responses: Readonly<Record<string, Exclude<Value, null>>>;
}

/** The identifiers an interaction offers, per response identifier (for a wrong answer). */
export type Offered = Readonly<Record<string, readonly string[]>>;

const sameScalars = (a: readonly rp.Scalar[], b: readonly rp.Scalar[]): boolean =>
  a.length === b.length && a.every((x, i) => JSON.stringify(x) === JSON.stringify(b[i]));

function wrongScalar(
  d: Declaration,
  correct: rp.Scalar | undefined,
  offered: readonly string[],
): rp.Scalar {
  switch (d.baseType) {
    case 'integer':
    case 'float':
    case 'duration':
      return typeof correct === 'number' ? correct + 7 : 7;
    case 'boolean':
      return correct !== true;
    case 'point':
      return [0, 0];
    case 'pair':
    case 'directedPair':
      return ['ZZ1', 'ZZ2'];
    case 'identifier': {
      const other = offered.find((o) => o !== correct);
      return other ?? 'ZZZ';
    }
    default:
      return 'zzz wrong answer';
  }
}

function build(d: Declaration, scalars: readonly rp.Scalar[]): Exclude<Value, null> | undefined {
  if (d.baseType === undefined || d.cardinality === 'record') return undefined;
  if (d.cardinality === 'single') {
    const first = scalars[0];
    return first === undefined ? undefined : rp.single(d.baseType, first);
  }
  return rp.container(d.cardinality, d.baseType, scalars) ?? undefined;
}

/**
 * Scenarios for the responses of one item (ADR for the engine comparison: right, wrong, empty and
 * a few edge cases per kind of answer). A scenario that does not apply to any response of the item
 * is left out.
 */
export function scenariosFor(
  declarations: ReadonlyMap<string, Declaration>,
  offered: Offered,
): Scenario[] {
  const responses = [...declarations.values()].filter((d) => d.kind === 'response');
  const out: Scenario[] = [{ name: 'empty', responses: {} }];

  const per = (
    name: string,
    make: (
      d: Declaration,
      correct: readonly rp.Scalar[],
      off: readonly string[],
    ) => readonly rp.Scalar[] | undefined,
  ): void => {
    const picked: Record<string, Exclude<Value, null>> = {};
    for (const d of responses) {
      if (d.baseType === undefined) continue;
      const correct = d.correctResponse === null ? [] : rp.scalars(d.correctResponse);
      const scalars = make(d, correct, offered[d.identifier] ?? []);
      if (!scalars) continue;
      const v = build(d, scalars);
      if (v) picked[d.identifier] = v;
    }
    if (Object.keys(picked).length > 0) out.push({ name, responses: picked });
  };

  per('correct', (_d, c) => (c.length > 0 ? c : undefined));
  per('wrong', (d, c, off) => {
    const w = wrongScalar(d, c[0], off);
    return [w];
  });
  per('first-value-only', (d, c) =>
    d.cardinality !== 'single' && c.length > 1 ? c.slice(0, 1) : undefined,
  );
  per('correct-plus-one', (d, c, off) => {
    if (d.cardinality !== 'multiple' || c.length === 0) return undefined;
    const extra = off.find((o) => !c.includes(o));
    return extra === undefined ? undefined : [...c, extra];
  });
  per('reversed', (_d, c) => {
    if (c.length < 2) return undefined;
    const r = [...c].reverse();
    return sameScalars(r, c) ? undefined : r;
  });
  per('upper-case', (d, c) => {
    if (d.baseType !== 'string' || typeof c[0] !== 'string') return undefined;
    const u = c[0].toUpperCase();
    return u === c[0] ? undefined : [u];
  });
  per('padded', (d, c) => {
    if (d.baseType !== 'string' || typeof c[0] !== 'string') return undefined;
    return [` ${c[0]} `];
  });
  per('zero', (d) =>
    d.cardinality === 'single' && (d.baseType === 'float' || d.baseType === 'integer')
      ? [0]
      : undefined,
  );
  per('negative', (d, c) =>
    d.cardinality === 'single' &&
    (d.baseType === 'float' || d.baseType === 'integer') &&
    typeof c[0] === 'number'
      ? [-Math.abs(c[0]) - 1]
      : undefined,
  );
  return out;
}
