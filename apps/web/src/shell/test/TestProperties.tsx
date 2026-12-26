import { testOutline } from '@qti3-editor/editor';
import { getAttribute, parseXsBoolean } from '@qti3-editor/qti-model';
import { DeleteButton } from '../panel/lists';
import { PropertyRow, PropertySection, type FieldA11y } from '@qti3-editor/ui';
import { KindHeader } from '../panel/PanelSections';
import { createSlots } from '../panel/NamedSections';
import { TestSectionSet, type TestSectionId } from './TestSections';
import { useState, type ReactNode } from 'react';
import { useShellState } from '../context';
import { focusSoon } from '../focus';
import type { Doc } from '../store';
import {
  decisionOf,
  decisionText,
  kindText,
  namedText,
  linksSummary,
  minutes,
  ruleFormula,
  plainTitle,
  ruleSentence,
  skipsText,
  sourceText,
  valueText,
} from './format';
import { FeedbackRowProperties, InstructionsProperties } from './InstructionsProperties';
import { MoveToFileDialog } from './MoveToFileDialog';
import { useFragmentFiles, useSectionFiles } from './SectionFileDialog';
import { TestPreviewSettings } from './TestPreviewSettings';
import { editorT } from '../editorTexts';
import { tt, type TestTextKey } from './texts';
import { useTest } from './useTest';
import { XmlAttributes } from '../attributes/SharedAttributes';

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const ADAPTIVE_ELEMENT: Record<testOutline.AdaptiveRefKey, string> = {
  engine: 'qti-adaptive-engine-ref',
  settings: 'qti-adaptive-settings-ref',
  usageData: 'qti-usagedata-ref',
  metadata: 'qti-metadata-ref',
};

/**
 * Properties of what is selected in the outline (ADR 0046, kaart.md sections 1–4): title and
 * identifier, navigation and submitting of a part, selection and order of a section, required and
 * fixed, category, time, and the seven session settings with "Same as above".
 */
export function TestProperties({ doc }: { doc: Doc }) {
  const test = useTest(doc);
  const state = test.state;
  if (!state) return null;
  // In the preview, the panel holds Preview settings (woordenlijst W4).
  if (state.preview) return <TestPreviewSettings doc={doc} />;
  return (
    <div data-test-props>
      {state.selected.endsWith('#feedback') ? (
        <FeedbackRowProperties doc={doc} rowKey={state.selected} />
      ) : state.selected.includes(':') ? (
        <InFileProperties doc={doc} rowKey={state.selected} />
      ) : (
        <NodeProperties doc={doc} />
      )}
    </div>
  );
}

/** The tab Test: the test as a whole, whatever the outline has selected. */
export function TestWhole({ doc }: { doc: Doc }) {
  return <NodeProperties doc={doc} selected="root" />;
}

