import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './helpers/examples';
import { parseDocument, parseItem, QTI_ASI_NAMESPACE, rp, serializeXml } from '../src';
import { applyFix, fixesFor } from '../src/validation';
import { validateXsd } from './helpers/validate';

const NS = QTI_ASI_NAMESPACE;
const item = (body: string, attrs = ''): string =>
  `<qti-assessment-item xmlns="${NS}" identifier="i" title="t" time-dependent="false" ${attrs}>${body}</qti-assessment-item>`;
const RESP = `<qti-response-declaration identifier="R" cardinality="single" base-type="identifier"><qti-correct-response><qti-value>A</qti-value></qti-correct-response></qti-response-declaration>`;
const SCORE = `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="float"/>`;
const FB = `<qti-outcome-declaration identifier="FB" cardinality="single" base-type="identifier"/>`;
const signals = (xml: string, o: rp.PreviewSignalOptions = {}): rp.PreviewSignal[] =>
  rp.previewSignals(parseItem(xml).root, o);
const ofKind = (s: rp.PreviewSignal[], k: rp.PreviewSignalKind): rp.PreviewSignal[] =>
  s.filter((x) => x.kind === k);

const setFb = (cond: string, value: string): string =>
  `<qti-response-processing><qti-response-condition><qti-response-if>${cond}<qti-set-outcome-value identifier="FB"><qti-base-value base-type="identifier">${value}</qti-base-value></qti-set-outcome-value></qti-response-if></qti-response-condition></qti-response-processing>`;
const isCorrect = `<qti-match><qti-variable identifier="R"/><qti-correct identifier="R"/></qti-match>`;
const feedback = (id: string, extra = ''): string =>
  `<qti-feedback-block outcome-identifier="FB" identifier="${id}" ${extra}><qti-content-body><p>x</p></qti-content-body></qti-feedback-block>`;

