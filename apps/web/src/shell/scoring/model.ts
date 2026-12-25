import {
  answerOptionsOf,
  RULE_OPS_TEXTS,
  SCORING_PROBLEM_TEXTS,
  SCORING_TEXTS,
  envOf,
  formOf,
  readDeclarations,
  readRules,
  rpElement,
  setResponseProcessing,
  type AnswerOption,
  type Declaration,
  type ExprEnv,
  type ScoringRule as Rule,
  type ScoringForm,
  type Tr,
} from '@qti3-editor/editor';
import type { ItemDocument, XmlElement, XmlNode } from '@qti3-editor/qti-model';
import { parseXsBoolean } from '@qti3-editor/qti-model';
import { i18n } from '../../i18n';

/** One question of the item (an interaction with a response declaration), in document order. */
export interface Question {
  n: number;
  /** Response identifier. */
  id: string;
  /** `choice`, `text-entry`, ... (the interaction without `qti-` and `-interaction`). */
  kind: string;
  prompt: string;
  decl: Declaration;
  /**
   * Answer options (choice-like interactions): identifier and text. An area on a picture without
   * a name has empty text and its number (`area`), so Try scoring can call it "Area 2".
   */
  options: { id: string; text: string; area?: number }[];
  /**
   * The pairs a student can make (match, gap match, associate; `answerOptionsOf`), for a pair
   * answer (`pair`, `directedPair`); otherwise empty. Try scoring offers these in teacher words.
   */
  pairs: AnswerOption[];
  /** Every `identifier` in the interaction: what an answer of identifiers may use. */
  known: string[];
  /**
   * The text on the button of a `qti-end-attempt-interaction` (info§5.45): a button is no question
   * a student answers, so it has its own numbers (`n` counts buttons) and gives no points
   * (walkthrough adaptive K1). Undefined for a question.
   */
  button?: string;
}

export interface ScoringModel {
  root: XmlElement;
  decls: Declaration[];
  questions: Question[];
  form: ScoringForm;
  adaptive: boolean;
  /** The `qti-response-processing` as it is in the item (undefined: none). */
  rp: XmlElement | undefined;
  template: string | undefined;
  templateLocation: string | undefined;
  /** The rules as read from the item (drafts are not in the item). */
  rules: Rule[];
  env: ExprEnv;
}

const OPTION = new Set(['qti-simple-choice', 'qti-inline-choice', 'qti-hottext']);

const elementsIn = (el: XmlElement): XmlElement[] =>
  el.children.filter((c): c is XmlElement => c.kind === 'element');

const textOf = (n: XmlNode): string =>
  n.kind === 'text' ? n.value : n.kind === 'element' ? n.children.map(textOf).join('') : '';

function walk(el: XmlElement, visit: (e: XmlElement) => void): void {
  visit(el);
  for (const c of elementsIn(el)) walk(c, visit);
}

export function questionsOf(root: XmlElement, decls: readonly Declaration[]): Question[] {
  const out: Question[] = [];
  walk(root, (e) => {
    const id = e.attributes['response-identifier'];
    if (id === undefined || !e.name.endsWith('-interaction')) return;
    const decl = decls.find((d) => d.kind === 'response' && d.id === id);
    if (!decl || out.some((q) => q.id === id)) return;
    const options: Question['options'] = [];
    const known: string[] = [];
    let areas = 0;
    walk(e, (o) => {
      const oid = o.attributes['identifier'];
      if (oid !== undefined && o !== e) known.push(oid);
      if (oid !== undefined && OPTION.has(o.name))
        options.push({ id: oid, text: textOf(o).replace(/\s+/g, ' ').trim() });
      // Hotspot and graphic order: the areas are the answers (info§5.67 qti-hotspot-choice).
      if (oid !== undefined && o.name === 'qti-hotspot-choice') {
        areas += 1;
        const label = (o.attributes['hotspot-label'] ?? '').trim();
        options.push(label ? { id: oid, text: label } : { id: oid, text: '', area: areas });
      }
    });
    const isPair = decl.baseType === 'pair' || decl.baseType === 'directedPair';
    const prompt = elementsIn(e).find((c) => c.name === 'qti-prompt');
    const button = e.name === 'qti-end-attempt-interaction';
    out.push({
      n: out.filter((q) => (q.button !== undefined) === button).length + 1,
      id,
      kind: e.name.replace(/^qti-|-interaction$/g, ''),
      prompt: prompt ? textOf(prompt).replace(/\s+/g, ' ').trim() : '',
      decl,
      options,
      pairs: isPair ? (answerOptionsOf(e) ?? []) : [],
      known,
      ...(button ? { button: (e.attributes['title'] ?? '').trim() || id } : {}),
    });
  });
  return out;
}

export function buildModel(item: ItemDocument, tr: Tr): ScoringModel {
  const root = item.root;
  const decls = readDeclarations(root);
  const questions = questionsOf(root, decls);
  const rp = elementsIn(root).find((c) => c.name === 'qti-response-processing');
  return {
    root,
    decls,
    questions,
    form: formOf(
      root.children,
      questions.map((q) => q.id),
    ),
    adaptive: parseXsBoolean(root.attributes['adaptive']) === true,
    rp,
    template: rp?.attributes['template'],
    templateLocation: rp?.attributes['template-location'],
    rules: readRules(rp),
    env: envOf(root, tr),
  };
}

/** The item with a new response processing (null removes it); the body and all else stay. */
export function withRules(
  item: ItemDocument,
  rules: readonly Rule[],
  template?: string,
  templateLocation?: string,
): ItemDocument {
  const root = { ...item.root, children: [...item.root.children] };
  const written = rules.length > 0 || template !== undefined;
  setResponseProcessing(root, written ? rpElement(rules, template, templateLocation) : null);
  return { ...item, root };
}

/**
 * The item with changed declarations; `change` works on a copy of the root. The parts outside the
 * body are copied deeply: `writeDeclaration` and `setMaxScore` change elements in place, and the
 * item before the change is the undo step of the scoring view.
 */
export function withRoot(item: ItemDocument, change: (root: XmlElement) => void): ItemDocument {
  const root = {
    ...item.root,
    children: item.root.children.map((c) =>
      c.kind === 'element' && c.name !== 'qti-item-body' ? structuredClone(c) : c,
    ),
  };
  change(root);
  return { ...item, root };
}

/** Signature of an RP element, to see whether the item changed behind the view's back. */
export const rpSignature = (rp: XmlElement | undefined): string => (rp ? JSON.stringify(rp) : '');

/** The language of the sentences about scoring rules: a language code. */
export type SayLang = string;

const fill = (s: string, p?: Record<string, string | number>): string =>
  s.replace(/\{(\w+)\}/g, (_m, k: string) => String(p?.[k] ?? ''));

export const EN: Record<string, string> = {
  ...SCORING_TEXTS,
  ...RULE_OPS_TEXTS,
  ...SCORING_PROBLEM_TEXTS,
};

/** The sentences of a language: the `scoring` namespace, loaded with the app's language. */
const sentences = (lang: SayLang) =>
  i18n.getResourceBundle(lang, 'scoring') as Readonly<Record<string, string>> | undefined;

/** The translator of the scoring language (sentences, function names, problems of rules). */
export const scoringTr =
  (lang: SayLang): Tr =>
  (key, params) =>
    fill(sentences(lang)?.[key] ?? EN[key] ?? key, params);

/** The language the app shows, for the sentences of scoring rules. */
export const appSayLang = (): SayLang => i18n.language;

/** The scoring translator of the app's language, for messages that have no language choice. */
export const appTr: Tr = (key, params) => scoringTr(appSayLang())(key, params);
