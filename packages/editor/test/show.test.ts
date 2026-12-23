import type { Node as PMNode } from '@tiptap/pm/model';
import { describe, expect, it } from 'vitest';
import {
  AUTHOR,
  deriveSituations,
  hiddenBlocks,
  isBlockVisible,
  defaultConditionOf,
  SHOW_TEXTS,
  situationLabelKey,
  STUDENT_BEFORE,
  type Situation,
} from '../src/page/show';
import { schema } from '../src/page/schema';
import { nodeType } from '../src/page/schemaAccess';

const para = (t = 'x') => nodeType('paragraph').create(null, schema.text(t));
const interaction = () =>
  nodeType('interaction').create({ xml: { kind: 'element', name: 'qti-choice-interaction' } });
const feedback = (identifier: string, outcome = 'FEEDBACK', show: 'show' | 'hide' = 'show') =>
  nodeType('feedback_block').create(
    { 'outcome-identifier': outcome, identifier, 'show-hide': show },
    para('fb'),
  );
const rubric = (view: string) =>
  nodeType('rubric_block').create({ view, use: 'instructions' }, para('rb'));
const doc = (...c: PMNode[]) => nodeType('doc').create(null, c);
const ctx = { questionOf: (o: string) => ({ FEEDBACK1: '1', FEEDBACK2: '2' })[o] ?? null };
const keys = (d: PMNode) => deriveSituations(d, ctx).map((s) => s.key);
const student = (state: 'wrong' | 'right', question: string): Situation => ({
  kind: 'student',
  key: `student:${state}:${question}`,
  state,
  question,
});

describe('deriveSituations', () => {
  it('always offers Student, also for an item without question, feedback or rubric', () => {
    expect(keys(doc(para()))).toEqual(['author', 'student:before']);
  });
  it('has Student before answering when there is a question', () => {
    expect(keys(doc(para(), interaction()))).toEqual(['author', 'student:before']);
  });
  it('adds wrong/right per question and drops duplicates', () => {
    const d = doc(
      interaction(),
      feedback('WRONG', 'FEEDBACK2'),
      feedback('CORRECT', 'FEEDBACK2'),
      feedback('WRONG', 'FEEDBACK2'),
      feedback('WRONG', 'FEEDBACK1'),
    );
    expect(keys(d)).toEqual([
      'author',
      'student:before',
      'student:wrong:2',
      'student:right:2',
      'student:wrong:1',
    ]);
  });
  it('a custom outcome value adds no situation', () => {
    expect(keys(doc(interaction(), feedback('HINT_3')))).toEqual(['author', 'student:before']);
  });
  it('adds role situations only for views that occur, never Scorer without a rubric', () => {
    expect(keys(doc(para(), rubric('candidate')))).toEqual(['author', 'student:before']);
    expect(keys(doc(para(), rubric('scorer tutor')))).toEqual([
      'author',
      'student:before',
      'role:scorer',
      'role:tutor',
    ]);
    expect(keys(doc(rubric('proctor testConstructor')))).toEqual([
      'author',
      'student:before',
      'role:invigilator',
      'role:testConstructor',
    ]);
  });
  it('knows labels', () => {
    expect(situationLabelKey(student('wrong', '2'))).toEqual({
      key: 'editor.page.show.situation.studentWrong',
      params: { question: '2' },
    });
    expect(situationLabelKey(STUDENT_BEFORE).key).toBe('editor.page.show.situation.studentBefore');
    for (const key of Object.keys(SHOW_TEXTS))
      expect(key.startsWith('editor.page.show.')).toBe(true);
  });
});

describe('isBlockVisible: feedback', () => {
  const wrong2 = feedback('WRONG', 'FEEDBACK2');
  const right2 = feedback('CORRECT', 'FEEDBACK2');
  it('Author sees everything', () => {
    expect(isBlockVisible(wrong2, AUTHOR, ctx)).toBe(true);
  });
  it('show: visible when the condition of its own question holds', () => {
    expect(isBlockVisible(wrong2, student('wrong', '2'), ctx)).toBe(true);
    expect(isBlockVisible(wrong2, student('right', '2'), ctx)).toBe(false);
    expect(isBlockVisible(right2, student('right', '2'), ctx)).toBe(true);
    expect(isBlockVisible(wrong2, STUDENT_BEFORE, ctx)).toBe(false);
  });
  it('other questions count as not answered', () => {
    expect(isBlockVisible(wrong2, student('wrong', '1'), ctx)).toBe(false);
  });
  it('hide: visible when the condition does not hold', () => {
    const hideWrong = feedback('WRONG', 'FEEDBACK2', 'hide');
    expect(isBlockVisible(hideWrong, STUDENT_BEFORE, ctx)).toBe(true);
    expect(isBlockVisible(hideWrong, student('wrong', '2'), ctx)).toBe(false);
    expect(isBlockVisible(hideWrong, student('right', '2'), ctx)).toBe(true);
  });
  it('custom outcome value: hidden in student and role situations', () => {
    expect(isBlockVisible(feedback('HINT'), STUDENT_BEFORE, ctx)).toBe(false);
    expect(isBlockVisible(feedback('HINT'), student('wrong', '1'), ctx)).toBe(false);
  });
  it('always hidden in a role situation', () => {
    expect(isBlockVisible(wrong2, { kind: 'role', key: 'role:scorer', role: 'scorer' }, ctx)).toBe(
      false,
    );
  });
  it('the app can say what a block waits for', () => {
    const custom = { ...ctx, conditionOf: () => 'right' as const };
    expect(isBlockVisible(feedback('HINT', 'FEEDBACK1'), student('right', '1'), custom)).toBe(true);
  });
});

