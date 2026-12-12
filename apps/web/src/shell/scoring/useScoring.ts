import {
  cloneRules,
  computedMaxScore,
  deviation,
  findByUid,
  maxScoreOf,
  isOpError,
  keepLexical,
  parseFormula,
  FormulaError,
  printFormula,
  readRules,
  ruleProblems,
  runScoring,
  sayExpr,
  setMaxScore,
  templateRules,
  type Answers,
  type Expr,
  type ExprEnv,
  type OpOutcome,
  type ScoringBranch as Branch,
  type ScoringRule as Rule,
  type ScoringRun,
  type Tr,
} from '@qti3-editor/editor';
import type { ItemDocument, XmlElement } from '@qti3-editor/qti-model';
import { useMemo } from 'react';
import { create } from 'zustand';
import { useShell } from '../context';
import { editorT } from '../editorTexts';
import type { Doc } from './../store';
import {
  buildModel,
  rpSignature,
  scoringTr,
  withRoot,
  withRules,
  type ScoringModel,
} from './model';
import { useScoringStore, useScoringUi, type ScoringDocUi } from './state';

/** Bumped when the item changes behind the view's back (undo, redo). */
export const useRevision = create<{ rev: number; bump: () => void }>((set) => ({
  rev: 0,
  bump: () => {
    set((s) => ({ rev: s.rev + 1 }));
  },
}));

export const s = (key: string, params?: Record<string, string | number>): string =>
  editorT(`scoringView.${key}`, params);

/** What a formula text comes to for one row: the expression, or why it is not accepted (stays a draft). */
export function checkFormulaText(
  env: ExprEnv,
  tr: Tr,
  rule: Rule,
  branch: Branch | undefined,
  text: string,
  old: Expr | null,
): { expr: Expr | null; message: string | null } {
  if (text.trim() === '') return { expr: null, message: s('typeFormula') };
  let expr: Expr;
  try {
    expr = keepLexical(parseFormula(text, false, tr), old);
  } catch (e) {
    return { expr: null, message: e instanceof FormulaError ? e.message : String(e) };
  }
  const candidate = branch
    ? ruleProblems(env, rule, tr, { ...branch, x: expr })
    : ruleProblems(env, { ...(rule as Rule & { t: 'set' | 'lookup' }), x: expr }, tr);
  const errors = candidate.filter((p) => p.sev !== 'warning');
  return errors.length > 0
    ? { expr: null, message: errors[0]?.msg ?? null }
    : { expr, message: null };
}

export interface Scoring {
  doc: Doc;
  item: ItemDocument;
  model: ScoringModel;
  ui: ScoringDocUi;
  tr: Tr;
  /** The rules as shown (template rules written out when the item has a template). */
  rules: Rule[];
  /** The rules are the author's to change. */
  editable: boolean;
  /** The item's rules (not the template) are what `rules` is. */
  patch: (change: Partial<ScoringDocUi>) => void;
  say: (x: Expr) => string;
  announce: (text: string) => void;
  /** Runs the scoring for these answers with the rules as they are now (drafts not run). */
  run: (answers: Answers) => ScoringRun;
  /** Writes new rules into the item (one undo step). */
  commit: (rules: Rule[], key?: string, extra?: Partial<ScoringDocUi>) => void;
  apply: (outcome: OpOutcome, key: string) => boolean;
  /** Starts editing: a template is written out as rules. */
  startEditing: () => void;
  /** The rules are exactly what the editor would write itself: going back loses nothing. */
  equivalent: boolean;
  /** Back to the scoring the editor writes (one undo step). */
  backToStandard: () => void;
  /** Applies formula text to a row (a branch condition, or the expression of a Set / Look up). */
  setFormula: (u: string, text: string) => string | null;
  /** Puts an expression in a row as its whole formula (Function arguments, ADR 0049 point 2). */
  setExpr: (u: string, x: Expr) => boolean;
  /** Changes the target of a Set / Look up. */
  setTarget: (u: string, id: string) => void;
  edit: (change: (item: ItemDocument) => ItemDocument | null, key: string) => boolean;
}

