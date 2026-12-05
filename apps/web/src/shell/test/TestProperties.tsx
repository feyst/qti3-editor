import { testOutline } from '@qti3-editor/editor';
import { getAttribute } from '@qti3-editor/qti-model';
import { PropertyRow, PropertySection, type FieldA11y } from '@qti3-editor/ui';
import { useState, type ReactNode } from 'react';
import { useShellState } from '../context';
import { focusSoon } from '../focus';
import type { Doc } from '../store';
import {
  decisionOf,
  decisionText,
  kindText,
  minutes,
  ruleFormula,
  ruleSentence,
  skipsText,
  sourceText,
  valueText,
} from './format';
import { TryPanel } from './TryPanel';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_-]*$/;

/**
 * Properties of what is selected in the outline (ADR 0046, kaart.md sections 1–4): title and
 * identifier, navigation and submitting of a part, selection and order of a section, required and
 * fixed, category, time, and the seven session settings with "Same as above".
 */
export function TestProperties({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const state = test.state;
  if (!state) return null;
  const tabs = (
    <div className="qe-to-side-tabs" role="tablist" aria-label={tt('side')}>
      {(['properties', 'try'] as const).map((side) => (
        <button
          key={side}
          type="button"
          role="tab"
          className="qe-to-sheet"
          aria-selected={state.side === side}
          tabIndex={state.side === side ? 0 : -1}
          data-side-tab={side}
          {...(side === 'try' ? { 'aria-keyshortcuts': 'F5' } : {})}
          onClick={() => {
            test.patch({ side });
          }}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            e.preventDefault();
            const next = side === 'properties' ? 'try' : 'properties';
            test.patch({ side: next });
            requestAnimationFrame(() => {
              document.querySelector<HTMLElement>(`[data-side-tab="${next}"]`)?.focus();
            });
          }}
        >
          {tt(`side.${side}`)}
        </button>
      ))}
    </div>
  );
  return (
    <>
      {tabs}
      {state.side === 'try' ? <TryPanel doc={doc} /> : <NodeProperties doc={doc} />}
    </>
  );
}

