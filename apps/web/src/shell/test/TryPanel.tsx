import { testOutline, withComputedMaximum } from '@qti3-editor/editor';
import { parseDocument, rp, type XmlElement } from '@qti3-editor/qti-model';
import { PropertySection } from '@qti3-editor/ui';
import { useId, type ReactNode } from 'react';
import { useShellState } from '../context';
import type { Doc } from '../store';
import { decisionText, kindText, ruleSentence, valueOf } from './format';
import type { TryAnswers } from './state';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';

/** Built-in outcomes of a test in teacher words (woordenlijst rule 3, W17 follow-up). */
const OUTCOME_NAMES: Readonly<Record<string, TestTextKey>> = {
  SCORE: 'try.name.score',
  MAXSCORE: 'try.name.maximum',
  completionStatus: 'try.name.completion',
};

/**
 * The name of an outcome in Try the test: SCORE, MAXSCORE and completionStatus in teacher words,
 * their QTI names only with Show QTI names. Other variables are the author's own names.
 */
function outcomeName(id: string, showQtiNames: boolean): ReactNode {
  const key = OUTCOME_NAMES[id];
  return key && !showQtiNames ? tt(key) : <code>{id}</code>;
}

const ANSWERS: readonly TryAnswers[] = ['right', 'wrong', 'firstWrong', 'blank'];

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
 * *Try the test* (ADR 0046, kaart.md §9): one candidate through the test with a seed, on the
 * model's own test session (`rp.runTest`, beslispunt 1: no simulation of our own). It shows the
 * outcomes, which questions were chosen and the route: every jump and condition with the values it
 * read and what it skipped. An adaptive section is not simulated (ADR 0015).
 */
