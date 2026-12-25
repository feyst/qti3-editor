import { allowedChildren, allowsChild, XINCLUDE_NAMESPACE } from '@qti3-editor/qti-model';
import type { Node as PMNode, ResolvedPos } from '@tiptap/pm/model';
import { FLOW_REASON, type FlowUse } from './flowUse';

/**
 * What may be inserted where (vlak.md section 2). `canInsert` only looks at the context of the
 * position; the command that inserts still checks the schema. A refusal carries the rule id of
 * `spec/rules/catalog.json` and an i18n key with the reason, which the menu shows under the
 * disabled item (and the status bar for a shortcut), plus an alternative when there is one.
 */

export type InsertKind =
  | 'blockInteraction'
  | 'inlineInteraction'
  | 'feedbackBlock'
  | 'rubricBlock'
  | 'formula'
  | 'image'
  | 'horizontalLine'
  /** An included file (`xi:include`): the XSD allows it in some places only (info§6.4.23). */
  | 'includeBlock'
  | 'includeInline'
  | 'include';

export type InsertRuleId = 'NEST-01' | 'SHOW-02' | 'RUBRIC-01';

/** English source texts of the reasons and alternatives (i18n keys `editor.page.insert.*`). */
export const INSERT_REASONS = {
  'editor.page.insert.reason.inQuote':
    'Questions and feedback cannot go inside a quote, figure or details block.',
  'editor.page.insert.reason.inQuestionPart':
    'Nothing can be inserted inside the text of a question or an answer except text, equations and pictures.',
  'editor.page.insert.reason.inFeedback':
    'Questions cannot go inside feedback or text that varies per student.',
  'editor.page.insert.reason.inRubric':
    'Instructions for a role can only hold text, not questions or feedback.',
  'editor.page.insert.reason.rubricNested':
    'Instructions for a role can only be placed on the page itself, not inside a list, table or section.',
  'editor.page.insert.reason.notHere':
    'The standard does not allow this here. It can go after the block you are in.',
  'editor.page.insert.reason.includeNotHere':
    'An included file cannot go here: the standard allows it in the text itself, in lists, tables, sections and answers, but not inside a quote, figure or details block.',
  'editor.page.insert.reason.includeInlineNotHere':
    'An included file cannot go here: the standard does not allow it inside a summary, inside text with a direction or inside ruby text.',
  'editor.page.insert.reason.inCaption': 'A summary can only hold text.',
  'editor.page.insert.reason.questionInCaption':
    'A question cannot go inside a caption: players show it in unpredictable ways. It can go after the table or figure.',
  'editor.page.insert.reason.formulaNotHere':
    'An equation cannot go inside a summary or inside text with a direction.',
  'editor.page.insert.reason.flowTestRubric':
    'Instructions for a role hold only text, pictures, equations and media, not questions, feedback or other instructions.',
  'editor.page.insert.reason.flowTestFeedback':
    'Test feedback holds only text, pictures, equations and media, not questions, feedback or instructions.',
  'editor.page.insert.reason.flowModalFeedback':
    'A pop-up holds only text, pictures, equations and media, not questions, feedback or instructions.',
  'editor.page.insert.reason.flowStimulus':
    'A shared text holds only text, pictures, equations, audio and video, not questions, feedback or instructions.',
  'editor.page.insert.reason.printedNotHere':
    'A value shown in the text shows a result of the test, so it goes in the text of instructions or test feedback, inside a paragraph.',
  'editor.page.insert.reason.printedNoOutcome': 'This test has no result of that name.',
  'editor.page.insert.alternative.afterQuote': 'Insert after the quote',
  'editor.page.insert.alternative.afterFigure': 'Insert after the figure',
  'editor.page.insert.alternative.afterDetails': 'Insert after the details block',
  'editor.page.insert.alternative.afterList': 'Insert after the list',
  'editor.page.insert.alternative.afterTable': 'Insert after the table',
  'editor.page.insert.alternative.afterSection': 'Insert after the section',
  'editor.page.insert.alternative.afterBlock': 'Insert after this block',
  'editor.page.insert.alternative.afterQuestion': 'Put the cursor after the question',
} as const;

export type InsertReasonKey = keyof typeof INSERT_REASONS;

export interface InsertAlternative {
  kind: 'afterBlock';
  reasonKey: InsertReasonKey;
  /** The node type (e.g. `blockquote`) after which the insertion can go. */
  block: string;
  /** Depth in the document of that block. */
  depth: number;
}

