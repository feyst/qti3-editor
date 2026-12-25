import { inlineKey } from '@qti3-editor/ui';
import { APP_LANGUAGES, loadLanguage } from '../../i18n';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { PointsTab } from './PointsTab';
import { RulesTab, type Columns } from './RulesTab';
import { TransitionDialog, type Transition } from './TransitionDialogs';
import { TryPanel } from './TryPanel';
import { VariablesTab } from './VariablesTab';
import { s, useScoring } from './useScoring';
import type { ScoringTab } from './state';
import type { Doc } from '../store';
import { useShellState } from '../context';
import { editorT } from '../editorTexts';
import { focusSoon } from '../focus';
import { hasDraws } from '../template/drawsStore';
import { TemplateRulesTab } from '../template/TemplateRulesTab';
import './scoring.css';

const BASE_TABS: ScoringTab[] = ['points', 'variables', 'rules'];

const templateName = (uri: string): string => /([^/]+?)(?:\.xml)?$/.exec(uri.trim())?.[1] ?? uri;

/**
 * The standard template in teacher words (woordenlijst rule 3, W17 follow-up): what it does, not
 * its name. With Show QTI names the bar names the 1EdTech template itself.
 */
export function templateBar(uri: string, showQtiNames: boolean): string {
  const name = templateName(uri);
  if (showQtiNames) return s('bar.template', { name });
  if (name === 'match_correct' || name === 'CC2_match' || name === 'CC2_match_basic')
    return s('bar.templateRight');
  if (name === 'map_response' || name === 'CC2_map_response') return s('bar.templateMap');
  if (name === 'map_response_point') return s('bar.templateMapPoint');
  return s('bar.templateOther');
}

/**
 * The scoring of an item as a view next to Item and QTI (ADR 0034, scoring.md section 1): tabs Points,
 * Variables and Rules, a bar that says who decides the score, and Try scoring on the right.
 */
export function ScoringView({ doc }: { doc: Doc }) {
  const [transition, setTransition] = useState<Transition | null>(null);
  const sc = useScoring(doc);
  const { ui, model } = sc;
  // ---- 6 template ---- a question that varies has a fourth sheet: its template processing
  const TABS: ScoringTab[] = hasDraws(sc.item) ? [...BASE_TABS, 'before'] : BASE_TABS;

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

  const showQtiNames = useShellState((st) => st.showQtiNames);
  const form = model.form;
  const standardForm = form === 'template' || form === 'standard';
  // After "Edit rules myself" the rules may still be the standard ones: the bar then says whose they are.
  const taken =
    (standardForm || form === 'custom') &&
    sc.equivalent &&
    !model.adaptive &&
    (ui.editing || form === 'custom');
  const bar = taken
    ? s('bar.customSame')
    : form === 'template' && model.template
      ? templateBar(model.template, showQtiNames)
      : form === 'standard'
        ? s('bar.standard')
        : form === 'none'
          ? s('bar.none')
          : form === 'external'
            ? s('bar.external')
            : model.adaptive
              ? s('bar.customAdaptive')
              : s('bar.custom');
  const canTake = standardForm && !ui.editing;
  const canBack = form === 'custom' && !sc.equivalent && !model.adaptive;
  const badge = form === 'custom' || ui.editing ? s('tab.custom') : s('tab.standard');

  const onTabKey = (e: KeyboardEvent) => {
    const i = TABS.indexOf(ui.tab);
    const go = (n: number) => {
      const next = TABS[(n + TABS.length) % TABS.length];
      if (next) {
        sc.patch({ tab: next });
        focusSoon(() => document.querySelector<HTMLElement>(`[data-scoring-tab="${next}"]`));
      }
    };
    const key = inlineKey(e);
    if (key === 'ArrowRight') {
      e.preventDefault();
      go(i + 1);
    } else if (key === 'ArrowLeft') {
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
                onClick={() => {
                  setTransition('edit');
                }}
              >
                {s('bar.editRules')}
              </button>
            ) : null}
            {taken ? (
              <button
                type="button"
                className="qe-btn"
                data-control-id="scoringview.rules.backSame"
                onClick={sc.backToStandard}
              >
                {s('bar.backSame')}
              </button>
            ) : null}
            {canBack ? (
              <button
                type="button"
                className="qe-btn"
                data-control-id="scoringview.rules.back"
                onClick={() => {
                  setTransition('back');
                }}
              >
                {s('bar.back')}
              </button>
            ) : null}
            <label className="qe-sc-lang">
              <span>{s('lang.label')}</span>{' '}
              <select
                className="qe-input"
                value={ui.lang}
                onChange={(e) => {
                  const lang = e.target.value;
                  // The sentences of another language than the app's are fetched first.
                  void loadLanguage(lang).then(() => {
                    sc.patch({ lang });
                  });
                }}
              >
                {APP_LANGUAGES.map(({ code, name }) => (
                  <option key={code} value={code} lang={code}>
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
              {tab === 'before' ? editorT('template.rules.tab') : s(`tab.${tab}`)}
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
          {ui.tab === 'before' ? <TemplateRulesTab doc={doc} /> : null}
          {ui.tab === 'rules' ? <RulesTab sc={sc} columns={columns} problemRow={null} /> : null}
        </div>
        <p className="qe-sc-status" data-scoring-status>
          {s('status.line', { form: bar })}
        </p>
      </div>
      <aside className="qe-sc-side" aria-label={s('try.title')}>
        <TryPanel sc={sc} now={now} />
      </aside>
      {transition ? (
        <TransitionDialog
          kind={transition}
          sc={sc}
          onClose={() => {
            setTransition(null);
          }}
        />
      ) : null}
    </div>
  );
}