function NodeProperties({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const showQti = useShellState((s) => s.showQtiNames);
  const state = test.state;
  if (!state) return null;
  const at = testOutline.pathFromKey(state.selected);
  const el = testOutline.elementAt(state.doc, at);
  const rule = testOutline.ruleAt(state.doc, at);
  if (rule) return <RuleProperties doc={doc} rule={rule} />;
  const kind = el ? testOutline.kindOf(el) : null;
  if (!el || !kind) return null;
  const pathKey = state.selected;

  const row = (
    controlId: string,
    label: string,
    qtiName: string,
    children: (f: FieldA11y) => ReactNode,
    extra: { hint?: string; error?: string } = {},
  ) => (
    <PropertyRow
      key={`${controlId}-${pathKey}`}
      controlId={controlId}
      label={label}
      qtiName={qtiName}
      showQtiName={showQti}
      {...(extra.hint ? { hint: extra.hint } : {})}
      {...(extra.error ? { error: extra.error } : {})}
    >
      {children}
    </PropertyRow>
  );
  const setAttr = (name: string, value: string | undefined, key = name) =>
    test.apply(testOutline.setNodeAttribute(state.doc, at, name, value), `attr-${key}-${pathKey}`);
  const check = (
    id: string,
    label: string,
    qtiName: string,
    checked: boolean,
    on: (v: boolean) => void,
  ) => (
    <div className="qe-prop qe-to-check" key={`${id}-${pathKey}`}>
      <label>
        <input
          type="checkbox"
          checked={checked}
          data-control-id={id}
          onChange={(e) => {
            on(e.target.checked);
          }}
        />{' '}
        {label}
      </label>
      {showQti ? <code className="qe-qtiname">{qtiName}</code> : null}
    </div>
  );

  const chain = testOutline.chainAt(state.doc, at);
  const crumbs = chain.map((e) => testOutline.titleOf(e, test.itemTitle)).join(' › ');
  const href = kind === 'itemRef' ? (getAttribute(el, 'href') ?? '') : '';
  const sections: ReactNode[] = [];

  // ---- general ----
  const general: ReactNode[] = [];
  if (kind === 'itemRef') {
    general.push(
      row(
        'test.title',
        tt('props.title'),
        'title',
        (f) => (
          <input
            {...f}
            type="text"
            className="qe-input"
            readOnly
            value={testOutline.titleOf(el, test.itemTitle)}
          />
        ),
        { hint: tt('props.titleItem') },
      ),
      row('test.href', tt('props.file'), 'href', (f) => (
        <input {...f} type="text" className="qe-input" readOnly value={href} />
      )),
    );
  } else {
    general.push(
      <TextField
        key={`title-${pathKey}`}
        controlId="test.title"
        label={tt('props.title')}
        qtiName="title"
        showQti={showQti}
        value={getAttribute(el, 'title') ?? ''}
        onCommit={(v) => setAttr('title', v === '' && kind === 'part' ? undefined : v)}
      />,
    );
  }
  general.push(
    <TextField
      key={`identifier-${pathKey}`}
      controlId="test.identifier"
      label={tt('props.identifier')}
      qtiName="identifier"
      showQti={showQti}
      hint={tt('props.identifierHint')}
      value={getAttribute(el, 'identifier') ?? ''}
      validate={(v) => (IDENTIFIER.test(v) ? null : tt('props.identifierBad'))}
      onCommit={(v) => setAttr('identifier', v)}
    />,
  );
  if (kind === 'itemRef') {
    general.push(
      <TextField
        key={`category-${pathKey}`}
        controlId="test.category"
        label={tt('props.category')}
        qtiName="category"
        showQti={showQti}
        hint={tt('props.categoryHint')}
        value={getAttribute(el, 'category') ?? ''}
        onCommit={(v) =>
          setAttr('category', v.trim() ? v.trim().replaceAll(/\s+/g, ' ') : undefined)
        }
      />,
    );
  }
  if (kind === 'part') {
    general.push(
      row('test.navigation', tt('props.navigation'), 'navigation-mode', (f) => (
        <select
          {...f}
          className="qe-input"
          value={getAttribute(el, 'navigation-mode') ?? 'linear'}
          onChange={(e) => setAttr('navigation-mode', e.target.value)}
        >
          <option value="linear">{tt('props.navigation.linear')}</option>
          <option value="nonlinear">{tt('props.navigation.nonlinear')}</option>
        </select>
      )),
      row(
        'test.submission',
        tt('props.submission'),
        'submission-mode',
        (f) => (
          <select
            {...f}
            className="qe-input"
            value={getAttribute(el, 'submission-mode') ?? 'individual'}
            onChange={(e) => setAttr('submission-mode', e.target.value)}
          >
            <option value="individual">{tt('props.submission.individual')}</option>
            <option value="simultaneous">{tt('props.submission.simultaneous')}</option>
          </select>
        ),
        { hint: tt('props.submissionHint') },
      ),
    );
  }
  sections.push(
    <PropertySection key="general" title={tt('props.general')}>
      {general}
    </PropertySection>,
  );

  // ---- selection and order ----
  if (kind === 'section' && testOutline.qtiChild(el, 'qti-adaptive-selection')) {
    sections.push(
      <PropertySection key="selection" title={tt('props.selection')}>
        <p className="qe-to-note" data-adaptive>
          {tt('props.adaptive')}
        </p>
        <p className="qe-prop-hint qe-to-hint">{tt('rule.adaptive')}</p>
      </PropertySection>,
    );
  } else if (kind === 'section') {
    const selection = testOutline.qtiChild(el, 'qti-selection');
    const ordering = testOutline.qtiChild(el, 'qti-ordering');
    const count = testOutline.outlineChildren(el).length;
    const select = selection ? (getAttribute(selection, 'select') ?? '') : '';
    const repeat = selection ? getAttribute(selection, 'with-replacement') === 'true' : false;
    const visible = getAttribute(el, 'visible') !== 'false';
    sections.push(
      <PropertySection key="selection" title={tt('props.selection')}>
        <TextField
          key={`select-${pathKey}`}
          controlId="test.select"
          label={tt('props.choose')}
          qtiName="qti-selection/@select"
          showQti={showQti}
          hint={`${tt('props.chooseOf', { count })}. ${tt('props.chooseHint')}`}
          value={select}
          inputMode="numeric"
          validate={(v) =>
            v.trim() === '' || /^[1-9]\d*$/.test(v.trim()) ? null : tt('props.chooseBad')
          }
          onCommit={(v) =>
            test.apply(
              testOutline.setSelection(state.doc, at, v.trim() ? Number(v.trim()) : null, repeat),
              `select-${pathKey}`,
            )
          }
        />
        {selection
          ? check(
              'test.withReplacement',
              tt('props.withReplacement'),
              'with-replacement',
              repeat,
              (v) => test.apply(testOutline.setSelection(state.doc, at, Number(select), v)),
            )
          : null}
        {check(
          'test.shuffle',
          tt('props.shuffle'),
          'qti-ordering/@shuffle',
          ordering ? getAttribute(ordering, 'shuffle') === 'true' : false,
          (v) => test.apply(testOutline.setShuffle(state.doc, at, v)),
        )}
        {check('test.visible', tt('props.visible'), 'visible', visible, (v) =>
          setAttr('visible', v ? 'true' : 'false'),
        )}
        {visible
          ? null
          : check(
              'test.keepTogether',
              tt('props.keepTogether'),
              'keep-together',
              getAttribute(el, 'keep-together') !== 'false',
              (v) => setAttr('keep-together', v ? 'true' : 'false'),
            )}
      </PropertySection>,
    );
  }

  // ---- in the section above ----
  if (kind === 'section' || kind === 'itemRef') {
    sections.push(
      <PropertySection key="above" title={tt('props.inSectionAbove')}>
        {check(
          'test.required',
          tt('props.required'),
          'required',
          getAttribute(el, 'required') === 'true',
          (v) => setAttr('required', v ? 'true' : undefined),
        )}
        {check(
          'test.fixed',
          tt('props.fixed'),
          'fixed',
          getAttribute(el, 'fixed') === 'true',
          (v) => setAttr('fixed', v ? 'true' : undefined),
        )}
      </PropertySection>,
    );
  }

  // ---- time ----
  const limits = testOutline.ownTimeLimits(el);
  const timeField = (attr: 'max-time' | 'min-time', label: string, hint?: string) => (
    <TextField
      key={`${attr}-${pathKey}`}
      controlId={`test.${attr}`}
      label={label}
      qtiName={`qti-time-limits/@${attr}`}
      showQti={showQti}
      {...(hint ? { hint } : {})}
      value={limits[attr] !== undefined ? minutes(limits[attr]) : ''}
      inputMode="decimal"
      validate={(v) =>
        v.trim() === '' || /^\d+([.,]\d+)?$/.test(v.trim()) ? null : tt('props.timeBad')
      }
      onCommit={(v) =>
        test.apply(
          testOutline.setTimeLimit(
            state.doc,
            at,
            attr,
            v.trim() ? String(Math.round(Number(v.trim().replace(',', '.')) * 60)) : undefined,
          ),
          `${attr}-${pathKey}`,
        )
      }
    />
  );
  sections.push(
    <PropertySection key="time" title={tt('props.time')}>
      {timeField('max-time', tt('props.maxTime'))}
      {timeField(
        'min-time',
        tt('props.minTime'),
        kind === 'section' || kind === 'itemRef' ? tt('props.minTimeHint') : undefined,
      )}
      {check(
        'test.late',
        tt('props.late'),
        'allow-late-submission',
        limits['allow-late-submission'] === 'true',
        (v) =>
          test.apply(
            testOutline.setTimeLimit(
              state.doc,
              at,
              'allow-late-submission',
              v ? 'true' : undefined,
            ),
          ),
      )}
    </PropertySection>,
  );

  // ---- per item (session control) ----
  if (kind !== 'test' && kind !== 'sectionRef') {
    const parentAt = at.slice(0, -1);
    sections.push(
      <PropertySection key="session" title={tt('props.session')}>
        <p className="qe-prop-hint qe-to-hint">{tt('props.sessionHint')}</p>
        {testOutline.SESSION_SETTINGS.map(({ attr }) => {
          const own = testOutline.qtiChild(el, 'qti-item-session-control');
          const ownValue = own ? getAttribute(own, attr) : undefined;
          const above = testOutline.effectiveSetting(state.doc, parentAt, attr, test.itemTitle);
          const inherited = kind === 'part' ? { ...above, source: null } : above;
          const options = attr === 'max-attempts' ? ['1', '2', '3', '5', '0'] : ['true', 'false'];
          const name = tt(`setting.${attr}` as TestTextKey);
          return row(`test.session.${attr}`, name, `qti-item-session-control/@${attr}`, (f) => (
            <select
              {...f}
              className="qe-input"
              value={ownValue ?? ''}
              onChange={(e) =>
                test.apply(
                  testOutline.setSessionSetting(state.doc, at, attr, e.target.value || undefined),
                )
              }
            >
              <option value="">
                {tt('props.sameAsAbove', {
                  value: valueText(attr, inherited.value),
                  source: sourceText({ ...inherited, own: false }),
                })}
              </option>
              {ownValue !== undefined && !options.includes(ownValue) ? (
                <option value={ownValue}>{valueText(attr, ownValue)}</option>
              ) : null}
              {options.map((o) => (
                <option key={o} value={o}>
                  {valueText(attr, o)}
                </option>
              ))}
            </select>
          ));
        })}
      </PropertySection>,
    );
  }

  // ---- jumps and conditions ----
  if (kind === 'part' || kind === 'section' || kind === 'itemRef') {
    const rules = testOutline.rulesOf(state.doc, at);
    const openRule = (k: testOutline.RuleKind, index = rules.length) => {
      test.patch({ ruleDialog: { owner: pathKey, index, kind: k } });
    };
    sections.push(
      <PropertySection key="rules" title={tt('props.rules')}>
        <RuleWarnings doc={state.doc} at={at} />
        {rules.length === 0 ? <p className="qe-to-note">{tt('props.rulesNone')}</p> : null}
        <ul className="qe-to-list">
          {rules.map((r) => (
            <li key={r.index} data-props-rule={r.index}>
              <span>{ruleSentence(state.doc, r, test.itemTitle)}</span>{' '}
              <button
                type="button"
                className="qe-btn qe-to-linkbtn"
                onClick={() => {
                  openRule(r.kind, r.index);
                }}
              >
                {tt('props.ruleEdit')}
              </button>{' '}
              <button
                type="button"
                className="qe-btn qe-to-linkbtn"
                onClick={() => test.apply(testOutline.setRule(state.doc, at, r.index, null))}
              >
                {tt('props.ruleRemove')}
              </button>
            </li>
          ))}
        </ul>
        <div className="qe-to-btnrow">
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              openRule('branch-rule');
            }}
          >
            {tt('addJump')}
          </button>
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              openRule('pre-condition');
            }}
          >
            {tt('addCondition')}
          </button>
        </div>
      </PropertySection>,
    );
  }

  // ---- more at this level: style sheets and variables of the test (aanvulling 2026-12-05 §3, §5) ----
  if (kind === 'test') {
    const sheets = testOutline.testStylesheets(state.doc).length;
    const variables = testOutline.testVariables(state.doc).length;
    sections.push(
      <PropertySection key="more" title={tt('props.testMore')}>
        <p className="qe-to-line" data-props-stylesheets>
          <span>{tt('props.stylesheets', { count: sheets })}</span>{' '}
          <button
            type="button"
            className="qe-btn qe-to-linkbtn"
            onClick={() => {
              test.patch({ stylesheetsOpen: true });
            }}
          >
            {tt('css.open')}
          </button>
        </p>
        <p className="qe-to-line" data-props-variables>
          <span>{tt('props.variables', { count: variables })}</span>{' '}
          <button
            type="button"
            className="qe-btn qe-to-linkbtn"
            onClick={() => {
              test.patch({ sheet: 'rules' });
              focusSoon(() => document.querySelector<HTMLElement>('[data-test-variables] input'));
            }}
          >
            {tt('props.toRules')}
          </button>
        </p>
      </PropertySection>,
    );
  }

  return (
    <div className="qe-to-props" data-test-properties>
      <p className="qe-breadcrumb">
        <span className="qe-sr">{tt('props.crumbs')}: </span>
        {kindText(kind)} · {crumbs}
      </p>
      {sections}
    </div>
  );
}

