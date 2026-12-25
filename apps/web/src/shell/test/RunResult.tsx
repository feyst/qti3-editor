import { testOutline } from '@qti3-editor/editor';
import { rp, type XmlElement } from '@qti3-editor/qti-model';
import type { ReactNode } from 'react';
import { useShellState } from '../context';
import { modelMessageText, plainValue, type PlainNames } from '../plainParams';
import type { Doc } from '../store';
import { testFiles } from '../preview/testFiles';
import { decisionText, namedText, ruleSentence, valueOf } from './format';
import type { TestDocState, TryAnswers, TryRunState } from './state';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';

/** Built-in outcomes of a test in teacher words (woordenlijst rule 3, W17 follow-up). */
const OUTCOME_NAMES: Readonly<Record<string, TestTextKey>> = {
  SCORE: 'try.name.score',
  MAXSCORE: 'try.name.maximum',
  completionStatus: 'try.name.completion',
};

/**
 * The name of an outcome: SCORE, MAXSCORE, completionStatus and the section scores in teacher
 * words (a section score by the title of its section, H4), their QTI names only with Show QTI
 * names. Other variables are the author's own names.
 */
export function outcomeName(id: string, showQtiNames: boolean, names: PlainNames = {}): ReactNode {
  if (showQtiNames) return <code>{id}</code>;
  const key = OUTCOME_NAMES[id];
  if (key) return tt(key);
  return plainValue('identifier', id, names) ?? <code>{id}</code>;
}

/** The names a message or an outcome needs in this test: sections by their title. */
export function usePlainNames(doc: Doc): PlainNames {
  const titleOf = useTitleOf(doc);
  return { sectionTitle: (id) => titleOf(id).title };
}

/** The items of the first section the candidate meets (for "First section wrong"). */
function firstSectionItems(plan: rp.TestPlan): Set<string> {
  const out = new Set<string>();
  const section = plan.parts[0]?.children.find((c) => c.kind === 'section');
  const visit = (n: rp.PlanNode) => {
    if (n.kind === 'item') out.add(n.identifier);
    n.children.forEach(visit);
  };
  if (section) visit(section);
  return out;
}

/**
 * *Run to the end* (ADR 0046 kaart §9, now in Preview settings): one candidate through the test
 * with a draw number, on the model's own test session (`rp.runTest`, beslispunt 1). The player
 * does not take part: it cannot fill in answers (ADR 0052 aanvulling 2026-12-19).
 */
export function runToTheEnd(
  state: TestDocState,
  packageText: (path: string) => string | null,
  answers: TryAnswers,
): TryRunState {
  const { items, sections, missing } = testFiles(state.doc, state.filePath, packageText);
  const seed = state.trySeed;
  // The first section is known only after selection: a first pass draws the plan.
  const first =
    answers === 'firstWrong'
      ? firstSectionItems(
          rp.runTest(state.doc.root, { items, sections, seed, answer: () => 'skip' }).plan,
        )
      : new Set<string>();
  const run = rp.runTest(state.doc.root, {
    items,
    sections,
    seed,
    answer: (id) => (answers === 'firstWrong' ? (first.has(id) ? 'wrong' : 'right') : answers),
  });
  return { doc: state.doc, seed, answers, run, missing };
}

/** The title of a part, section or question; one in a section file is found in its rows. */
export function useTitleOf(doc: Doc): (id: string) => { kind: string; title: string } {
  const test = useTest(doc);
  const state = test.state;
  return (id: string) => {
    if (!state) return { kind: 'item', title: id };
    const named = testOutline.namedNode(state.doc, id, test.itemTitle);
    if (named.title !== id || id.startsWith('EXIT_')) return named;
    const row = testOutline
      .outlineRows(state.doc, {
        show: 'all',
        collapsed: new Set(),
        itemTitle: test.itemTitle,
        sectionFile: test.sectionFile,
      })
      .find((r) => r.inFile !== null && r.identifier === id);
    return row ? { ...named, title: row.title } : named;
  };
}

/** A question by its title; a further occurrence (`with-replacement`, info§5.129.2) says which. */
export const withOccurrence = (title: string, occurrence: number): string =>
  occurrence > 1 ? tt('preview.occurrence', { title, n: occurrence }) : title;

