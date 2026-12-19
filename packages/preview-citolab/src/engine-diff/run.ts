import { readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseItem, rp, type XmlElement } from '@qti3-editor/qti-model';
import { mountPreviewItem, type PlayerResult } from '../index';
import { scenariosFor, type Offered, type Scenario } from './scenarios';

/** One observed difference between our engine and the player. */
export interface Difference {
  readonly item: string;
  readonly scenario: string;
  readonly outcome: string;
  readonly ours: string;
  readonly theirs: string;
}

export interface ItemRun {
  readonly item: string;
  /** Why the item was not compared at all. */
  readonly skipped?: string;
  readonly scenarios: number;
  readonly differences: readonly Difference[];
}

const RP_TEMPLATES = resolve(process.cwd(), '../../spec/rptemplates');

export const resolveTemplate = (uri: string): string =>
  readFileSync(join(RP_TEMPLATES, `${basename(uri).replace(/\.xml$/, '')}.xml`), 'utf8');

const children = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

function walk(el: XmlElement, fn: (e: XmlElement) => void): void {
  fn(el);
  for (const c of children(el)) walk(c, fn);
}

/** The identifiers each interaction offers (choices, hottext, gaps, ...), per response identifier. */
export function offeredIdentifiers(root: XmlElement): Offered {
  const out: Record<string, string[]> = {};
  walk(root, (e) => {
    const id = e.attributes['response-identifier'];
    if (id === undefined || !e.name.endsWith('-interaction')) return;
    const ids = (out[id] ??= []);
    walk(e, (d) => {
      const i = d.attributes['identifier'];
      if (i !== undefined && !ids.includes(i)) ids.push(i);
    });
  });
  return out;
}

/** A value the way an interaction of the player reports it: a string, or a list for a container. */
function wire(v: Exclude<rp.Value, null>): string | string[] {
  if (v.cardinality === 'single') return rp.formatScalar(v.baseType, v.value);
  if (v.cardinality === 'record') return [];
  return v.value.map((s) => rp.formatScalar(v.baseType, s));
}

const FLOAT = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/** Lexical forms made comparable: numbers by value, lists by their members. */
function normalise(decl: rp.Declaration, v: string | string[] | null | undefined): string {
  if (v === null || v === undefined) return 'NULL';
  const list = Array.isArray(v) ? v : [v];
  if (list.length === 0 || (list.length === 1 && list[0] === '' && decl.baseType !== 'string'))
    return 'NULL';
  const one = (s: string): string => {
    const t = s.trim();
    if ((decl.baseType === 'float' || decl.baseType === 'integer') && FLOAT.test(t)) {
      const n = Number(t);
      return Number.isInteger(n) ? String(n) : String(Number(n.toPrecision(12)));
    }
    return decl.baseType === 'string' ? s : t;
  };
  const mapped = list.map(one);
  if (decl.cardinality === 'multiple') mapped.sort();
  return decl.cardinality === 'single' ? (mapped[0] ?? 'NULL') : `[${mapped.join(', ')}]`;
}

function oursNormalised(decl: rp.Declaration, v: rp.Value | undefined): string {
  if (v === null || v === undefined) return 'NULL';
  if (v.cardinality === 'record') return 'RECORD';
  const list = v.cardinality === 'single' ? [v.value] : v.value;
  return normalise(
    decl,
    v.cardinality === 'single'
      ? rp.formatScalar(v.baseType, list[0] as rp.Scalar)
      : list.map((s) => rp.formatScalar(v.baseType, s)),
  );
}

async function theirs(xml: string, scenario: Scenario): Promise<PlayerResult> {
  const host = document.createElement('div');
  document.body.append(host);
  try {
    const player = await mountPreviewItem(host, xml);
    // An end-attempt response that is true in the scenario is a press of that button: the attempt
    // ends through it (info§5.45). Setting the response and ending the attempt another way would
    // make it false again in a player that follows the spec (10.0 does).
    let pressed: string | undefined;
    for (const [identifier, value] of Object.entries(scenario.responses)) {
      const button = Array.from(host.querySelectorAll('qti-end-attempt-interaction')).some(
        (el) => el.getAttribute('response-identifier') === identifier,
      );
      if (button) {
        if (wire(value) === 'true') pressed = identifier;
        continue;
      }
      const target =
        host.querySelector(`[response-identifier="${identifier}"]`) ??
        host.querySelector('qti-assessment-item');
      target?.dispatchEvent(
        new CustomEvent('qti-interaction-response', {
          bubbles: true,
          composed: true,
          detail: { responseIdentifier: identifier, response: wire(value) },
        }),
      );
    }
    return player.endAttempt(pressed === undefined ? {} : { pressed });
  } finally {
    host.remove();
  }
}

/** Outcomes whose value the player sets itself, without a rule of the item (issue 6 of the notes). */
const BUILT_IN = new Set(['completionStatus', 'numAttempts', 'duration']);

export async function compareItem(id: string, xml: string): Promise<ItemRun> {
  let root: XmlElement;
  try {
    root = parseItem(xml).root;
  } catch (e) {
    return { item: id, skipped: `not parsed: ${String(e)}`, scenarios: 0, differences: [] };
  }
  if (/<qti-template-processing[\s>]/.test(xml))
    return { item: id, skipped: 'template processing draws values', scenarios: 0, differences: [] };
  if (/<qti-random/.test(xml))
    return { item: id, skipped: 'draws random values', scenarios: 0, differences: [] };
  const declarations = rp.readDeclarations(root, []);
  const scenarios = scenariosFor(declarations, offeredIdentifiers(root));
  const differences: Difference[] = [];
  for (const scenario of scenarios) {
    let ours: Record<string, rp.Value>;
    try {
      ours = rp.createItemSession(root, { resolveTemplate }).submit(scenario.responses).outcomes;
    } catch (e) {
      differences.push({
        item: id,
        scenario: scenario.name,
        outcome: '*',
        ours: `engine threw: ${String(e)}`,
        theirs: '',
      });
      continue;
    }
    let player: PlayerResult;
    try {
      player = await theirs(xml, scenario);
    } catch (e) {
      return {
        item: id,
        skipped: `player did not mount: ${String(e)}`,
        scenarios: 0,
        differences: [],
      };
    }
    if (!player.ok) {
      differences.push({
        item: id,
        scenario: scenario.name,
        outcome: '*',
        ours: 'ran',
        theirs: `player threw: ${player.error ?? ''}`,
      });
      continue;
    }
    for (const decl of declarations.values()) {
      if (decl.kind !== 'outcome' || BUILT_IN.has(decl.identifier)) continue;
      const a = oursNormalised(decl, ours[decl.identifier]);
      const b = normalise(decl, player.outcomes[decl.identifier]);
      if (a !== b)
        differences.push({
          item: id,
          scenario: scenario.name,
          outcome: decl.identifier,
          ours: a,
          theirs: b,
        });
    }
  }
  return { item: id, scenarios: scenarios.length, differences };
}