export function TryPanel({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const ids = useId();
  const showQtiNames = useShellState((st) => st.showQtiNames);
  const state = test.state;
  if (!state) return null;
  const tried = state.tryRun;
  const stale = tried !== null && tried.doc !== state.doc;

  const start = () => {
    const items: Record<string, XmlElement> = {};
    const sections: Record<string, XmlElement> = {};
    const missing: string[] = [];
    for (const row of testOutline.outlineRows(state.doc, { show: 'all', collapsed: new Set() })) {
      if (!row.href) continue;
      const text = test.controller.packageText(testOutline.resolveHref(state.filePath, row.href));
      try {
        if (text === null) throw new Error('missing');
        const root = parseDocument(text).root;
        if (row.kind !== 'sectionRef') {
          items[row.href] = withComputedMaximum(root);
          continue;
        }
        sections[row.href] = root;
        // The questions of a section file: their hrefs are relative to that file (info§7.5).
        const sectionFile = testOutline.resolveHref(state.filePath, row.href);
        const inner = testOutline.outlineRows(
          { ...state.doc, root },
          { show: 'all', collapsed: new Set() },
        );
        for (const r of inner) {
          if (r.kind !== 'itemRef' || !r.href) continue;
          const t = test.controller.packageText(testOutline.resolveHref(sectionFile, r.href));
          if (t === null) missing.push(r.href);
          else items[r.href] = withComputedMaximum(parseDocument(t).root);
        }
      } catch {
        missing.push(row.href);
      }
    }
    const seed = state.trySeed;
    const answers = state.tryAnswers;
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
    test.patch({ tryRun: { doc: state.doc, seed, answers, run, missing } });
    const answered = run.items.filter((i) => i.attempted).length;
    const jumps = run.decisions.filter((d) => d.result && d.kind === 'branch-rule').length;
    test.controller.announce(
      tt('try.ran', {
        count: answered,
        route: jumps ? tt('rule.lastTry', { result: tt('rule.result.jumped') }) : '',
      }),
    );
  };

  const run = tried?.run;
  /** The title of a part, section or question; one in a section file is found in its rows. */
  const titleOf = (id: string) => {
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

  return (
    <div className="qe-to-try" data-test-try>
      <PropertySection title={tt('side.try')}>
        <div className="qe-to-try-form">
          <label className="qe-field">
            <span className="qe-field-label">{tt('try.seed')}</span>
            <input
              type="number"
              min={0}
              className="qe-input qe-to-value"
              value={state.trySeed}
              data-control-id="try.seed"
              aria-describedby={`${ids}-seed`}
              onChange={(e) => {
                const n = Number(e.target.value);
                if (Number.isInteger(n) && n >= 0) test.patch({ trySeed: n });
              }}
            />
          </label>
          <span className="qe-prop-hint" id={`${ids}-seed`}>
            {tt('try.seedHint')}
          </span>
          <label className="qe-field">
            <span className="qe-field-label">{tt('try.answers')}</span>
            <select
              className="qe-input"
              value={state.tryAnswers}
              data-control-id="try.answers"
              onChange={(e) => {
                test.patch({ tryAnswers: e.target.value as TryAnswers });
              }}
            >
              {ANSWERS.map((a) => (
                <option key={a} value={a}>
                  {tt(`try.answers.${a}` as TestTextKey)}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="qe-btn" onClick={start} data-try-run>
            {tried ? tt('try.again') : tt('try.run')}
          </button>
        </div>
        {run ? null : <p className="qe-to-note">{tt('try.none')}</p>}
      </PropertySection>

      {tried ? (
        <>
          {stale ? <p className="qe-to-warn">{tt('try.stale')}</p> : null}
          {tried.missing.length || tried.run.plan.messages.length ? (
            <PropertySection title={tt('try.messages')}>
              <ul className="qe-to-list" data-try-messages>
                {tried.missing.length ? (
                  <li>{tt('try.noItems', { names: tried.missing.join(', ') })}</li>
                ) : null}
                {tried.run.plan.messages.map((m, i) => (
                  <li key={i}>
                    {m.code === 'rp.adaptive-selection-unsupported' ? (
                      <strong>{tt('try.notSimulated')}: </strong>
                    ) : null}
                    {rp.formatModelMessage(m, rp.testSessionMessagesEn)}
                  </li>
                ))}
              </ul>
            </PropertySection>
          ) : null}

          <PropertySection title={tt('try.outcomes')}>
            <table className="qe-to-table" data-try-outcomes>
              <thead>
                <tr>
                  <th scope="col">{tt('try.outcome')}</th>
                  <th scope="col">{tt('try.value')}</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(tried.run.outcomes).map(([id, v]) => (
                  <tr key={id}>
                    <th scope="row">{outcomeName(id, showQtiNames)}</th>
                    <td>{valueOf(v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </PropertySection>

          <PropertySection title={tt('try.selection', { seed: tried.seed })}>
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
          </PropertySection>

          <PropertySection title={tt('try.route')}>
            {tried.run.decisions.length === 0 ? (
              <p className="qe-to-note">{tt('try.routeNone')}</p>
            ) : (
              <ol className="qe-to-list" data-try-route>
                {tried.run.decisions.map((d, i) => {
                  const path = testOutline.pathOfIdentifier(tried.doc, d.owner);
                  const rule = path ? testOutline.rulesOf(tried.doc, path)[d.index] : undefined;
                  const owner = titleOf(d.owner);
                  const line = tt('try.decision', {
                    owner: `${kindText(owner.kind === 'exit' ? 'section' : owner.kind)} ${owner.title}`,
                    sentence: rule ? ruleSentence(tried.doc, rule, test.itemTitle) : d.kind,
                    values:
                      Object.entries(d.values)
                        .map(([k, v]) => `${k} = ${valueOf(v)}`)
                        .join(', ') || tt('try.empty'),
                    result: decisionText(d.kind, d),
                  });
                  const skipped = d.skipped.map((s) => titleOf(s.identifier).title);
                  return (
                    <li key={i} data-try-decision={d.owner}>
                      {skipped.length
                        ? tt('try.decisionSkips', { line, items: skipped.join(', ') })
                        : line}
                    </li>
                  );
                })}
              </ol>
            )}
          </PropertySection>
        </>
      ) : null}
    </div>
  );
}