/** One jump or condition in teacher words: the rule, the values it read and what it did. */
export function useDecisionLine(doc: Doc): (d: rp.Decision) => string {
  const test = useTest(doc);
  const titleOf = useTitleOf(doc);
  const names = usePlainNames(doc);
  const showQtiNames = useShellState((st) => st.showQtiNames);
  /**
   * A value the rule read, by its name in words ("Score of Section A"); the QTI name on request (H4).
   * A value of an item (`b.SCORE`) is named by the item's title: "Score of Hot planet"
   * (walkthrough branch rules, K1).
   */
  const valueName = (id: string): string => {
    if (showQtiNames) return id;
    const dot = id.indexOf('.');
    if (dot > 0) {
      const variable = id.slice(dot + 1);
      return tt('try.itemValue', {
        name: plainValue('identifier', variable, names) ?? variable,
        item: titleOf(id.slice(0, dot)).title,
      });
    }
    return plainValue('identifier', id, names) ?? id;
  };
  return (d) => {
    const state = test.state;
    if (!state) return d.kind;
    const path = testOutline.pathOfIdentifier(state.doc, d.owner);
    const rule = path ? testOutline.rulesOf(state.doc, path)[d.index] : undefined;
    const owner = titleOf(d.owner);
    const skipped = d.skipped.map((s) => withOccurrence(titleOf(s.identifier).title, s.occurrence));
    // A pre-condition that skipped says what it skipped once: "→ skipped A, B" (K2).
    const skippedHere = d.kind !== 'branch-rule' && !d.result && skipped.length > 0;
    const line = tt('try.decision', {
      owner: namedText(
        (owner.kind === 'exit' ? 'section' : owner.kind) as testOutline.OutlineRowKind,
        withOccurrence(owner.title, d.occurrence),
      ),
      sentence: rule ? ruleSentence(state.doc, rule, test.itemTitle) : d.kind,
      values:
        Object.entries(d.values)
          .map(([k, v]) => `${valueName(k)} = ${valueOf(v)}`)
          .join(', ') || tt('try.empty'),
      result: skippedHere
        ? tt('try.skippedItems', { items: skipped.join(', ') })
        : decisionText(d.kind, d),
    });
    return skipped.length && !skippedHere
      ? tt('try.decisionSkips', { line, items: skipped.join(', ') })
      : line;
  };
}

/** The sentence of the rule that skipped a question, for the end of the preview (K3). */
export function useRuleSentence(doc: Doc): (owner: string, index: number) => string | null {
  const test = useTest(doc);
  return (owner, index) => {
    const state = test.state;
    if (!state) return null;
    const path = testOutline.pathOfIdentifier(state.doc, owner);
    const rule = path ? testOutline.rulesOf(state.doc, path)[index] : undefined;
    return rule ? ruleSentence(state.doc, rule, test.itemTitle) : null;
  };
}

const COMPLETION = ['completed', 'incomplete', 'not_attempted', 'unknown'] as const;

/**
 * `completionStatus` in teacher words: what it means, and why it is unknown when nothing sets it
 * (the built-in outcome `completionStatus`; walkthrough Try the test, K3).
 */
function CompletionValue({ value }: { value: string }) {
  const known = COMPLETION.find((c) => c === value);
  return <>{known ? tt(`try.completion.${known}`) : value}</>;
}

/** A number with a long tail (66.66666666666667) shows with two decimals; the value itself is untouched. */
export function shortNumber(text: string): string {
  return /^-?\d+\.\d{4,}$/.test(text) ? String(Math.round(Number(text) * 100) / 100) : text;
}

/**
 * The titles of the test feedback per outcome and value: a value of FEEDBACK that shows a
 * `qti-test-feedback` (info§5.157) is named by that block's title (walkthrough shared text, K11).
 */
function feedbackTitles(test: XmlElement | undefined): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (el: XmlElement) => {
    for (const c of el.children) {
      if (c.kind !== 'element') continue;
      if (c.name === 'qti-test-feedback') {
        const outcome = c.attributes['outcome-identifier'];
        const value = c.attributes['identifier'];
        const title = c.attributes['title'];
        if (outcome && value && title) out.set(`${outcome}\u0000${value}`, title);
      }
      walk(c);
    }
  };
  if (test) walk(test);
  return out;
}

