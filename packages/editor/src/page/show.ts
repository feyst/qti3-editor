import type { Node as PMNode } from '@tiptap/pm/model';

/**
 * Show situations (vlak.md section 8). A situation is a way of looking at the page: the author
 * sees everything; a student sees what the feedback and rubric rules let through; a role (scorer,
 * tutor, ...) sees the rubric blocks meant for it. Nothing here changes the document: the page
 * hides blocks with decorations, derived from `hiddenBlocks`.
 */

export type AnswerState = 'wrong' | 'right' | 'none';
export type Role = 'scorer' | 'tutor' | 'invigilator' | 'testConstructor';

export type Situation =
  | { kind: 'author'; key: 'author' }
  | { kind: 'student'; key: string; state: AnswerState; question: string | null }
  | { kind: 'role'; key: string; role: Role };

export const AUTHOR: Situation = { kind: 'author', key: 'author' };
export const STUDENT_BEFORE: Situation = {
  kind: 'student',
  key: 'student:before',
  state: 'none',
  question: null,
};

/** English source texts (i18n keys `editor.page.show.*`). */
export const SHOW_TEXTS = {
  'editor.page.show.situation.author': 'Author (everything)',
  'editor.page.show.situation.studentBefore': 'Student · before answering',
  'editor.page.show.situation.studentWrong': 'Student · question {{question}} answered wrong',
  'editor.page.show.situation.studentRight': 'Student · question {{question}} answered right',
  'editor.page.show.situation.scorer': 'Scorer',
  'editor.page.show.situation.tutor': 'Tutor',
  'editor.page.show.situation.invigilator': 'Invigilator',
  'editor.page.show.situation.testConstructor': 'Test constructor',
  'editor.page.show.notShown.feedback':
    'Not shown in this situation: feedback, shown when the answer to question {{question}} is {{condition}}.',
  'editor.page.show.notShown.feedbackCustom':
    'Not shown in this situation: feedback with its own condition.',
  'editor.page.show.notShown.rubric': 'Not shown in this situation: instructions for {{views}}.',
} as const;

export type ShowTextKey = keyof typeof SHOW_TEXTS;

export function situationLabelKey(s: Situation): {
  key: ShowTextKey;
  params: Record<string, string>;
} {
  switch (s.kind) {
    case 'author':
      return { key: 'editor.page.show.situation.author', params: {} };
    case 'student':
      if (s.state === 'none')
        return { key: 'editor.page.show.situation.studentBefore', params: {} };
      return {
        key:
          s.state === 'wrong'
            ? 'editor.page.show.situation.studentWrong'
            : 'editor.page.show.situation.studentRight',
        params: { question: s.question ?? '' },
      };
    case 'role':
      return { key: `editor.page.show.situation.${s.role}`, params: {} };
  }
}

export interface ShowContext {
  /** The question (any stable label, e.g. its number) an outcome belongs to. */
  questionOf?: (outcomeIdentifier: string) => string | null;
  /**
   * What a feedback block waits for: `wrong` or `right`, or `null` for a custom outcome value.
   * The default reads the identifier (`WRONG`, `INCORRECT`, `CORRECT`, `RIGHT`, ...).
   */
  conditionOf?: (identifier: string, outcomeIdentifier: string) => 'wrong' | 'right' | null;
}

export function defaultConditionOf(identifier: string): 'wrong' | 'right' | null {
  const id = identifier.toLowerCase();
  // The marks of ADR 0029 section 2b: `<R>_RIGHT` and `<R>_WRONG`.
  if (/.+_wrong$/.test(id)) return 'wrong';
  if (/.+_right$/.test(id)) return 'right';
  if (/^(wrong|incorrect|false|fout|onjuist)/.test(id)) return 'wrong';
  if (/^(right|correct|true|goed|juist)/.test(id)) return 'right';
  return null;
}

const str = (node: PMNode, key: string): string | null =>
  (node.attrs[key] as string | null | undefined) ?? null;

const isFeedback = (n: PMNode) =>
  n.type.name === 'feedback_block' || n.type.name === 'feedback_inline';
const isRubric = (n: PMNode) => n.type.name === 'rubric_block';
const isInteraction = (n: PMNode) =>
  n.type.name === 'interaction' ||
  n.type.name === 'interaction_inline' ||
  n.type.name === 'gap_match_interaction' ||
  n.type.name === 'hottext_interaction';

const ROLE_BY_VIEW: Record<string, Role> = {
  scorer: 'scorer',
  tutor: 'tutor',
  proctor: 'invigilator',
  testConstructor: 'testConstructor',
};
const ROLE_ORDER: readonly Role[] = ['scorer', 'tutor', 'invigilator', 'testConstructor'];