export type InsertCheck =
  | { ok: true }
  | {
      ok: false;
      ruleId: InsertRuleId;
      reasonKey: InsertReasonKey;
      alternative?: InsertAlternative;
    };

export interface InsertContext {
  /** The cursor is in a `qti-prompt` (design step 3: prompts are not nodes yet). */
  inPrompt?: boolean;
  /** The cursor is in a choice (`qti-simple-choice` and the like). */
  inChoice?: boolean;
  /** `make.gap` and the like work on the words of a text question: no refusal for being inside one. */
  inTextQuestionOk?: boolean;
  /** The page edits flow content without questions (test rubric, test feedback, stimulus). */
  flow?: FlowUse | null;
}

const FEEDBACK_LIKE = ['feedback_block', 'feedback_inline', 'template_block', 'template_inline'];
const QUOTE_ALTERNATIVE: Record<string, InsertReasonKey> = {
  blockquote: 'editor.page.insert.alternative.afterQuote',
  figure: 'editor.page.insert.alternative.afterFigure',
  details: 'editor.page.insert.alternative.afterDetails',
  list_item: 'editor.page.insert.alternative.afterList',
  bullet_list: 'editor.page.insert.alternative.afterList',
  ordered_list: 'editor.page.insert.alternative.afterList',
  table: 'editor.page.insert.alternative.afterTable',
  definition_description: 'editor.page.insert.alternative.afterList',
  table_cell: 'editor.page.insert.alternative.afterTable',
  table_header: 'editor.page.insert.alternative.afterTable',
  section_block: 'editor.page.insert.alternative.afterSection',
};

const refuse = (
  ruleId: InsertRuleId,
  reasonKey: InsertReasonKey,
  alternative?: InsertAlternative,
): InsertCheck => ({ ok: false, ruleId, reasonKey, ...(alternative ? { alternative } : {}) });

/** The outermost-to-innermost ancestors of a position, as `{ name, depth }`. */
function ancestors($pos: ResolvedPos): { name: string; depth: number }[] {
  const out: { name: string; depth: number }[] = [];
  for (let depth = $pos.depth; depth >= 0; depth -= 1)
    out.push({ name: $pos.node(depth).type.name, depth });
  return out;
}

/** The QTI element a ProseMirror node is written as, for the content models of the schema. */
function qtiNames(node: PMNode): string[] {
  switch (node.type.name) {
    case 'doc':
      return [];
    case 'paragraph':
    case 'gm_paragraph':
    case 'ht_paragraph':
      return ['p'];
    case 'heading':
      return [`h${String(node.attrs['level'] ?? 1)}`];
    case 'bullet_list':
      return ['ul'];
    case 'ordered_list':
      return ['ol'];
    case 'list_item':
      return ['li'];
    case 'table':
      return ['table'];
    case 'table_body':
      return ['tbody'];
    case 'table_row':
      return ['tr'];
    case 'table_cell':
      return ['td'];
    case 'table_header':
      return ['th'];
    case 'table_caption':
      return ['caption'];
    case 'definition_description':
      return ['dd'];
    case 'definition_term':
      return ['dt'];
    case 'section_block':
      return ['div'];
    case 'code_block':
      return ['pre'];
    case 'blockquote':
    case 'figure':
    case 'figcaption':
    case 'details':
    case 'summary':
    case 'ruby':
      return [node.type.name];
    case 'feedback_block':
      return ['qti-feedback-block', 'qti-content-body'];
    case 'template_block':
      return ['qti-template-block', 'qti-content-body'];
    case 'rubric_block':
      return ['qti-rubric-block', 'qti-content-body'];
    case 'feedback_inline':
      return ['qti-feedback-inline'];
    case 'template_inline':
      return ['qti-template-inline'];
    case 'hottext_interaction':
      return ['qti-hottext-interaction'];
    case 'gap_match_interaction':
      return ['qti-gap-match-interaction'];
    default:
      return [];
  }
}

const ITEM_ROOT = ['qti-assessment-item', 'qti-item-body'];
const INCLUDE = { name: 'include', ns: XINCLUDE_NAMESPACE } as const;

/** What the kinds of insertion are written as in the schema. */
const ELEMENT_OF = {
  blockInteraction: 'qti-choice-interaction',
  inlineInteraction: 'qti-text-entry-interaction',
  feedbackBlock: 'qti-feedback-block',
  rubricBlock: 'qti-rubric-block',
} as const;

/** The path of element names from the item to the node at `depth` of the position (inclusive). */
function pathTo($pos: ResolvedPos, depth: number, extra: readonly string[] = []): string[] {
  const out = [...ITEM_ROOT];
  for (let d = 1; d <= depth; d += 1) out.push(...qtiNames($pos.node(d)));
  return [...out, ...extra];
}

