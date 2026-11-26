import type { Doc } from './store';

export type ProblemSeverity = 'error' | 'warning' | 'note';

/** Where activating a problem moves focus. */
export type ProblemTarget =
  | { kind: 'markCorrect'; answerId: string }
  | { kind: 'field'; fieldId: string }
  | { kind: 'control'; controlId: string; tab: 'properties' | 'item' };

export interface Problem {
  readonly id: string;
  readonly severity: ProblemSeverity;
  readonly messageKey:
    | 'problems.noCorrect'
    | 'problems.emptyPrompt'
    | 'problems.emptyAnswer'
    | 'problems.titleMissing';
  readonly placeKey:
    | 'problems.noCorrectPlace'
    | 'problems.emptyPromptPlace'
    | 'problems.emptyAnswerPlace'
    | 'problems.titleMissingPlace';
  readonly params?: { letter: string };
  readonly target: ProblemTarget;
}

/**
 * Problems of a document (schil.md section 8). Empty fields count only after the user has
 * left them; "no correct answer" counts at once, because it points at the next step.
 */
export function computeProblems(doc: Doc): Problem[] {
  const problems: Problem[] = [];
  const q = doc.question;
  if (q) {
    if (q.prompt.trim() === '' && doc.touched['prompt']) {
      problems.push({
        id: 'prompt-empty',
        severity: 'warning',
        messageKey: 'problems.emptyPrompt',
        placeKey: 'problems.emptyPromptPlace',
        target: { kind: 'field', fieldId: 'prompt' },
      });
    }
    for (const answer of q.answers) {
      if (answer.text.trim() === '' && doc.touched[`answer-${answer.id}`]) {
        problems.push({
          id: `answer-empty-${answer.id}`,
          severity: 'warning',
          messageKey: 'problems.emptyAnswer',
          placeKey: 'problems.emptyAnswerPlace',
          params: { letter: answer.id },
          target: { kind: 'field', fieldId: `answer-${answer.id}` },
        });
      }
    }
    const first = q.answers[0];
    if (q.correctId === null && first) {
      problems.push({
        id: 'no-correct',
        severity: 'warning',
        messageKey: 'problems.noCorrect',
        placeKey: 'problems.noCorrectPlace',
        target: { kind: 'markCorrect', answerId: first.id },
      });
    }
  }
  if (doc.attrs.title.trim() === '' && doc.touched['title']) {
    problems.push({
      id: 'title-missing',
      severity: 'warning',
      messageKey: 'problems.titleMissing',
      placeKey: 'problems.titleMissingPlace',
      target: { kind: 'control', controlId: 'item.title', tab: 'item' },
    });
  }
  return problems;
}

export function countBySeverity(problems: readonly Problem[]) {
  return {
    errors: problems.filter((p) => p.severity === 'error').length,
    warnings: problems.filter((p) => p.severity === 'warning').length,
  };
}