/** The outcomes of a run: one column, or *This editor* and the Citolab player side by side. */
export function OutcomesTable({
  editor,
  player,
  names,
  test,
}: {
  editor: Readonly<Record<string, rp.Value>>;
  player?: Readonly<Record<string, string | string[] | null>> | undefined;
  /** Section titles for the section scores (`usePlainNames`). */
  names?: PlainNames | undefined;
  /** The test, for the titles of its feedback. */
  test?: XmlElement | undefined;
}) {
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const titles = feedbackTitles(test);
  /** A value list with each feedback value by its title; with Show QTI names the value follows. */
  const named = (id: string, text: string): string =>
    titles.size === 0 || text === ''
      ? text
      : text
          .split(', ')
          .map((v) => {
            const title = titles.get(`${id}\u0000${v}`);
            return title === undefined ? v : showQtiNames ? `${title} (${v})` : title;
          })
          .join(', ');
  const lexical = (v: string | string[] | null | undefined) =>
    v === null || v === undefined ? '' : Array.isArray(v) ? v.join(', ') : v;
  // Completion unknown is explained under the table, not in its cell, so the columns keep their
  // width (walkthrough time per section, K1).
  const completionUnknown =
    'completionStatus' in editor && valueOf(editor['completionStatus'] ?? null) === 'unknown';
  return (
    <>
      <table className="qe-to-table" data-try-outcomes>
        <thead>
          <tr>
            <th scope="col">{tt('try.outcome')}</th>
            <th scope="col">{player ? tt('preview.col.editor') : tt('try.value')}</th>
            {player ? <th scope="col">{tt('preview.col.player')}</th> : null}
          </tr>
        </thead>
        <tbody>
          {Object.entries(editor).map(([id, v]) => {
            const mine = valueOf(v);
            // A value the player does not keep at all (no such test variable there) is not compared.
            const kept = player ? id in player : false;
            const theirs = player && kept ? lexical(player[id]) : '';
            // Numbers are compared as numbers: the player writes 3 where the engine writes 3.0.
            // No value in the editor and none in the player is the same, however each writes it.
            const same =
              !player ||
              !kept ||
              mine === theirs ||
              (v === null && theirs === '') ||
              (mine !== '' && theirs !== '' && Number(mine) === Number(theirs));
            return (
              <tr key={id} data-outcome={id} data-differs={same ? undefined : ''}>
                <th scope="row">{outcomeName(id, showQtiNames, names)}</th>
                <td>
                  {id === 'completionStatus' ? (
                    <CompletionValue value={mine} />
                  ) : (
                    shortNumber(named(id, mine))
                  )}
                </td>
                {player ? (
                  <td>
                    {kept ? shortNumber(named(id, theirs)) : '—'}
                    {same ? null : <span className="qe-to-src"> · {tt('preview.differ')}</span>}
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      {completionUnknown ? (
        <p className="qe-to-src" data-completion-why>
          {tt('try.completion.unknownWhy')}
        </p>
      ) : null}
    </>
  );
}

/** What *Run to the end* found: notes, outcomes, the questions and the route. */
export function RunResult({ doc, tried }: { doc: Doc; tried: TryRunState }) {
  const titleOf = useTitleOf(doc);
  const names = usePlainNames(doc);
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const line = useDecisionLine(doc);
  return (
    <>
      {tried.missing.length || tried.run.plan.messages.length ? (
        <section className="qe-to-run-part">
          <h3>{tt('try.messages')}</h3>
          <ul className="qe-to-list" data-try-messages>
            {tried.missing.length ? (
              <li>{tt('try.noItems', { names: tried.missing.join(', ') })}</li>
            ) : null}
            {tried.run.plan.messages.map((m, i) => (
              <li key={i}>
                {m.code === 'rp.adaptive-selection-unsupported' ? (
                  <strong>{tt('try.notSimulated')}: </strong>
                ) : null}
                {modelMessageText(m, showQtiNames, names)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="qe-to-run-part">
        <h3>{tt('try.selection', { seed: tried.seed })}</h3>
        <ol className="qe-to-list" data-try-items>
          {tried.run.items.map((item) => {
            const by = item.skippedBy ? titleOf(item.skippedBy.owner).title : '';
            return (
              <li
                key={`${item.identifier}-${String(item.occurrence)}`}
                data-try-item={item.identifier}
              >
                {titleOf(item.identifier).title}{' '}
                <span className="qe-to-src">
                  ·{' '}
                  {tt(
                    // "Nothing answered": the question was shown, not answered (doorloop 4.6).
                    item.status === 'presented' && tried.answers === 'blank'
                      ? 'try.status.blank'
                      : `try.status.${item.status}`,
                  )}
                  {by ? ` (${tt('try.skippedBy', { title: by })})` : ''}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="qe-to-run-part">
        <h3>{tt('try.route')}</h3>
        {tried.run.decisions.length === 0 ? (
          <p className="qe-to-note">{tt('try.routeNone')}</p>
        ) : (
          <ol className="qe-to-list" data-try-route>
            {tried.run.decisions.map((d, i) => (
              <li key={i} data-try-decision={d.owner}>
                {line(d)}
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}