/** Whether the schema lets `child` stand directly in the element at the end of `path`. */
function accepts(path: readonly string[], child: string | typeof INCLUDE): boolean {
  // A path the tables do not know (an object of ours): ask by the name of the last element.
  if (allowedChildren(path).length === 0) {
    const last = path[path.length - 1];
    return last === undefined ? true : allowsChild(last, child);
  }
  return allowsChild(path, child);
}

type Walk =
  | { ok: true }
  | { ok: false; blocker: { name: string; depth: number } | undefined; atText: boolean };

/**
 * Where a block goes: into the nearest container (not a paragraph or other line of text) that the
 * schema lets hold it. The block cannot go here when that container does not take it; it can go
 * after the container (`blocker`) that stands in an element that does. The text of a hottext or
 * gap match question is passed: a block goes after the question.
 */
function blockWalk($pos: ResolvedPos, child: string | typeof INCLUDE, direction: boolean): Walk {
  const atText = $pos.parent.type.name === 'summary';
  if (direction) return { ok: false, blocker: undefined, atText };
  const containers: number[] = [];
  for (let d = $pos.depth; d >= 0; d -= 1) {
    const node = $pos.node(d);
    if (node.isTextblock) continue;
    if (node.type.name === 'hottext_interaction' || node.type.name === 'gap_match_interaction')
      continue;
    containers.push(d);
  }
  const first = containers[0];
  if (first === undefined || accepts(pathTo($pos, first), child)) return { ok: true };
  for (const d of containers) {
    if (!accepts(pathTo($pos, d), child)) continue;
    const next = containers[containers.indexOf(d) - 1];
    return {
      ok: false,
      blocker: next === undefined ? undefined : { name: $pos.node(next).type.name, depth: next },
      atText,
    };
  }
  const outer = containers[containers.length - 2];
  return {
    ok: false,
    blocker: outer === undefined ? undefined : { name: $pos.node(outer).type.name, depth: outer },
    atText,
  };
}

/** Whether the element at `depth` of the position may hold this block element (info§5). */
export function canHoldBlock($pos: ResolvedPos, depth: number, child: string): boolean {
  return accepts(pathTo($pos, depth), child);
}