const viewsOf = (rubric: PMNode): string[] =>
  (str(rubric, 'view') ?? '').split(/\s+/).filter(Boolean);

interface FeedbackInfo {
  question: string | null;
  condition: 'wrong' | 'right' | null;
  show: boolean;
}

function feedbackInfo(node: PMNode, ctx: ShowContext): FeedbackInfo {
  const outcome = str(node, 'outcome-identifier') ?? '';
  const identifier = str(node, 'identifier') ?? '';
  return {
    question: ctx.questionOf ? ctx.questionOf(outcome) : null,
    condition: ctx.conditionOf
      ? ctx.conditionOf(identifier, outcome)
      : defaultConditionOf(identifier),
    show: (str(node, 'show-hide') ?? 'show') !== 'hide',
  };
}

/**
 * The situations of an item, in the order of the list: Author; Student before answering when
 * there is a question; Student answered wrong/right per feedback condition (duplicates dropped;
 * "not answered" is the same as "before answering"); Scorer, Tutor, Invigilator and Test
 * constructor for the views that occur in a rubric (no Scorer without a rubric for it).
 */
export function deriveSituations(doc: PMNode, ctx: ShowContext = {}): Situation[] {
  const out: Situation[] = [AUTHOR];
  const seen = { question: false };
  const student: Situation[] = [];
  const roles = new Set<Role>();
  doc.descendants((node) => {
    if (isInteraction(node)) seen.question = true;
    if (isFeedback(node)) {
      const { question, condition } = feedbackInfo(node, ctx);
      if (condition) {
        const key = `student:${condition}:${question ?? ''}`;
        if (!student.some((s) => s.key === key))
          student.push({ kind: 'student', key, state: condition, question });
      }
    }
    if (isRubric(node)) {
      for (const view of viewsOf(node)) {
        const role = ROLE_BY_VIEW[view];
        if (role) roles.add(role);
      }
    }
    return true;
  });
  if (seen.question) out.push(STUDENT_BEFORE);
  out.push(...student);
  for (const role of ROLE_ORDER)
    if (roles.has(role)) out.push({ kind: 'role', key: `role:${role}`, role });
  return out;
}

/**
 * Whether a block is shown in a situation. Only feedback and rubric blocks can be hidden.
 * - Feedback, student: the state of its own question is wrong, right, or none (other questions
 *   count as none). `show` shows the block when its condition holds, `hide` when it does not. A
 *   custom condition counts as not holding... and is hidden in every student and role situation.
 * - Feedback, role: always hidden.
 * - Rubric: shown when its `view` has the role; for a student only with `candidate`.
 */
export function isBlockVisible(node: PMNode, situation: Situation, ctx: ShowContext = {}): boolean {
  if (situation.kind === 'author') return true;
  if (isFeedback(node)) {
    if (situation.kind === 'role') return false;
    const { question, condition, show } = feedbackInfo(node, ctx);
    if (condition === null) return false;
    const own: AnswerState =
      situation.question !== null && situation.question === question ? situation.state : 'none';
    const holds = own === condition;
    return show ? holds : !holds;
  }
  if (isRubric(node)) {
    const views = viewsOf(node);
    if (situation.kind === 'student') return views.includes('candidate');
    return views.some((v) => ROLE_BY_VIEW[v] === situation.role);
  }
  return true;
}

export interface HiddenBlock {
  pos: number;
  node: PMNode;
  inline: boolean;
  reasonKey: ShowTextKey;
  params: Record<string, string>;
}

/**
 * The blocks to replace by one button line outside Author (vlak.md section 8). A hidden block
 * hides what it holds; nothing inside it is reported again.
 */
export function hiddenBlocks(
  doc: PMNode,
  situation: Situation,
  ctx: ShowContext = {},
): HiddenBlock[] {
  if (situation.kind === 'author') return [];
  const out: HiddenBlock[] = [];
  doc.descendants((node, pos) => {
    if (!isFeedback(node) && !isRubric(node)) return true;
    if (isBlockVisible(node, situation, ctx)) return true;
    out.push({ pos, node, inline: node.isInline, ...reason(node, ctx) });
    return false;
  });
  return out;
}

function reason(node: PMNode, ctx: ShowContext): Pick<HiddenBlock, 'reasonKey' | 'params'> {
  if (isRubric(node)) {
    return {
      reasonKey: 'editor.page.show.notShown.rubric',
      params: { views: viewsOf(node).join(', ') },
    };
  }
  const { question, condition } = feedbackInfo(node, ctx);
  if (!condition) return { reasonKey: 'editor.page.show.notShown.feedbackCustom', params: {} };
  return {
    reasonKey: 'editor.page.show.notShown.feedback',
    params: { question: question ?? '', condition },
  };
}
