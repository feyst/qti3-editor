/**
 * English texts of the problems of declarations and rules (`outcomes.ts`), the source of the
 * `scoring.problem.<code>.<variant>` keys (scoring.md section 10). `{type}` and `{have}`/`{got}`
 * arrive already translated ("a whole number"); identifiers are never translated (ADR 0034 nr. 3).
 */
export const SCORING_PROBLEM_TEXTS: Record<string, string> = {
  'scoring.problem.RP-02.chooseTarget': 'Choose which result to set',
  'scoring.problem.RP-02.noVariable': 'There is no variable {id}',
  'scoring.problem.RP-02.isResponse': '{id} is an answer; rules can only set results',
  'scoring.problem.RP-02.isOther.template': '{id} is a drawn value; rules can only set results',
  'scoring.problem.RP-02.isOther.context':
    '{id} is a value from outside; rules can only set results',
  'scoring.problem.RP-02.isOther.builtin':
    '{id} is a built-in variable; rules can only set results',
  'scoring.problem.RP-02.external': '{id} is scored outside the editor; rules must not set it',
  'scoring.problem.RP-02.mismatch': '{id} holds {have}, this formula gives {got}',
  'scoring.problem.RP-02.mismatchFix':
    '{id} holds {have}, this formula gives {got}; wrap it in {fix}(…)',
  'scoring.problem.RP-02.noTable': '{id} has no conversion table; add one in Variables',
  'scoring.problem.RP-02.tableNumber': 'A table looks up a single number; this is {type}',
  'scoring.problem.RP-02.matchFloat': 'A match table looks up whole numbers',
  'scoring.problem.DECL-01.name': 'A name starts with a letter and has no spaces',
  'scoring.problem.DECL-01.twice': 'The name {id} is used twice',
  'scoring.problem.DECL-01.reserved': '{id} is a built-in name',
  'scoring.problem.OUT-01.number': '{id} must be a single number',
  'scoring.problem.OUT-01.passed': 'PASSED must be true/false',
  'scoring.problem.DECL-02.record': 'A record has no type of its own',
  'scoring.problem.DECL-02.type': 'Choose a type',
  'scoring.problem.OUTCOME-01.negativeMax': 'The maximum cannot be negative',
  'scoring.problem.OUTCOME-01.minAboveMax': 'The normal minimum is above the maximum',
  'scoring.problem.OUTCOME-01.masteryOutside': 'The pass mark lies outside the normal range',
  'scoring.problem.VAL-01.value': '"{value}" is not {type}',
  'scoring.problem.TABLE.unusedRow':
    'Row {row} (from {from}) is never used: an earlier row already catches it. Rows are checked from the top.',
  'scoring.problem.engine': 'The engine reported {code} {params}',
};