/**
 * A text field that writes while typing when the value is valid (one undo step per field), and
 * shows why when it is not.
 */
function TextField({
  controlId,
  label,
  qtiName,
  showQti,
  hint,
  value,
  inputMode,
  validate,
  onCommit,
}: {
  controlId: string;
  label: string;
  qtiName: string;
  showQti: boolean;
  hint?: string;
  value: string;
  inputMode?: 'numeric' | 'decimal';
  validate?: (v: string) => string | null;
  onCommit: (v: string) => unknown;
}) {
  // While the field has the focus it shows what is typed; the model gets every valid value.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? value;
  const error = draft === null ? null : (validate?.(draft) ?? null);
  return (
    <PropertyRow
      controlId={controlId}
      label={label}
      qtiName={qtiName}
      showQtiName={showQti}
      {...(error ? { error } : hint ? { hint } : {})}
    >
      {(f) => (
        <input
          {...f}
          type="text"
          className="qe-input"
          value={shown}
          {...(inputMode ? { inputMode } : {})}
          onChange={(e) => {
            const v = e.target.value;
            setDraft(v);
            if (!(validate?.(v) ?? null)) onCommit(v);
          }}
          onBlur={() => {
            setDraft(null);
          }}
        />
      )}
    </PropertyRow>
  );
}