export function useScoring(doc: Doc): Scoring {
  const { controller } = useShell();
  const ui = useScoringUi(doc.id);
  const rev = useRevision((r) => r.rev);
  const tr = useMemo(() => scoringTr(ui.lang), [ui.lang]);
  const item = useMemo(
    () => controller.page.currentItem(doc.id) as ItemDocument,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [controller, doc.id, doc.edits, rev],
  );
  const model = useMemo(() => buildModel(item, tr), [item, tr]);
  const sig = rpSignature(model.rp);
  const fromView = ui.rules !== null && ui.writtenSig === sig;
  const own = fromView ? (ui.rules as Rule[]) : model.rules;
  const showsTemplate = model.template !== undefined && own.length === 0;
  const rules = showsTemplate ? templateRules(model.template as string) : own;
  const editable = !showsTemplate && (ui.editing || model.form === 'custom');
  const patch = (change: Partial<ScoringDocUi>) => {
    useScoringStore.getState().patch(doc.id, change);
  };
  const say = (x: Expr) => sayExpr(x, model.env, tr);
  const announce = (text: string) => {
    controller.announce(text);
  };

  const edit = (change: (item: ItemDocument) => ItemDocument | null, key: string): boolean => {
    const ok = controller.page.editItem(doc.id, change, key);
    useRevision.getState().bump();
    return ok;
  };

  const commit = (next: Rule[], key = 'scoring-rules', extra: Partial<ScoringDocUi> = {}) => {
    edit((it) => withRules(it, next), key);
    const written = controller.page.currentItem(doc.id);
    const rpEl = written?.root.children.find(
      (c) => c.kind === 'element' && c.name === 'qti-response-processing',
    );
    patch({
      rules: next,
      writtenSig: rpSignature(rpEl && rpEl.kind === 'element' ? rpEl : undefined),
      ...extra,
    });
  };

  const apply = (outcome: OpOutcome, key: string): boolean => {
    if (isOpError(outcome)) {
      announce(tr(outcome.error, outcome.params));
      return false;
    }
    const collapsed = ui.collapsed.filter((u) => !(outcome.expand ?? []).includes(u));
    commit(outcome.rules, key, { selected: outcome.select, collapsed });
    if (outcome.notice) announce(tr(outcome.notice.key, outcome.notice.params));
    return true;
  };

  const startEditing = () => {
    const base = showsTemplate ? cloneRules(templateRules(model.template as string)) : own;
    // The highest score stays as it was, now as a MAXSCORE of the author (ADR 0034 decision 4).
    const total =
      showsTemplate && maxScoreOf(model.root) === undefined ? computedMaxScore(model.root) : null;
    if (total !== null)
      edit(
        (item) =>
          withRoot(item, (root) => {
            setMaxScore(root, total);
          }),
        'scoring-edit',
      );
    commit(base, 'scoring-edit', { editing: true });
    announce(s('nowCustom'));
  };

  const equivalent = (() => {
    if (!ui.editing && model.form !== 'custom') return false;
    const std = controller.page.standardScoring(doc.id);
    const rpEl = std?.root.children.find(
      (c): c is XmlElement => c.kind === 'element' && c.name === 'qti-response-processing',
    );
    if (!rpEl) return false;
    const template = rpEl.attributes['template'];
    const standard = template ? templateRules(template) : readRules(rpEl);
    return standard.length > 0 && deviation(rules, standard) === null;
  })();

  const backToStandard = () => {
    controller.page.restoreStandardScoring(doc.id, 'scoring-back');
    patch({ editing: false, rules: null, writtenSig: null, selected: [] });
    useRevision.getState().bump();
    announce(s('backDone'));
  };

  const setFormula = (u: string, text: string): string | null => {
    const next = cloneRules(rules);
    const loc = findByUid(next, u);
    if (!loc) return null;
    const holder =
      loc.branch ?? (loc.rule.t === 'set' || loc.rule.t === 'lookup' ? loc.rule : null);
    if (!holder || ('t' in holder && holder.t === 'else')) return null;
    const { expr, message } = checkFormulaText(model.env, tr, loc.rule, loc.branch, text, holder.x);
    if (expr) {
      holder.x = expr;
      delete holder.draft;
      delete holder.draftNew;
    } else {
      holder.draft = text;
    }
    commit(next, `scoring-formula-${u}`, { selected: [u] });
    return message;
  };

  const setExpr = (u: string, x: Expr): boolean => {
    const next = cloneRules(rules);
    const loc = findByUid(next, u);
    if (!loc) return false;
    const holder =
      loc.branch ?? (loc.rule.t === 'set' || loc.rule.t === 'lookup' ? loc.rule : null);
    if (!holder || ('t' in holder && holder.t === 'else')) return false;
    holder.x = x;
    delete holder.draft;
    delete holder.draftNew;
    commit(next, `scoring-expr-${u}`, { selected: [u] });
    return true;
  };

  const setTarget = (u: string, id: string) => {
    const next = cloneRules(rules);
    const loc = findByUid(next, u);
    if (!loc || (loc.rule.t !== 'set' && loc.rule.t !== 'lookup')) return;
    loc.rule.id = id;
    commit(next, `scoring-target-${u}`);
  };

  const run = (answers: Answers): ScoringRun =>
    runScoring(item, answers, editable || fromView ? { rules } : {});

  return {
    doc,
    item,
    model,
    ui,
    tr,
    rules,
    editable,
    patch,
    say,
    announce,
    run,
    commit,
    apply,
    startEditing,
    equivalent,
    backToStandard,
    setFormula,
    setExpr,
    setTarget,
    edit,
  };
}

export { printFormula };
