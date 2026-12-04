import { useMemo, type KeyboardEvent } from 'react';
import { PointsTab } from './PointsTab';
import { RulesTab, type Columns } from './RulesTab';
import { TryPanel } from './TryPanel';
import { VariablesTab } from './VariablesTab';
import { s, useScoring } from './useScoring';
import type { ScoringTab } from './state';
import type { Doc } from '../store';
import './scoring.css';

const LANGS = [
  ['en', 'English'],
  ['nl', 'Nederlands'],
] as const;
const TABS: ScoringTab[] = ['points', 'variables', 'rules'];

const templateName = (uri: string): string => /([^/]+?)(?:\.xml)?$/.exec(uri.trim())?.[1] ?? uri;

/**
 * The scoring of an item as a view next to Item and QTI (ADR 0034, scoring.md section 1): tabs Points,
 * Variables and Rules, a bar that says who decides the score, and Try scoring on the right.
 */
export function ScoringView({ doc }: { doc: Doc }) {
  const sc = useScoring(doc);
  const { ui, model } = sc;

  const now = useMemo(
    () => sc.run(ui.answers),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sc.item, sc.rules, ui.answers, sc.editable],
  );
  const columns = useMemo<Columns[]>(
    () => [
      { name: s('try.now'), run: now },
      ...ui.students.map((st) => ({ name: st.name, run: sc.run(st.answers) })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [now, ui.students, sc.item, sc.rules, sc.editable],
  );

  const form = model.form;
  const bar =
    form === 'template' && model.template
      ? s('bar.template', { name: templateName(model.template) })
      : form === 'standard'
        ? s('bar.standard')
        : form === 'none'
          ? s('bar.none')
          : form === 'external'
            ? s('bar.external')
            : model.adaptive
              ? s('bar.customAdaptive')
              : s('bar.custom');
  const canTake = (form === 'template' || form === 'standard') && !ui.editing;
  const badge = form === 'custom' || ui.editing ? s('tab.custom') : s('tab.standard');

  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.indexOf(ui.tab);
    const go = (n: number) => {
      const next = TABS[(n + TABS.length) % TABS.length];
      if (next) {
        sc.patch({ tab: next });
        window.requestAnimationFrame(() =>
          document.querySelector<HTMLElement>(`[data-scoring-tab="${next}"]`)?.focus(),
        );
      }
    };
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(i + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(i - 1);
    }
  };

  return (
    <div
      className="qe-scoring"
      data-scoring-view
      onKeyDown={(e) => {
        if (e.ctrlKey && (e.key === 'PageDown' || e.key === 'PageUp')) {
          e.preventDefault();
          const i = TABS.indexOf(ui.tab);
          const next = TABS[(i + (e.key === 'PageDown' ? 1 : TABS.length - 1)) % TABS.length];
          if (next) sc.patch({ tab: next });
        }
      }}
    >
      <div className="qe-sc-main">
        <div className="qe-sc-layerbar" data-scoring-layerbar>
          <p className="qe-sc-layertext">{bar}</p>
          <div className="qe-sc-layerbuttons">
            {canTake ? (
              <button
                type="button"
                className="qe-btn"
                data-scoring-edit-rules
                data-control-id="scoringview.rules.edit"
                onClick={sc.startEditing}
              >
                {s('bar.editRules')}
              </button>
            ) : null}
            <label className="qe-sc-lang">
              <span>{s('lang.label')}</span>{' '}
              <select
                className="qe-input"
                value={ui.lang}
                onChange={(e) => {
                  sc.patch({ lang: e.target.value === 'nl' ? 'nl' : 'en' });
                }}
              >
                {LANGS.map(([code, name]) => (
                  <option key={code} value={code}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div
          role="tablist"
          aria-label={s('tabs.label')}
          className="qe-sc-tabs"
          onKeyDown={onTabKey}
        >
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              id={`qe-sc-tab-${tab}`}
              data-scoring-tab={tab}
              aria-selected={ui.tab === tab}
              aria-controls={`qe-sc-panel-${tab}`}
              tabIndex={ui.tab === tab ? 0 : -1}
              className="qe-sc-tab"
              onClick={() => {
                sc.patch({ tab });
              }}
            >
              {s(`tab.${tab}`)}
              {tab === 'rules' ? <span className="qe-sc-badge">{badge}</span> : null}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id={`qe-sc-panel-${ui.tab}`}
          aria-labelledby={`qe-sc-tab-${ui.tab}`}
          className="qe-sc-panel"
        >
          {ui.tab === 'points' ? <PointsTab sc={sc} /> : null}
          {ui.tab === 'variables' ? <VariablesTab sc={sc} /> : null}
          {ui.tab === 'rules' ? <RulesTab sc={sc} columns={columns} problemRow={null} /> : null}
        </div>
        <p className="qe-sc-status" data-scoring-status>
          {s('status.line', { form: bar })}
        </p>
      </div>
      <aside className="qe-sc-side" aria-label={s('try.title')}>
        <TryPanel sc={sc} now={now} />
      </aside>
    </div>
  );
}