/** TEST-01 and TEST-09 for rules in this part, as a sentence (kaart.md §5). */
function RuleWarnings({ doc, at }: { doc: testOutline.TestDocument; at: testOutline.NodePath }) {
  const lines = [
    testOutline.inNonlinearPart(doc, at) ? tt('rule.nonlinear') : '',
    testOutline.inSimultaneousPart(doc, at) ? tt('rule.simultaneous') : '',
  ].filter(Boolean);
  return lines.length ? (
    <>
      {lines.map((l) => (
        <p key={l} className="qe-to-warn">
          {l}
        </p>
      ))}
    </>
  ) : null;
}

/** Properties of a jump or condition row: the rule in words, its formula, what it skips. */
function RuleProperties({ doc, rule }: { doc: Doc; rule: testOutline.RuleInfo }) {
  const test = useTest(doc);
  const state = test.state;
  if (!state) return null;
  const ownerEl = testOutline.elementAt(state.doc, rule.owner);
  const ownerTitle = ownerEl ? testOutline.titleOf(ownerEl, test.itemTitle) : '';
  const run = state.tryRun && state.tryRun.doc === state.doc ? state.tryRun.run : null;
  const kindLabel = tt(rule.kind === 'branch-rule' ? 'rule.jump' : 'rule.condition');
  return (
    <div className="qe-to-props" data-test-properties>
      <p className="qe-breadcrumb">
        <span className="qe-sr">{tt('props.crumbs')}: </span>
        {kindLabel} · {ownerTitle}
      </p>
      <PropertySection title={tt('props.rule')}>
        <RuleWarnings doc={state.doc} at={rule.owner} />
        <p data-rule-sentence>{ruleSentence(state.doc, rule, test.itemTitle)}</p>
        {rule.kind === 'branch-rule' && rule.target ? (
          <p>
            {skipsText(testOutline.ruleSkips(state.doc, rule.owner, rule.target, test.itemTitle))}
          </p>
        ) : null}
        <p>
          {tt('rule.formula', { formula: '' })}
          <code>{ruleFormula(rule)}</code>
        </p>
        <p className="qe-to-note">
          {tt('props.ruleOwner')}: {kindText(rule.ownerKind)} {ownerTitle}
        </p>
        {run ? (
          <p>{tt('rule.lastTry', { result: decisionText(rule.kind, decisionOf(run, rule)) })}</p>
        ) : null}
        <div className="qe-to-btnrow">
          <button
            type="button"
            className="qe-btn"
            onClick={() => {
              test.patch({
                ruleDialog: {
                  owner: testOutline.pathKey(rule.owner),
                  index: rule.index,
                  kind: rule.kind,
                },
              });
            }}
          >
            {tt('props.ruleEdit')}
          </button>
          <button
            type="button"
            className="qe-btn"
            onClick={() => test.apply(testOutline.setRule(state.doc, rule.owner, rule.index, null))}
          >
            {tt('props.ruleRemove')}
          </button>
        </div>
      </PropertySection>
    </div>
  );
}