export function canInsert(
  kind: InsertKind,
  $pos: ResolvedPos,
  context: InsertContext = {},
): InsertCheck {
  const chain = ancestors($pos);
  const names = chain.map((a) => a.name);
  const has = (n: string) => names.includes(n);
  const directionMark = $pos.marks().some((m) => m.type.name === 'bdi' || m.type.name === 'bdo');
  const after = (
    hit: { name: string; depth: number } | undefined,
  ): InsertAlternative | undefined => {
    if (!hit) return undefined;
    return {
      kind: 'afterBlock',
      reasonKey: QUOTE_ALTERNATIVE[hit.name] ?? 'editor.page.insert.alternative.afterBlock',
      block: hit.name,
      depth: hit.depth,
    };
  };
  const inlineExtra = (): string[] =>
    $pos
      .marks()
      .flatMap((m) => (m.type.name === 'bdi' || m.type.name === 'bdo' ? [m.type.name] : []));
  /** The line of text at the position takes this child (inline kinds). */
  const inlineFits = (child: string | typeof INCLUDE): boolean =>
    $pos.parent.inlineContent && accepts(pathTo($pos, $pos.depth, inlineExtra()), child);
  /** A block of this kind: the walk above, as a check with its reason and alternative. */
  const blockCheck = (
    child: string | typeof INCLUDE,
    ruleId: InsertRuleId,
    reasonKey: InsertReasonKey,
  ): InsertCheck => {
    const w = blockWalk($pos, child, directionMark);
    if (w.ok) return { ok: true };
    const inQuote =
      w.blocker !== undefined && ['blockquote', 'figure', 'details'].includes(w.blocker.name);
    return refuse(
      ruleId,
      w.atText
        ? 'editor.page.insert.reason.inCaption'
        : inQuote || directionMark
          ? reasonKey
          : 'editor.page.insert.reason.notHere',
      after(w.blocker),
    );
  };

  if (kind === 'image') return { ok: true };
  if (kind === 'horizontalLine')
    return blockCheck('hr', 'NEST-01', 'editor.page.insert.reason.notHere');
  // ADR 0068: the XSD lets a caption hold a question, but players show it unpredictably and a teacher never means it.
  if (
    (kind === 'blockInteraction' || kind === 'inlineInteraction') &&
    (has('table_caption') || has('figcaption'))
  ) {
    return refuse('NEST-01', 'editor.page.insert.reason.questionInCaption');
  }
  if (kind === 'include' || kind === 'includeBlock' || kind === 'includeInline') {
    const block = (): InsertCheck =>
      blockCheck(INCLUDE, 'NEST-01', 'editor.page.insert.reason.includeNotHere');
    const inline = (): InsertCheck =>
      inlineFits(INCLUDE)
        ? { ok: true }
        : refuse('NEST-01', 'editor.page.insert.reason.includeInlineNotHere');
    if (kind === 'includeBlock') return block();
    if (kind === 'includeInline') return inline();
    // Without a choice of block or inline yet (the menu): fine when either can stand here.
    const b = block();
    return b.ok ? b : inline().ok ? { ok: true } : b;
  }
  // Flow content has no questions, feedback or instructions: one sentence per use.
  if (context.flow && kind !== 'formula') {
    return refuse(
      kind === 'rubricBlock' ? 'RUBRIC-01' : kind === 'feedbackBlock' ? 'SHOW-02' : 'NEST-01',
      FLOW_REASON[context.flow],
    );
  }
  if (kind === 'formula') {
    if (has('summary') || directionMark || $pos.parent.type.name === 'ruby') {
      return refuse('NEST-01', 'editor.page.insert.reason.formulaNotHere');
    }
    return { ok: true };
  }

  const isRubric = kind === 'rubricBlock';
  // The text of a gap match or hottext question is the question: a second interaction inside it
  // would share its response identifier. It can go after the question instead.
  const textQuestion = chain.find(
    (a) => a.name === 'hottext_interaction' || a.name === 'gap_match_interaction',
  );
  // (A block interaction goes after the question, so only what goes into the text is refused.)
  if (textQuestion && kind === 'inlineInteraction' && !context.inTextQuestionOk) {
    return refuse('NEST-01', 'editor.page.insert.reason.inQuestionPart', {
      kind: 'afterBlock',
      reasonKey: 'editor.page.insert.alternative.afterQuestion',
      block: textQuestion.name,
      depth: textQuestion.depth,
    });
  }
  if (context.inPrompt || context.inChoice) {
    // In a prompt or an answer the schema decides: text and objects, but no question.
    const part = context.inPrompt ? 'qti-prompt' : 'qti-simple-choice';
    const path = ['qti-assessment-item', 'qti-item-body', 'qti-choice-interaction', part];
    if (!allowsChild(path, ELEMENT_OF[kind])) {
      return refuse(
        isRubric ? 'RUBRIC-01' : 'NEST-01',
        'editor.page.insert.reason.inQuestionPart',
        {
          kind: 'afterBlock',
          reasonKey: 'editor.page.insert.alternative.afterQuestion',
          block: 'interaction',
          depth: 0,
        },
      );
    }
    return { ok: true };
  }
  if (has('rubric_block')) {
    return refuse('RUBRIC-01', 'editor.page.insert.reason.inRubric');
  }
  // Feedback may stand in feedback and in template content (FeedbackContentBodyDType,
  // TemplateBlockContentBodyDType); SHOW-02 is about questions. Not inside words of feedback.
  if (kind === 'feedbackBlock' && !has('feedback_inline') && !has('template_inline')) {
    if (FEEDBACK_LIKE.some(has)) {
      return blockCheck(ELEMENT_OF[kind], 'SHOW-02', 'editor.page.insert.reason.inFeedback');
    }
  }
  if (FEEDBACK_LIKE.some(has)) {
    return isRubric
      ? refuse('RUBRIC-01', 'editor.page.insert.reason.rubricNested')
      : refuse('SHOW-02', 'editor.page.insert.reason.inFeedback');
  }
  if (kind === 'inlineInteraction') {
    if (inlineFits(ELEMENT_OF[kind]) && !directionMark) return { ok: true };
    const html = chain.find((a) => ['blockquote', 'figure', 'details'].includes(a.name));
    return refuse(
      'NEST-01',
      html || directionMark
        ? 'editor.page.insert.reason.inQuote'
        : 'editor.page.insert.reason.notHere',
      after(html),
    );
  }
  return blockCheck(
    ELEMENT_OF[kind],
    isRubric ? 'RUBRIC-01' : 'NEST-01',
    isRubric ? 'editor.page.insert.reason.rubricNested' : 'editor.page.insert.reason.inQuote',
  );
}