function NodeProperties({ doc, selected }: { doc: Doc; selected?: string }) {
  const own = useTest(doc);
  // On the tab Test an edit does not move the selection in the outline, unless the selected part is gone.
  const test: typeof own =
    selected === undefined
      ? own
      : {
          ...own,
          apply: (result, key) => {
            const keep = testOutline.pathFromKey(own.state?.selected ?? 'root');
            return own.apply(
              testOutline.elementAt(result.doc, keep) ? { ...result, selected: keep } : result,
              key,
            );
          },
        };
  const showQti = useShellState((s) => s.showQtiNames);
  const pkgItems = useShellState((s) => s.pkg?.items);
  const sectionFiles = useSectionFiles(doc);
  const fragmentFiles = useFragmentFiles();
  const [moving, setMoving] = useState(false);
  const { controller } = test;
  const state = test.state;
  if (!state) return null;
  const pathKey = selected ?? state.selected;
  const at = testOutline.pathFromKey(pathKey);
  const el = testOutline.elementAt(state.doc, at);
  const rule = testOutline.ruleAt(state.doc, at);
  if (rule) return <RuleProperties doc={doc} rule={rule} />;
  const instructions = testOutline.instructionsAt(state.doc, at);
  if (instructions) return <InstructionsProperties doc={doc} info={instructions} />;
  const kind = el ? testOutline.kindOf(el) : null;
  if (!el || !kind) return null;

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
  const crumbs = chain.map((e) => plainTitle(state.doc, e, test.itemTitle)).join(' › ');
  const here = getAttribute(el, 'href') ?? '';
  const href = kind === 'itemRef' ? (getAttribute(el, 'href') ?? '') : '';
  const { put, slots } = createSlots<TestSectionId>();

  // ---- general ----
  const general: ReactNode[] = [];
  if (kind === 'sectionRef') {
    const section = test.sectionFile(getAttribute(el, 'href') ?? '');
    const files = sectionFiles;
    const herePath = testOutline.resolveHref(state.filePath, here);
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
            value={section ? testOutline.titleOf(section) : ''}
          />
        ),
        { hint: section ? tt('props.titleSectionFile') : tt('props.sectionFileMissing') },
      ),
      row('test.sectionFile', tt('props.file'), 'href', (f) => (
        <select
          {...f}
          className="qe-input"
          value={herePath}
          onChange={(e) =>
            setAttr('href', testOutline.relativeHref(state.filePath, e.target.value))
          }
        >
          {files.some((x) => x.path === herePath) ? null : <option value={herePath}>{here}</option>}
          {files.map((x) => (
            <option key={x.path} value={x.path}>
              {`${x.title} (${x.path})`}
            </option>
          ))}
        </select>
      )),
    );
  } else if (kind === 'include') {
    general.push(
      row(
        'test.include.href',
        tt('props.file'),
        'href',
        (f) => {
          const herePath = testOutline.resolveHref(state.filePath, here);
          const options = [
            ...sectionFiles.map((x) => ({ path: x.path, label: `${x.title} (${x.path})` })),
            ...fragmentFiles.filter((x) => x.fits).map((x) => ({ path: x.path, label: x.path })),
          ];
          return (
            <select
              {...f}
              className="qe-input"
              value={herePath}
              onChange={(e) => {
                setAttr('href', testOutline.relativeHref(state.filePath, e.target.value));
              }}
            >
              {options.some((x) => x.path === herePath) ? null : (
                <option value={herePath}>{here}</option>
              )}
              {options.map((x) => (
                <option key={x.path} value={x.path}>
                  {x.label}
                </option>
              ))}
            </select>
          );
        },
        { hint: tt('props.includeNote') },
      ),
    );
  } else if (kind === 'itemRef') {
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
  put(
    'more',
    <TextField
      key={`identifier-${pathKey}`}
      controlId="test.identifier"
      label={tt('props.identifier')}
      qtiName="identifier"
      showQti={showQti}
      hint={showQti ? `${tt('props.identifierHint')} (TEST-04)` : tt('props.identifierHint')}
      value={getAttribute(el, 'identifier') ?? ''}
      validate={(v) => (IDENTIFIER.test(v) ? null : tt('props.identifierBad'))}
      onCommit={(v) => setAttr('identifier', v)}
    />,
  );
  if (kind === 'itemRef') {
    put(
      'more',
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
  put('general', <>{general}</>);

  // ---- selection and order ----
  if (kind === 'sectionRef') {
    const section = test.sectionFile(getAttribute(el, 'href') ?? '');
    put(
      'general',
      <>
        <p className="qe-to-note" data-section-file-note>
          {section
            ? tt('props.sectionFileNote', {
                count: testOutline.outlineChildren(section).length,
              })
            : tt('props.sectionFileMissing')}
        </p>
        <div className="qe-to-btnrow">
          <button
            type="button"
            className="qe-btn"
            data-copy-into-test
            disabled={!section}
            onClick={() => {
              if (!section) return;
              const result = testOutline.copySectionIntoTest(state.doc, at, section, (from, to) =>
                editorT('editor.arrowPair', { from, to }),
              );
              test.apply(result);
            }}
          >
            {tt('props.copyIntoTest')}
          </button>
          <button
            type="button"
            className="qe-btn"
            data-control-id="test.openFile"
            disabled={!section}
            onClick={() => {
              controller.openSectionFile(
                testOutline.resolveHref(state.filePath, getAttribute(el, 'href') ?? ''),
              );
            }}
          >
            {tt('props.openFile')}
          </button>
        </div>
        <p className="qe-prop-hint qe-to-hint">{tt('props.copyIntoTestHint')}</p>
      </>,
    );
  }
  if (kind === 'section' && pkgItems) {
    // Word's *Create subdocument* (ontwerpvraag 12.2): a section of this test goes to a file of its own.
    put(
      'more',
      <div key="moveToFile" data-props-move-to-file>
        <p className="qe-prop-hint qe-to-hint">{tt('props.moveToFileHint')}</p>
        <div className="qe-to-btnrow">
          <button
            type="button"
            className="qe-btn"
            data-control-id="test.moveToFile.open"
            onClick={() => {
              setMoving(true);
            }}
          >
            {tt('moveToFile.open')}
          </button>
        </div>
      </div>,
    );
  }
  if (kind === 'section') {
    const selection = testOutline.qtiChild(el, 'qti-selection');
    const ordering = testOutline.qtiChild(el, 'qti-ordering');
    const count = testOutline.outlineChildren(el).length;
    const select = selection ? (getAttribute(selection, 'select') ?? '') : '';
    const repeat = selection
      ? parseXsBoolean(getAttribute(selection, 'with-replacement')) === true
      : false;
    const visible = parseXsBoolean(getAttribute(el, 'visible')) !== false;
    const written = testOutline.selectionMode(el);
    const mode = state.adaptivePending === pathKey && written !== 'adaptive' ? 'adaptive' : written;
    const setMode = (next: testOutline.SelectionMode) => {
      if (next === mode) return;
      test.patch({ adaptivePending: next === 'adaptive' ? pathKey : null });
      if (next === 'adaptive') {
        controller.announce(tt('props.adaptiveChooseEngine'));
        return;
      }
      let result = testOutline.setAdaptiveRef(state.doc, at, 'engine', null);
      const base = result.doc;
      result = testOutline.setSelection(
        base,
        at,
        next === 'choose' ? Math.max(1, count - 1) : null,
        false,
      );
      test.apply({ ...result, changed: base !== state.doc || result.changed });
    };
    const adaptive = testOutline.adaptiveOf(state.doc, at);
    const packageFiles = (pkgItems ?? []).map((i) => i.id);
    put(
      'selection',
      <>
        {row(
          'test.selectionMode',
          tt('props.selectionMode'),
          'qti-selection | qti-adaptive-selection',
          (f) => (
            <select
              {...f}
              className="qe-input"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as testOutline.SelectionMode);
              }}
            >
              <option value="all">{tt('props.mode.all')}</option>
              <option value="choose">{tt('props.mode.choose', { count })}</option>
              <option value="adaptive">{tt('props.mode.adaptive')}</option>
            </select>
          ),
        )}
        {mode === 'choose' ? (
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
        ) : null}
        {mode === 'choose' && selection
          ? check(
              'test.withReplacement',
              tt('props.withReplacement'),
              'with-replacement',
              repeat,
              (v) => test.apply(testOutline.setSelection(state.doc, at, Number(select), v)),
            )
          : null}
        {mode === 'adaptive' ? (
          <div className="qe-to-adaptive" data-adaptive>
            <p className="qe-prop-hint qe-to-hint">{tt('rule.adaptive')}</p>
            {testOutline.ADAPTIVE_REFS.map((key) => {
              const ref = adaptive?.[key];
              const off = key !== 'engine' && !adaptive;
              const commit = (href: string, identifier?: string) => {
                const now = ref?.href ?? '';
                const id =
                  identifier ??
                  (!ref || ref.identifier === testOutline.adaptiveRefIdentifier(now, key)
                    ? testOutline.adaptiveRefIdentifier(href, key)
                    : ref.identifier);
                const result = testOutline.setAdaptiveRef(state.doc, at, key, {
                  identifier: id,
                  href,
                });
                test.apply(result, `adaptive-${key}-${pathKey}`);
                if (key === 'engine' && href.trim()) test.patch({ adaptivePending: null });
              };
              const label = tt(`props.adaptive.${key}` as TestTextKey);
              return (
                <fieldset key={key} className="qe-to-fieldset" data-adaptive-ref={key}>
                  <legend>{label}</legend>
                  {off ? <p className="qe-prop-hint">{tt('props.adaptiveEngineFirst')}</p> : null}
                  <TextField
                    key={`adaptive-href-${key}-${pathKey}`}
                    controlId={`test.adaptive.${key}.href`}
                    label={tt('props.adaptiveFile')}
                    qtiName={`${ADAPTIVE_ELEMENT[key]}/@href`}
                    showQti={showQti}
                    hint={tt('props.adaptiveFileHint')}
                    value={ref?.href ?? ''}
                    onCommit={(v) => {
                      if (!off) commit(v);
                    }}
                  />
                  {packageFiles.length
                    ? row(`test.adaptive.${key}.pick`, tt('props.adaptivePick'), '', (f) => (
                        <select
                          {...f}
                          className="qe-input"
                          value=""
                          disabled={off}
                          onChange={(e) => {
                            if (e.target.value)
                              commit(testOutline.relativeHref(state.filePath, e.target.value));
                          }}
                        >
                          <option value="">{tt('props.adaptivePickNone')}</option>
                          {packageFiles.map((path) => (
                            <option key={path} value={path}>
                              {path}
                            </option>
                          ))}
                        </select>
                      ))
                    : null}
                  <TextField
                    key={`adaptive-id-${key}-${pathKey}-${ref?.identifier ?? ''}`}
                    controlId={`test.adaptive.${key}.identifier`}
                    label={tt('props.identifier')}
                    qtiName={`${ADAPTIVE_ELEMENT[key]}/@identifier`}
                    showQti={showQti}
                    value={ref?.identifier ?? ''}
                    validate={(v) => (IDENTIFIER.test(v) ? null : tt('props.identifierBad'))}
                    onCommit={(v) => {
                      if (ref) commit(ref.href, v);
                    }}
                  />
                </fieldset>
              );
            })}
          </div>
        ) : (
          check(
            'test.shuffle',
            tt('props.shuffle'),
            'qti-ordering/@shuffle',
            ordering ? parseXsBoolean(getAttribute(ordering, 'shuffle')) === true : false,
            (v) => test.apply(testOutline.setShuffle(state.doc, at, v)),
          )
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
              parseXsBoolean(getAttribute(el, 'keep-together')) !== false,
              (v) => setAttr('keep-together', v ? 'true' : 'false'),
            )}
      </>,
    );
  }

  // ---- in the section above ----
  if (kind === 'section' || kind === 'itemRef') {
    put(
      'selection',
      <>
        {check(
          'test.required',
          tt('props.required'),
          'required',
          parseXsBoolean(getAttribute(el, 'required')) === true,
          (v) => setAttr('required', v ? 'true' : undefined),
        )}
        {check(
          'test.fixed',
          tt('props.fixed'),
          'fixed',
          parseXsBoolean(getAttribute(el, 'fixed')) === true,
          (v) => setAttr('fixed', v ? 'true' : undefined),
        )}
      </>,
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
  if (kind !== 'sectionRef' && kind !== 'include')
    put(
      'time',
      <>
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
          parseXsBoolean(limits['allow-late-submission']) === true,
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
      </>,
    );

  // ---- per item (session control) ----
  if (kind !== 'test' && kind !== 'sectionRef' && kind !== 'include') {
    const parentAt = at.slice(0, -1);
    put(
      'session',
      <>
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
      </>,
    );
  }

  // ---- links to the test: Variable names… and Template values… (ADR 0054 section 2) ----
  if (kind === 'itemRef') {
    const { names, values } = linksSummary(state.doc, at);
    put(
      'conditions',
      <>
        <p className="qe-to-line" data-props-links="names">
          <span>
            {tt('props.linksNames')}: {names || tt('props.linksNone')}
          </span>{' '}
          <button
            type="button"
            className="qe-btn qe-to-linkbtn"
            data-control-id="test.links.names"
            onClick={() => {
              test.patch({ itemLinks: 'names' });
            }}
          >
            {tt('links.names.open')}
          </button>
        </p>
        <p className="qe-to-line" data-props-links="values">
          <span>
            {tt('props.linksValues')}: {values || tt('props.linksNone')}
          </span>{' '}
          <button
            type="button"
            className="qe-btn qe-to-linkbtn"
            data-control-id="test.links.values"
            onClick={() => {
              test.patch({ itemLinks: 'values' });
            }}
          >
            {tt('links.values.open')}
          </button>
        </p>
      </>,
    );
  }

  // ---- jumps and conditions ----
  if (kind === 'part' || kind === 'section' || kind === 'itemRef') {
    const rules = testOutline.rulesOf(state.doc, at);
    const openRule = (k: testOutline.RuleKind, index = rules.length) => {
      test.patch({ ruleDialog: { owner: pathKey, index, kind: k } });
    };
    put(
      'conditions',
      <>
        <RuleWarnings doc={state.doc} at={at} />
        {rules.length === 0 ? <p className="qe-to-note">{tt('props.rulesNone')}</p> : null}
        <ul className="qe-to-list" data-list>
          {rules.map((r) => (
            <li key={r.index} data-props-rule={r.index} data-list-row>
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
              <DeleteButton
                name={editorT('props.list.delete.rule', { n: r.index + 1 })}
                label={editorT('props.list.delete.rule', { n: r.index + 1 })}
                deleted={editorT('props.list.deleted.rule', { n: r.index + 1 })}
                controlId="test.rule.remove"
                className="qe-btn qe-to-linkbtn"
                silent
                onDelete={() => test.apply(testOutline.setRule(state.doc, at, r.index, null))}
              >
                {tt('props.ruleRemove')}
              </DeleteButton>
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
      </>,
    );
  }

  // ---- more at this level: style sheets and variables of the test (aanvulling 2026-12-05 §3, §5) ----
  if (kind === 'test') {
    const sheets = testOutline.testStylesheets(state.doc).length;
    const variables = testOutline.testVariables(state.doc).length;
    put(
      'more',
      <>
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
      </>,
    );
  }

  // ---- attributes: class and data-* (ADR 0056) ----
  put(
    'more',
    <XmlAttributes
      key={`attributes-${pathKey}`}
      element={el}
      apply={(next) => {
        test.apply(
          testOutline.setNodeAttributes(state.doc, at, next.attributes),
          `attributes-${pathKey}`,
        );
      }}
    />,
  );

  // What the author set: the starting values and the identifier the editor fills in do not count.
  const timeSet = Object.keys(testOutline.ownTimeLimits(el)).length > 0;
  const sessionControl = testOutline.qtiChild(el, 'qti-item-session-control');
  const sessionSet =
    sessionControl !== undefined &&
    testOutline.SESSION_SETTINGS.some(
      ({ attr }) => getAttribute(sessionControl, attr) !== undefined,
    );
  const rulesSet = testOutline.rulesOf(state.doc, at).length > 0;
  const linksSet =
    kind === 'itemRef' &&
    (linksSummary(state.doc, at).names !== '' || linksSummary(state.doc, at).values !== '');
  const changed: Partial<Record<TestSectionId, boolean>> = {
    time: timeSet,
    session: sessionSet,
    conditions: rulesSet || linksSet,
    more:
      (kind === 'test' &&
        (testOutline.testStylesheets(state.doc).length > 0 ||
          testOutline.testVariables(state.doc).length > 0)) ||
      (kind === 'itemRef' && (getAttribute(el, 'category') ?? '') !== ''),
  };

  return (
    <div className="qe-to-props" data-test-properties>
      <KindHeader name={kindText(kind)} path={crumbs === '' ? [] : [{ label: crumbs }]} />
      <TestSectionSet slots={slots} changed={changed} />
      {moving ? (
        <MoveToFileDialog
          doc={doc}
          at={at}
          onClose={() => {
            setMoving(false);
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * A row inside a section file (info§7.5): read-only, with where it comes from and how to change it
 * (ADR 0046 aanvulling §2: "wat de editor alleen-lezen toont, krijgt in Properties een zin die zegt
 * waarom").
 */
function InFileProperties({ doc, rowKey }: { doc: Doc; rowKey: string }) {
  const test = useTest(doc);
  const state = test.state;
  if (!state) return null;
  const row = testOutline
    .outlineRows(state.doc, {
      show: 'all',
      collapsed: new Set(),
      itemTitle: test.itemTitle,
      itemPoints: test.itemPoints,
      sectionFile: test.sectionFile,
    })
    .find((r) => r.key === rowKey);
  if (!row || row.kind === 'rule') return null;
  const att = row.attempts;
  return (
    <div className="qe-to-props" data-test-properties data-in-file-props>
      <p className="qe-breadcrumb">
        <span className="qe-sr">{tt('props.crumbs')}: </span>
        {kindText(row.kind)} · {row.title}
      </p>
      <PropertySection title={tt('props.inFile')}>
        <p className="qe-to-note" data-in-file-note>
          {tt('props.inFileNote', { file: row.inFile ?? '' })}
        </p>
        <dl className="qe-to-dl">
          <dt>{tt('props.identifier')}</dt>
          <dd>
            <code>{row.identifier}</code>
          </dd>
          {row.href ? (
            <>
              <dt>{tt('props.file')}</dt>
              <dd>
                <code>{row.href}</code>
              </dd>
            </>
          ) : null}
          {att ? (
            <>
              <dt>{tt('setting.max-attempts')}</dt>
              <dd>
                {valueText('max-attempts', att.value)}{' '}
                <span className="qe-to-src">{sourceText(att)}</span>
              </dd>
            </>
          ) : null}
        </dl>
      </PropertySection>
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
          {tt('props.ruleOwner')}: {namedText(rule.ownerKind, ownerTitle)}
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