describe('isBlockVisible: rubric', () => {
  const scorer: Situation = { kind: 'role', key: 'role:scorer', role: 'scorer' };
  it('is shown to the roles in its view', () => {
    expect(isBlockVisible(rubric('scorer tutor'), scorer)).toBe(true);
    expect(isBlockVisible(rubric('tutor'), scorer)).toBe(false);
    expect(
      isBlockVisible(rubric('proctor'), {
        kind: 'role',
        key: 'role:invigilator',
        role: 'invigilator',
      }),
    ).toBe(true);
  });
  it('students only see candidate rubrics', () => {
    expect(isBlockVisible(rubric('candidate'), STUDENT_BEFORE)).toBe(true);
    expect(isBlockVisible(rubric('scorer'), STUDENT_BEFORE)).toBe(false);
  });
  it('author sees all', () => {
    expect(isBlockVisible(rubric('scorer'), AUTHOR)).toBe(true);
  });
});

describe('hiddenBlocks', () => {
  const d = doc(
    para('intro'),
    interaction(),
    feedback('WRONG', 'FEEDBACK2'),
    feedback('CORRECT', 'FEEDBACK2'),
    rubric('scorer'),
  );
  it('is empty in Author', () => {
    expect(hiddenBlocks(d, AUTHOR, ctx)).toEqual([]);
  });
  it('lists hidden blocks with position and reason', () => {
    const hidden = hiddenBlocks(d, student('wrong', '2'), ctx);
    expect(hidden.map((h) => h.node.type.name)).toEqual(['feedback_block', 'rubric_block']);
    expect(hidden[0]).toMatchObject({
      reasonKey: 'editor.page.show.notShown.feedback',
      params: { question: '2', condition: 'right' },
      inline: false,
    });
    const first = hidden[0];
    expect(first ? d.nodeAt(first.pos) : null).toBe(first?.node);
    expect(hidden[1]?.reasonKey).toBe('editor.page.show.notShown.rubric');
  });
  it('hides feedback inside text as an inline entry', () => {
    const inline = doc(
      nodeType('paragraph').create(
        null,
        nodeType('feedback_inline').create(
          { 'outcome-identifier': 'FEEDBACK1', identifier: 'WRONG' },
          schema.text('hmm'),
        ),
      ),
    );
    const hidden = hiddenBlocks(inline, STUDENT_BEFORE, ctx);
    expect(hidden).toHaveLength(1);
    expect(hidden[0]?.inline).toBe(true);
  });
  it('reports a hidden block once, not what is inside it', () => {
    const nested = doc(
      nodeType('feedback_block').create(
        { identifier: 'WRONG', 'outcome-identifier': 'FEEDBACK1' },
        nodeType('blockquote').create(null, para()),
      ),
    );
    expect(hiddenBlocks(nested, STUDENT_BEFORE, ctx)).toHaveLength(1);
  });
  it('custom conditions get their own message', () => {
    expect(hiddenBlocks(doc(feedback('HINT')), STUDENT_BEFORE, ctx)[0]?.reasonKey).toBe(
      'editor.page.show.notShown.feedbackCustom',
    );
  });
});

describe('defaultConditionOf: the marks of ADR 0029 section 2b', () => {
  it('reads <R>_RIGHT and <R>_WRONG, and nothing for <R>_EMPTY or a name of its own', () => {
    expect(defaultConditionOf('RESPONSE_RIGHT')).toBe('right');
    expect(defaultConditionOf('RESPONSE_2_WRONG')).toBe('wrong');
    expect(defaultConditionOf('RESPONSE_EMPTY')).toBeNull();
    expect(defaultConditionOf('hint')).toBeNull();
    expect(defaultConditionOf('correct')).toBe('right');
  });
});