describe('preview signals (layer 3)', () => {
  it('[info§5.93#Data_ModalFeedback] feedback-not-shown: the assigning rule sits in a branch that was not taken', () => {
    const xml = item(
      RESP +
        FB +
        SCORE +
        `<qti-item-body>${feedback('GOOD')}</qti-item-body>` +
        setFb(isCorrect, 'GOOD'),
    );
    const s = ofKind(
      signals(xml, { attempts: [{ R: rp.single('identifier', 'B') }] }),
      'feedback-not-shown',
    );
    expect(s).toHaveLength(1);
    const sig = s[0] as rp.PreviewSignal;
    expect(sig.ruleId).toBe('FB-01');
    expect(sig.specRef).toContain('info§5.93#Data_ModalFeedback');
    expect(sig.detail.reason).toBe('outcome-null');
    expect(sig.detail.ran).toEqual([]);
    expect(sig.detail.notRun).toEqual([
      {
        path: '/qti-assessment-item[1]/qti-response-processing[1]/qti-response-condition[1]/qti-response-if[1]/qti-set-outcome-value[1]',
        branch:
          '/qti-assessment-item[1]/qti-response-processing[1]/qti-response-condition[1]/qti-response-if[1]',
        takenInstead: null,
      },
    ]);
  });

  it('[info§5.93#Data_ModalFeedback] no signal when the outcome makes the feedback visible, or show-hide=hide hides it', () => {
    const xml = item(
      RESP +
        FB +
        SCORE +
        `<qti-item-body>${feedback('GOOD')}</qti-item-body>` +
        setFb(isCorrect, 'GOOD'),
    );
    expect(
      ofKind(
        signals(xml, { attempts: [{ R: rp.single('identifier', 'A') }] }),
        'feedback-not-shown',
      ),
    ).toEqual([]);
    const hidden = item(
      RESP +
        FB +
        SCORE +
        `<qti-item-body>${feedback('GOOD', 'show-hide="hide"')}</qti-item-body>` +
        setFb(isCorrect, 'GOOD'),
    );
    const s = ofKind(
      signals(hidden, { attempts: [{ R: rp.single('identifier', 'A') }] }),
      'feedback-not-shown',
    );
    expect(s.map((x) => x.detail.reason)).toEqual(['hidden-by-hide']);
  });

  it('[info§5.93#Data_ModalFeedback] feedback-not-shown: value present but another identifier', () => {
    const xml = item(
      RESP +
        FB +
        SCORE +
        `<qti-item-body>${feedback('GOOD')}</qti-item-body>` +
        setFb(isCorrect, 'OTHER'),
    );
    const s = ofKind(
      signals(xml, { attempts: [{ R: rp.single('identifier', 'A') }] }),
      'feedback-not-shown',
    );
    expect(s.map((x) => x.detail.reason)).toEqual(['identifier-not-in-value']);
    expect(s[0]?.detail.ran?.map((r) => r.value)).toEqual([rp.single('identifier', 'OTHER')]);
  });

  it('[info§5.150#Data_TemplateConstraint] an unsatisfiable template constraint stops after 100 attempts', () => {
    const xml = item(
      `<qti-template-declaration identifier="N" cardinality="single" base-type="integer"/>` +
        `<qti-template-processing><qti-set-template-value identifier="N"><qti-random-integer min="1" max="3"/></qti-set-template-value>` +
        `<qti-template-constraint><qti-gt><qti-variable identifier="N"/><qti-base-value base-type="integer">5</qti-base-value></qti-gt></qti-template-constraint></qti-template-processing>`,
    );
    const s = ofKind(signals(xml), 'template-constraint-unsatisfiable');
    expect(s).toHaveLength(1);
    expect(s[0]?.message.params).toEqual({ attempts: 100 });
    expect(s[0]?.detail.constraints).toEqual([
      {
        path: '/qti-assessment-item[1]/qti-template-processing[1]/qti-template-constraint[1]',
        failures: 100, // 99 restarts and the last failure that gave up
      },
    ]);
    // a satisfiable one gives no signal
    const ok = xml.replace('>5<', '>0<');
    expect(ofKind(signals(ok), 'template-constraint-unsatisfiable')).toEqual([]);
  });

  it('[info§2.2.2.3] null-score: SCORE assigned NULL; unassigned numeric SCORE is 0, not NULL', () => {
    const none = item(
      RESP +
        SCORE +
        `<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-sum><qti-variable identifier="R"/></qti-sum></qti-set-outcome-value></qti-response-processing>`,
    );
    expect(
      ofKind(signals(item(RESP + SCORE + `<qti-response-processing/>`)), 'null-score'),
    ).toEqual([]);
    const s = ofKind(signals(none), 'null-score');
    expect(s).toHaveLength(1);
    expect(s[0]?.ruleId).toBe('PREV-02');
    const assigned = item(
      RESP +
        SCORE +
        `<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-base-value base-type="float">1</qti-base-value></qti-set-outcome-value></qti-response-processing>`,
    );
    expect(ofKind(signals(assigned), 'null-score')).toEqual([]);
  });

  it('[info§2.2.2.3] null-score: the signal has the place of the response processing, and its fix gives 0 when SCORE is empty (ADR 0052 B)', async () => {
    const rule = (
      decl: string,
      expr = '<qti-sum><qti-variable identifier="R"/></qti-sum>',
    ): string =>
      item(
        RESP +
          decl +
          `<qti-item-body><p>x</p></qti-item-body><qti-response-processing><qti-set-outcome-value identifier="SCORE">${expr}</qti-set-outcome-value></qti-response-processing>`,
      );
    for (const base of ['float', 'integer']) {
      const xml = rule(
        `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="${base}"/>`,
      );
      const sig = ofKind(signals(xml), 'null-score')[0] as rp.PreviewSignal;
      expect(sig.path).toBe('/qti-assessment-item[1]/qti-response-processing[1]');
      const problem = rp.previewSignalProblem(sig);
      expect(problem?.ruleId).toBe('PREV-02');
      const doc = parseDocument(xml);
      expect(fixesFor(doc, problem as NonNullable<typeof problem>).map((f) => f.id)).toEqual([
        'zero-when-null',
      ]);
      const fixed = applyFix(doc, problem as NonNullable<typeof problem>, 'zero-when-null');
      expect(fixed.error).toBeUndefined();
      const after = serializeXml(fixed.document);
      expect(after).toContain(`<qti-base-value base-type="${base}">0</qti-base-value>`);
      expect(ofKind(signals(after), 'null-score')).toEqual([]);
      // The fix keeps the document as valid as it was.
      const res = await validateXsd({ before: xml, after });
      expect(res['after']?.valid, (res['after']?.errors ?? []).join('\n')).toBe(
        res['before']?.valid,
      );
    }
    // A response processing with a template has no rules of its own to extend; a SCORE that is
    // not numeric has no 0 to give: no fix.
    const templated = item(RESP + SCORE + `<qti-response-processing template="match_correct"/>`);
    const odd = rule(
      `<qti-outcome-declaration identifier="SCORE" cardinality="single" base-type="string"/>`,
    );
    for (const xml of [templated, odd]) {
      const doc = parseDocument(xml);
      const sig = ofKind(signals(xml), 'null-score')[0];
      const problem = sig ? rp.previewSignalProblem(sig) : undefined;
      if (problem) expect(fixesFor(doc, problem)).toEqual([]);
    }
  });

  it('[info§5.37#Data_CustomOperator] not-previewable: custom operator', () => {
    const xml = item(
      RESP +
        SCORE +
        `<qti-response-processing><qti-set-outcome-value identifier="SCORE"><qti-custom-operator definition="urn:x"/></qti-set-outcome-value></qti-response-processing>`,
    );
    const s = ofKind(signals(xml), 'not-previewable');
    expect(s.map((x) => x.message.code)).toEqual(['preview.custom-operator']);
    expect(s[0]?.message.params).toEqual({ definition: 'urn:x' });
  });

  it('[info§5.36#Data_CustomInteraction] not-previewable: qti-custom-interaction (deprecated)', () => {
    const xml = item(
      RESP + `<qti-item-body><qti-custom-interaction response-identifier="R"/></qti-item-body>`,
    );
    const s = ofKind(signals(xml), 'not-previewable');
    expect(s.map((x) => x.message.code)).toEqual(['preview.custom-interaction']);
    expect(rp.formatModelMessage(s[0]?.message ?? { code: '' }, rp.previewMessagesEn)).toContain(
      'deprecated',
    );
  });

  it('[info§7.17#Derived_InteractionModule] not-previewable: PCI without a loadable module', () => {
    const pci = `<qti-item-body><qti-portable-custom-interaction response-identifier="R" custom-interaction-type-identifier="x" module="m"><qti-interaction-modules><qti-interaction-module id="m" primary-path="m.js"/></qti-interaction-modules></qti-portable-custom-interaction></qti-item-body>`;
    const xml = item(RESP + pci);
    expect(ofKind(signals(xml), 'not-previewable').map((x) => x.message.code)).toEqual([
      'preview.pci-module',
    ]);
    expect(
      ofKind(signals(xml, { canLoadModule: (r) => r.module === 'm' }), 'not-previewable'),
    ).toEqual([]);
  });

  it('[info§5.93#Data_ModalFeedback] previewScenarios: feedback that is hidden in every scenario "never appears"', () => {
    const xml = item(
      RESP +
        FB +
        SCORE +
        `<qti-item-body>${feedback('GOOD')}${feedback('BAD')}</qti-item-body>` +
        setFb(isCorrect, 'GOOD'),
    );
    const root = parseItem(xml).root;
    const wrong = [{ R: rp.single('identifier', 'B') }];
    const right = [{ R: rp.single('identifier', 'A') }];
    // GOOD is shown for the right answer, so over both scenarios only BAD never appears.
    const s = rp.previewScenarios(root, [wrong, right]);
    const fb = ofKind(s, 'feedback-not-shown');
    expect(fb.map((x) => x.message.params?.['identifier'])).toEqual(['BAD']);
    expect(fb[0]?.detail.scenarios).toBe(2);
    // one scenario alone reports both
    expect(ofKind(rp.previewScenarios(root, [wrong]), 'feedback-not-shown')).toHaveLength(2);
  });

  it('[info§5.93#Data_ModalFeedback] every preview code has an English text', () => {
    const xml = item(
      RESP +
        FB +
        SCORE +
        `<qti-item-body>${feedback('GOOD')}</qti-item-body>` +
        setFb(isCorrect, 'GOOD'),
    );
    const sig = ofKind(signals(xml), 'feedback-not-shown')[0] as rp.PreviewSignal;
    expect(rp.formatModelMessage(sig.message, rp.previewMessagesEn)).toBe(
      'The feedback "GOOD" was not shown: nothing set the outcome "FB" in this run.',
    );
    for (const code of [
      'preview.template-constraint-unsatisfiable',
      'preview.null-score',
      'preview.custom-operator',
      'preview.pci-module',
    ])
      expect(rp.previewMessagesEn[code]).toBeDefined();
  });

  it('[info§5.93#Data_ModalFeedback] PREVIEW_SIGNALS agrees with the catalog (signals list and FB-01)', () => {
    const catalog = JSON.parse(readFileSync(join(repoRoot, 'spec/rules/catalog.json'), 'utf8')) as {
      signals: Array<{ id: string; severity: string; specRef: string[] }>;
      rules: Array<{ id: string; severity: string; specRef: string[] }>;
    };
    const byId = new Map([...catalog.signals, ...catalog.rules].map((x) => [x.id, x]));
    for (const meta of Object.values(rp.PREVIEW_SIGNALS)) {
      const entry = byId.get(meta.ruleId);
      expect(entry, meta.ruleId).toBeDefined();
      expect([...meta.specRef], meta.ruleId).toEqual(entry?.specRef);
      // FB-01 is a static rule (error scale differs); the PREV signals must match the catalog severity.
      if (meta.ruleId.startsWith('PREV-')) expect(meta.severity, meta.ruleId).toBe(entry?.severity);
    }
  });
});
