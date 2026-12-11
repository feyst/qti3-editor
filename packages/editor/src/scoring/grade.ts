import type { XmlElement } from '@qti3-editor/qti-model';
import { addScoreLookup } from '../view/scoring';
import {
  readDeclarations,
  setMaxScore,
  writeDeclaration,
  type DeclTable,
  type Declaration,
} from './outcomes';
import { fmtNum } from './xmlUtil';

/** The outcome *Add a grade…* declares (scoring.md section 4). */
export const GRADE = 'GRADE';

/**
 * The conversion table of a grade from 1 to 10: grade = 1 + 9 × score / max, one row per whole
 * point from the highest down (an interpolation table takes the first row whose source is at most
 * the score, info§5.78), rounded to one decimal. A score below 0 gets the default value 1.
 */
export function gradeTable(max: number): DeclTable {
  const entries: DeclTable['entries'] = [];
  const top = Math.floor(max);
  if (top !== max) entries.push({ source: fmtNum(max), target: '10' });
  for (let score = top; score >= 0; score--)
    entries.push({
      source: String(score),
      target: fmtNum(Math.round((1 + (9 * score) / max) * 10) / 10),
    });
  return { kind: 'interpolation', defaultValue: '1', entries };
}

/** Why *Add a grade…* cannot be done now (an i18n key of `scoringView.vars.grade.*`), or null. */
export function gradeRefusal(root: XmlElement, max: number | null): string | null {
  if (readDeclarations(root).some((d) => d.id === GRADE)) return 'exists';
  if (max === null || !(max > 0)) return 'noMax';
  return null;
}

/**
 * *Add a grade…* (scoring.md section 4): the outcome GRADE (float, shown to the candidate, from 1
 * to 10, with {@link gradeTable}) and its lookup from SCORE. In standard scoring the lookup is
 * the tail of ADR 0029 section 2.3 (`addScoreLookup`; a template is written out first, with its
 * MAXSCORE); with own rules nothing is added to the rules here: the caller adds a Look up rule at
 * the end. Works on `root` in place; returns how the lookup is to be made.
 */
export function addGrade(
  root: XmlElement,
  max: number,
  interpretation: string,
): 'standard' | 'custom' {
  const grade: Declaration = {
    kind: 'outcome',
    id: GRADE,
    cardinality: 'single',
    baseType: 'float',
    defaultValues: null,
    interpretation,
    normalMinimum: '1',
    normalMaximum: '10',
    view: ['candidate'],
    table: gradeTable(max),
  };
  writeDeclaration(root, grade);
  const form = addScoreLookup(root.children, GRADE);
  if (form === 'template') setMaxScore(root, max);
  return form === null ? 'custom' : 'standard';
}
