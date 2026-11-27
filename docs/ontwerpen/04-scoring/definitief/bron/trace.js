// ===== Trace (ADR 0034 point 2): the engine's own trace callback, no second calculator ===========================
// model-dev built the contract in packages/qti-model/src/rp/trace.ts: `ProcessingOptions.trace(event)`, events in
// evaluation order (`seq`), expressions post-order with `value` and `type`, one `rule` event after each rule (with
// `assigned`), one `branch` event per condition (`taken`, `takenPath`), `exit`; `path` in the form of the
// validation layer (`/qti-assessment-item[1]/qti-response-processing[1]/qti-response-condition[2]/…`), and for a
// standard template `source` plus a path relative to the template root. This file only runs it; model.js turns
// the paths into the rows of the Rules sheet.
const QtiTrace = {
  /** One run of response processing with the trace; also the starting values (for "values before a rule"). */
  run(itemXml, opts = {}) {
    const root = QtiRp.parseXml(itemXml).root;
    const events = [];
    const result = QtiRp.runResponseProcessing(root, { ...opts, trace: (e) => events.push(e) });
    const initial = QtiRp.createContext(root, { responses: opts.responses, random: opts.random }).values;
    return { result, events, initial };
  },
  /** One expression against a values snapshot (Function arguments): the engine's own evaluator. */
  evaluate(itemXml, values, expressionXml) {
    const ctx = QtiRp.createContext(QtiRp.parseXml(itemXml).root, {});
    for (const [k, v] of values || []) ctx.values.set(k, v);
    const x = QtiRp.parseXml(`<x xmlns="${QTI_NS}">${expressionXml}</x>`).root.children.find((c) => c.kind === 'element');
    return QtiRp.evaluateExpression(x, ctx);
  },
};
