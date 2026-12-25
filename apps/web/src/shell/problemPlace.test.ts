// Where a problem is, in words (woordenlijst rule 3): a part of the page that is plain HTML is named
// as the teacher sees it, not by its tag ("In th"; web walkthrough 2026-12-25, W-L3).
import type { validation } from '@qti3-editor/qti-model';
import { describe, expect, it } from 'vitest';
import './editorTexts';
import { problemsOf } from './problems';

const at = (name: string) =>
  ({
    ruleId: 'AUTH-23',
    severity: 'warning',
    category: 'authoring',
    messageKey: 'validation.AUTH-23.empty-header-cell',
    params: {},
    path: '/x',
    location: { steps: [{ name, index: 0 }] },
  }) as unknown as validation.Problem;

describe('the place of a problem', () => {
  it.each([
    ['th', 'In: a header cell'],
    ['td', 'In: a cell'],
    ['table', 'In: a table'],
    ['img', 'In: a picture'],
  ])('names <%s> as "%s"', (name, place) => {
    expect(problemsOf([at(name)])[0]?.place).toBe(place);
  });
});
